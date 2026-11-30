// Secure-ish code execution runner for the Live Coding feature.
//
// Executes candidate submissions in a temp directory with:
//   - per-run and per-compile timeouts (infinite loops are killed)
//   - capped stdin/stdout/stderr sizes
//   - a sanitized child environment (API keys and secrets are NOT inherited)
//   - temp-dir cleanup after every run
//
// Supported languages:
//   compiled:  c (zig cc / system C compiler), java (javac + java -Xmx)
//   interpreted: python, javascript, typescript, perl, bash
//
// NOTE: true OS-level sandboxing (no filesystem/network access, hard memory
// caps) requires a container runtime such as Docker, which is not available
// in every environment. Java gets a real heap cap via -Xmx; native binaries
// rely on the timeout + temp-dir isolation documented above.

import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const backendDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(backendDir, "..");

export const CODE_LANGUAGES = {
  c: { extension: "c", kind: "compiled" },
  java: { extension: "java", kind: "compiled" },
  python: { extension: "py", kind: "run" },
  javascript: { extension: "js", kind: "run" },
  typescript: { extension: "ts", kind: "run" },
  perl: { extension: "pl", kind: "run" },
  bash: { extension: "sh", kind: "run" },
};
export const CODE_LANGUAGE_IDS = new Set(Object.keys(CODE_LANGUAGES));

export const CODE_LIMITS = {
  codeMaxChars: 20000,
  stdinMaxChars: 4000,
  outputMaxChars: 8000,
  compileTimeoutMs: 90000, // zig's first compile builds its bundled libc
  runTimeoutMs: 8000,
  maxTestCases: 8,
  testInputMaxChars: 2000,
  expectedMaxChars: 500,
};

// ---------- compiler resolution ------------------------------------------------

let cachedZig = null;
function zigCandidates() {
  if (cachedZig !== null) return cachedZig;
  const candidates = [];
  const envZig = process.env.GENIE_ZIG_PATH || process.env.ZIG_PATH;
  if (envZig) candidates.push(envZig);
  candidates.push(
    join(projectRoot, "node_modules", "@ryoppippi", "zig-win32-x64", "zig.exe"),
    join(projectRoot, "node_modules", "@ryoppippi", "zig-linux-x64", "zig"),
    join(projectRoot, "node_modules", "@ryoppippi", "zig-darwin-x64", "zig")
  );
  cachedZig = candidates.find((p) => existsSync(p)) || null;
  return cachedZig;
}

// System C compiler preferred (gcc/clang/cc on PATH), bundled zig cc fallback.
export function resolveCC() {
  const envCC = process.env.GENIE_CC || process.env.CC;
  if (envCC) return { cmd: envCC, prefix: [], isZig: false };
  const zig = zigCandidates();
  if (zig) return { cmd: zig, prefix: ["cc"], isZig: true };
  // Last resort: hope a system compiler is on PATH.
  return { cmd: "cc", prefix: [], isZig: false };
}

function zigLibDir() {
  const zig = zigCandidates();
  return zig ? join(dirname(zig), "lib") : null;
}

// ---------- process runner -------------------------------------------------------

// Child processes get a minimal environment — secrets like PERPLEXITY_API_KEY
// must never leak into candidate code.
const SAFE_ENV_KEYS = [
  "PATH", "Path", "PATHEXT", "COMSPEC", "SystemRoot", "SYSTEMROOT",
  "WINDIR", "windir", "TEMP", "TMP", "OS", "HOME", "USERPROFILE", "LANG",
  // Compiler caches (zig, javac) need a writable home — but no secrets.
  "APPDATA", "LOCALAPPDATA", "XDG_CACHE_HOME", "XDG_DATA_HOME",
];

function childEnv(extraPathEntries = []) {
  const env = {};
  for (const key of SAFE_ENV_KEYS) {
    if (process.env[key] !== undefined) env[key] = process.env[key];
  }
  const pathKey = env.Path !== undefined ? "Path" : env.PATH !== undefined ? "PATH" : "Path";
  const parts = [...extraPathEntries];
  if (env[pathKey]) parts.push(env[pathKey]);
  env[pathKey] = parts.join(";");
  return env;
}

export function runProcess(command, args, { cwd, stdin = "", timeoutMs = CODE_LIMITS.runTimeoutMs, envExtraPath = [] } = {}) {
  return new Promise((resolveRun) => {
    const startedAt = Date.now();
    let child;
    try {
      child = spawn(command, args, {
        cwd,
        windowsHide: true,
        env: childEnv(envExtraPath),
      });
    } catch (error) {
      resolveRun({ code: -1, stdout: "", stderr: String(error?.message || error), timedOut: false, executionMs: 0 });
      return;
    }
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolveRun({ ...result, executionMs: Date.now() - startedAt });
    };
    const timer = setTimeout(() => {
      timedOut = true;
      try { child.kill("SIGKILL"); } catch { /* already gone */ }
    }, timeoutMs);
    child.stdout.on("data", (chunk) => {
      if (stdout.length < CODE_LIMITS.outputMaxChars) stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk) => {
      if (stderr.length < CODE_LIMITS.outputMaxChars) stderr += chunk.toString("utf8");
    });
    child.on("error", (error) => {
      finish({ code: -1, stdout, stderr: stderr || String(error?.message || error), timedOut });
    });
    child.on("close", (code) => {
      finish({ code: timedOut ? -2 : (code ?? -1), stdout, stderr, timedOut });
    });
    try {
      child.stdin.write(String(stdin).slice(0, CODE_LIMITS.stdinMaxChars));
      child.stdin.end();
    } catch {
      // The process may have exited before stdin was written.
    }
  });
}

// ---------- compile + run ---------------------------------------------------------

function compileC(workDir, filePath) {
  const cc = resolveCC();
  const exeName = process.platform === "win32" ? "main.exe" : "main";
  const exePath = join(workDir, exeName);
  const libDir = cc.isZig ? zigLibDir() : null;
  return {
    exePath,
    envPath: libDir ? [libDir] : [],
    run: () => runProcess(cc.cmd, [...cc.prefix, "-O2", "-std=c11", "-o", exePath, filePath], {
      cwd: workDir,
      timeoutMs: CODE_LIMITS.compileTimeoutMs,
    }),
  };
}

function compileJava(workDir, fileName) {
  const exePath = workDir;
  return {
    exePath,
    envPath: [],
    run: () => runProcess("javac", [fileName], {
      cwd: workDir,
      timeoutMs: CODE_LIMITS.compileTimeoutMs,
    }),
  };
}

/**
 * Compile (if needed) then run once with the given stdin.
 * Returns { stage, exitCode, timedOut, stdout, stderr, executionMs, compileMs }.
 */
export async function executeSnippet({ language, code, stdin = "" }) {
  const lang = CODE_LANGUAGES[language];
  if (!lang) throw Object.assign(new Error("Unsupported language."), { status: 400 });
  if (typeof code !== "string" || !code.trim() || code.length > CODE_LIMITS.codeMaxChars) {
    throw Object.assign(new Error("Provide code under 20,000 characters."), { status: 400 });
  }

  const workDir = mkdtempSync(join(tmpdir(), "genie-code-"));
  try {
    const fileName = `Main.${lang.extension}`;
    const filePath = join(workDir, fileName);
    writeFileSync(filePath, code, "utf8");

    if (lang.kind === "compiled") {
      const compiler = language === "java" ? compileJava(workDir, fileName) : compileC(workDir, filePath);
      const compileStart = Date.now();
      const compile = await compiler.run();
      const compileMs = Date.now() - compileStart;
      if (compile.code !== 0 || compile.timedOut) {
        return {
          stage: "compile",
          exitCode: compile.code,
          timedOut: compile.timedOut,
          stdout: compile.stdout.slice(0, CODE_LIMITS.outputMaxChars),
          stderr: compile.stderr.slice(0, CODE_LIMITS.outputMaxChars),
          executionMs: compile.executionMs,
          compileMs,
        };
      }
      const run = language === "java"
        ? await runProcess("java", ["-Xmx96m", "-Xss4m", "-cp", workDir, "Main"], {
            cwd: workDir,
            stdin,
            envExtraPath: compiler.envPath,
          })
        : await runProcess(compiler.exePath, [], {
            cwd: workDir,
            stdin,
            envExtraPath: compiler.envPath,
          });
      return {
        stage: "run",
        exitCode: run.code,
        timedOut: run.timedOut,
        stdout: run.stdout.slice(0, CODE_LIMITS.outputMaxChars),
        stderr: run.stderr.slice(0, CODE_LIMITS.outputMaxChars),
        executionMs: run.executionMs,
        compileMs,
      };
    }

    const commands = {
      python: ["python", [filePath]],
      javascript: ["node", [filePath]],
      typescript: ["node", [filePath]],
      perl: ["perl", [filePath]],
      bash: ["bash", [filePath]],
    };
    const [cmd, args] = commands[language] || commands.python;
    const run = await runProcess(cmd, args, { cwd: workDir, stdin });
    return {
      stage: "run",
      exitCode: run.code,
      timedOut: run.timedOut,
      stdout: run.stdout.slice(0, CODE_LIMITS.outputMaxChars),
      stderr: run.stderr.slice(0, CODE_LIMITS.outputMaxChars),
      executionMs: run.executionMs,
      compileMs: 0,
    };
  } finally {
    try {
      rmSync(workDir, { recursive: true, force: true });
    } catch {
      // Temp cleanup is best-effort.
    }
  }
}

const normalizeOutput = (value) =>
  String(value ?? "").replace(/\r\n/g, "\n").trim().replace(/[ \t]+$/gm, "").trim();

/**
 * Full submission: compile once, then run every test case against the
 * compiled artifact. Returns per-case PASS/FAIL with real execution output.
 */
export async function submitSnippet({ language, code, testCases }) {
  const cases = (Array.isArray(testCases) ? testCases : [])
    .filter((tc) => tc && typeof tc.input === "string" && typeof tc.expectedOutput === "string")
    .slice(0, CODE_LIMITS.maxTestCases)
    .map((tc, index) => ({
      index,
      input: tc.input.slice(0, CODE_LIMITS.testInputMaxChars),
      expectedOutput: tc.expectedOutput.slice(0, CODE_LIMITS.expectedMaxChars),
      public: tc.public !== false,
    }));
  if (!cases.length) {
    throw Object.assign(new Error("No runnable test cases were provided."), { status: 400 });
  }

  const lang = CODE_LANGUAGES[language];
  const workDir = mkdtempSync(join(tmpdir(), "genie-submit-"));
  try {
    const fileName = `Main.${lang.extension}`;
    const filePath = join(workDir, fileName);
    writeFileSync(filePath, code, "utf8");

    // ---- compile phase (once) ----
    let compileInfo = null;
    let runSpec = null;
    if (lang.kind === "compiled") {
      const compiler = language === "java" ? compileJava(workDir, fileName) : compileC(workDir, filePath);
      const compileStart = Date.now();
      const compile = await compiler.run();
      const compileMs = Date.now() - compileStart;
      compileInfo = {
        attempted: true,
        passed: compile.code === 0 && !compile.timedOut,
        timedOut: compile.timedOut,
        stderr: compile.stderr.slice(0, CODE_LIMITS.outputMaxChars),
        compileMs,
      };
      if (!compileInfo.passed) {
        // Compilation failed — do NOT execute test cases (per spec).
        return {
          language,
          compile: compileInfo,
          results: [],
          stats: { total: cases.length, passed: 0, failed: cases.length, successRate: 0, totalExecutionMs: compileMs },
          memoryBytes: null,
        };
      }
      runSpec = language === "java"
        ? { cmd: "java", args: ["-Xmx96m", "-Xss4m", "-cp", workDir, "Main"], envPath: compiler.envPath }
        : { cmd: compiler.exePath, args: [], envPath: compiler.envPath };
    } else {
      const commands = {
        python: ["python", [filePath]],
        javascript: ["node", [filePath]],
        typescript: ["node", [filePath]],
        perl: ["perl", [filePath]],
        bash: ["bash", [filePath]],
      };
      const [cmd, args] = commands[language] || commands.python;
      runSpec = { cmd, args, envPath: [] };
    }

    // ---- run every test case ----
    const results = [];
    let totalExecutionMs = compileInfo?.compileMs || 0;
    for (const tc of cases) {
      const run = await runProcess(runSpec.cmd, runSpec.args, {
        cwd: workDir,
        stdin: tc.input,
        envExtraPath: runSpec.envPath,
      });
      totalExecutionMs += run.executionMs;
      const actualRaw = run.timedOut
        ? "(timed out)"
        : run.stdout.trim()
          || (run.stderr || "").trim().split("\n").slice(0, 3).join("\n")
          || "(no output)";
      const passed = run.code === 0 && !run.timedOut &&
        normalizeOutput(run.stdout) === normalizeOutput(tc.expectedOutput);
      results.push({
        index: tc.index,
        input: tc.public ? tc.input : "",
        expectedOutput: tc.public ? tc.expectedOutput : "",
        actual: actualRaw.slice(0, 1000),
        passed,
        public: tc.public,
        stage: "run",
        exitCode: run.code,
        timedOut: run.timedOut,
        executionMs: run.executionMs,
        stderr: run.stderr.slice(0, CODE_LIMITS.outputMaxChars),
      });
    }

    const passedCount = results.filter((r) => r.passed).length;
    return {
      language,
      compile: compileInfo,
      results,
      stats: {
        total: results.length,
        passed: passedCount,
        failed: results.length - passedCount,
        successRate: results.length ? Math.round((passedCount / results.length) * 100) : 0,
        totalExecutionMs,
      },
      memoryBytes: null, // not measurable portably on this platform
    };
  } finally {
    try {
      rmSync(workDir, { recursive: true, force: true });
    } catch {
      // Temp cleanup is best-effort.
    }
  }
}
