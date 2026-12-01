import React, { useState } from "react";

const languages = [
  { id: "c", label: "C" },
  { id: "python", label: "Python" },
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "java", label: "Java" },
  { id: "perl", label: "Perl" },
  { id: "bash", label: "Bash" },
];
const languageExtensions = {
  c: "c", python: "py", javascript: "js", typescript: "ts", java: "java", perl: "pl", bash: "sh",
};
const difficulties = ["easy", "medium", "hard"];

const fallbackProblem = (language) => {
  const base = {
    title: "Largest Number in an Array",
    description: "Write a program that reads an array of integers and prints the largest number.\n\nExample: input `5` then `1 2 3 4 5` → output `5`.",
    inputFormat: "First line: integer n. Second line: n space-separated integers.",
    outputFormat: "A single integer — the largest number in the array.",
    constraints: "1 ≤ n ≤ 10^5, values fit in 32-bit integers.",
    testCases: [
      { input: "5\n1 2 3 4 5", expectedOutput: "5", public: true },
      { input: "3\n-1 -5 -2", expectedOutput: "-1", public: true },
      { input: "1\n42", expectedOutput: "42", public: false },
      { input: "4\n7 7 7 7", expectedOutput: "7", public: false },
    ],
  };
  const starters = {
    c: `#include <stdio.h>

int main(void) {
    int n, i, value, largest;
    if (scanf("%d", &n) != 1) return 1;
    largest = -2147483647;
    for (i = 0; i < n; i++) {
        if (scanf("%d", &value) != 1) return 1;
        // TODO: track the largest value
        if (value > largest) largest = value;
    }
    printf("%d\\n", largest);
    return 0;
}
`,
    python: `import sys

def main():
    data = sys.stdin.read().split()
    n = int(data[0])
    numbers = list(map(int, data[1:1 + n]))
    # TODO: find and print the largest number
    print(max(numbers))

main()
`,
    javascript: `const fs = require("fs");

const input = fs.readFileSync(0, "utf8").trim().split(/\\s+/);
const n = Number(input[0]);
const numbers = input.slice(1, 1 + n).map(Number);
// TODO: find and print the largest number
console.log(Math.max(...numbers));
`,
    java: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        int n = scanner.nextInt();
        int largest = Integer.MIN_VALUE;
        for (int i = 0; i < n; i++) {
            int value = scanner.nextInt();
            // TODO: track the largest value
            if (value > largest) largest = value;
        }
        System.out.println(largest);
    }
}
`,
    typescript: `import * as fs from "fs";

const input = fs.readFileSync(0, "utf8").trim().split(/\\s+/);
const n = Number(input[0]);
const numbers: number[] = input.slice(1, 1 + n).map(Number);
// TODO: find and print the largest number
console.log(Math.max(...numbers));
`,
    perl: `use strict;
use warnings;

my $input = do { local $/; <STDIN> };
my @tokens = split /\\s+/, $input;
my $n = shift @tokens;
my @numbers = map { int } @tokens[0 .. $n - 1];
# TODO: find and print the largest number
print((sort { $b <=> $a } @numbers)[0], "\\n");
`,
    bash: `#!/usr/bin/env bash
# Reads: n on first line, then n space-separated integers
read -r n
read -r -a nums
largest=\${nums[0]}
for num in "\${nums[@]}"; do
  # TODO: track the largest value
  (( num > largest )) && largest=$num
done
echo "$largest"
`,
  };
  return { ...base, starterCode: starters[language] || starters.python };
};

const normalizeOutput = (value) => String(value ?? "").replace(/\r\n/g, "\n").trim().replace(/[ \t]+$/gm, "").trim();

const verdictLabels = { correct: "Correct", partially_correct: "Partially correct", incorrect: "Needs work" };

// ---------- tiny read-only syntax highlighter (display only) ----------
const highlightKeywords = {
  c: ["auto","break","case","char","const","continue","default","do","double","else","enum","extern","float","for","goto","if","inline","int","long","register","restrict","return","short","signed","sizeof","static","struct","switch","typedef","union","unsigned","void","volatile","while","_Bool","_Complex","_Imaginary"],
  java: ["abstract","assert","boolean","break","byte","case","catch","char","class","const","continue","default","do","double","else","enum","extends","final","finally","float","for","goto","if","implements","import","instanceof","int","interface","long","native","new","package","private","protected","public","return","short","static","strictfp","super","switch","synchronized","this","throw","throws","transient","try","void","volatile","while","var","record","sealed","permits","yield"],
  python: ["and","as","assert","async","await","break","class","continue","def","del","elif","else","except","finally","for","from","global","if","import","in","is","lambda","nonlocal","not","or","pass","raise","return","try","while","with","yield","True","False","None","self","print","input","len","range","int","str","list","dict","set","tuple","float","bool"],
  javascript: ["async","await","break","case","catch","class","const","continue","debugger","default","delete","do","else","export","extends","finally","for","function","if","import","in","instanceof","let","new","of","return","static","super","switch","this","throw","try","typeof","var","void","while","with","yield","true","false","null","undefined","console","require","module","process","Promise","Map","Set","JSON","Math","Number","String","Array","Object","Error","Date","RegExp","Symbol","BigInt","NaN","Infinity","parseInt","parseFloat","isNaN","isFinite","setTimeout","setInterval","clearTimeout","clearInterval","fetch","window","document","alert","encodeURIComponent","decodeURIComponent","encodeURI","decodeURI","escape","unescape","eval","arguments"],
  typescript: ["abstract","any","as","asserts","async","await","boolean","break","case","catch","class","const","continue","debugger","declare","default","delete","do","else","enum","export","extends","false","finally","for","from","function","get","if","implements","import","in","infer","instanceof","interface","is","keyof","let","namespace","never","new","null","number","object","of","private","protected","public","readonly","return","set","static","string","super","switch","symbol","this","throw","true","try","type","typeof","undefined","unknown","var","void","while","with","yield","bigint","override","satisfies","out"],
  perl: ["my","our","local","sub","package","use","require","return","if","elsif","else","unless","while","until","for","foreach","do","given","when","default","last","next","redo","continue","and","or","not","xor","cmp","eq","ne","lt","le","gt","ge","=~","!~","=~","print","say","printf","sprintf","chomp","chop","split","join","push","pop","shift","unshift","splice","map","grep","sort","scalar","defined","undef","ref","bless","new","die","warn","eval","BEGIN","END","caller","wantarray","keys","values","each","exists","delete","length","substr","uc","lc","ucfirst","lcfirst","index","rindex","reverse","pack","unpack","open","close","read","write","sysread","syswrite","select","binmode","fileno","seek","tell","eof","getc","readline","readlines","glob","mkdir","rmdir","unlink","rename","chmod","chown","stat","lstat","utime","time","localtime","gmtime","sleep","alarm","exit","system","exec","fork","wait","waitpid","kill","getpid","getppid","abs","int","sqrt","exp","log","sin","cos","atan2","rand","srand","hex","oct","ord","chr","vec","pack","unpack","study","pos","quotemeta","reset","prototype","tie","tied","untie","dbmopen","dbmclose","dump","formline","format","write","pipe","socket","bind","connect","listen","accept","send","recv","shutdown","setsockopt","getsockopt","gethostbyname","gethostbyaddr","getnetbyname","getprotobyname","getservbyname","getservbyport","socketpair","select","fcntl","ioctl","flock","truncate","fileno","fcntl","syscall","dump","formline"],
  bash: ["if","then","else","elif","fi","for","while","until","do","done","case","esac","in","function","select","time","coproc","{","}","(",")","!","[[","]]","[","].","-eq","-ne","-lt","-le","-gt","-ge","-z","-n","-e","-f","-d","-r","-w","-x","echo","printf","read","cd","pwd","ls","cat","grep","sed","awk","find","xargs","sort","uniq","wc","head","tail","tr","cut","tee","tar","gzip","gunzip","curl","wget","ssh","scp","git","npm","node","python","java","make","docker","sudo","export","local","declare","typeset","readonly","unset","shift","set","unset","trap","eval","exec","source","alias","unalias","history","jobs","fg","bg","kill","wait","disown","nohup","nice","which","type","command","builtin","enable","hash","help","logout","exit","return","break","continue","true","false","test","[","[[","echo","let","declare","local","readonly","export","typeset","set","unset","shift","trap","eval","exec","source",".","alias","unalias","history","jobs","fg","bg","kill","wait","disown","nohup","nice","which","type","command","builtin","enable","hash","help","logout","exit","return","break","continue","true","false","test","let"]
};

const escapeHtml = (value) => value
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function highlightLine(line, lang) {
  const keywords = new Set(highlightKeywords[lang] || highlightKeywords.javascript);
  const hashCommentLangs = new Set(["python", "perl", "bash"]);
  const pattern = new RegExp(
    "(\\/\\/.*$|#.*$)|((?:\"(?:[^\"\\\\]|\\\\.)*\"|'(?:[^'\\\\]|\\\\.)*'|`(?:[^`\\\\]|\\\\.)*`))|(\\b\\d+(?:\\.\\d+)?\\b)|([A-Za-z_][A-Za-z0-9_]*)",
    "g"
  );
  const nodes = [];
  let last = 0;
  let match;
  let key = 0;
  while ((match = pattern.exec(line)) !== null) {
    if (match.index > last) nodes.push(escapeHtml(line.slice(last, match.index)));
    const [full, comment, str, num, word] = match;
    if (comment && ((hashCommentLangs.has(lang) && full.startsWith("#")) || (!hashCommentLangs.has(lang) && full.startsWith("//")))) {
      nodes.push(<span key={key++} className="tok-comment">{escapeHtml(full)}</span>);
    } else if (str) {
      nodes.push(<span key={key++} className="tok-string">{escapeHtml(full)}</span>);
    } else if (num) {
      nodes.push(<span key={key++} className="tok-number">{escapeHtml(full)}</span>);
    } else if (word && keywords.has(word)) {
      nodes.push(<span key={key++} className="tok-keyword">{escapeHtml(full)}</span>);
    } else {
      nodes.push(escapeHtml(full));
    }
    last = match.index + full.length;
  }
  if (last < line.length) nodes.push(escapeHtml(line.slice(last)));
  return nodes;
}

function CodeBlock({ code, language }) {
  const lines = String(code ?? "").split("\n");
  return (
    <pre className="coding-code-view">
      <code>
        {lines.map((line, index) => (
          <span className="coding-code-line" key={index}>
            <span className="coding-line-no">{index + 1}</span>
            <span className="coding-line-text">{highlightLine(line, language)}</span>
          </span>
        ))}
      </code>
    </pre>
  );
}

export default function CodingPractice() {
  const [language, setLanguage] = useState("python");
  const [difficulty, setDifficulty] = useState("easy");
  const [topic, setTopic] = useState("");
  const [problem, setProblem] = useState(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [submission, setSubmission] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [consoleRun, setConsoleRun] = useState(null);
  const [consoleInput, setConsoleInput] = useState("");
  const [errorAnalysis, setErrorAnalysis] = useState(null);
  const [analysisBusy, setAnalysisBusy] = useState(false);
  const [hints, setHints] = useState([]);
  const [hintBusy, setHintBusy] = useState(false);
  const [session, setSession] = useState({ runs: 0, clean: 0, failed: 0, hints: 0 });

  const generateProblem = async () => {
    setBusy("problem");
    setError("");
    setSubmission(null);
    setEvaluation(null);
    setConsoleRun(null);
    setErrorAnalysis(null);
    setHints([]);
    try {
      const response = await fetch("/api/code-problem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ language, difficulty, topic }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Could not generate a problem.");
      setProblem(result.problem);
      setCode(result.problem.starterCode || "");
      const firstPublic = (result.problem.testCases || []).find((tc) => tc.public !== false);
      setConsoleInput(firstPublic?.input ?? "");
    } catch (requestError) {
      const fallback = fallbackProblem(language);
      setProblem(fallback);
      setCode(fallback.starterCode);
      const firstPublic = (fallback.testCases || []).find((tc) => tc.public !== false);
      setConsoleInput(firstPublic?.input ?? "");
      setError(`AI problem generation is unavailable (${requestError.message}). Showing the built-in example instead.`);
    } finally {
      setBusy("");
    }
  };

  const analyzeRunFailure = async (run, mismatch) => {
    setAnalysisBusy(true);
    try {
      const response = await fetch("/api/analyze-code-error", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          language,
          code,
          problemTitle: problem?.title,
          problemDescription: problem?.description,
          stage: run.stage,
          exitCode: run.exitCode,
          timedOut: run.timedOut,
          stderr: run.stderr,
          stdout: run.stdout,
          stdin: consoleInput,
          expectedOutput: mismatch?.expected,
          actualOutput: mismatch?.actual,
        }),
      });
      const result = await response.json().catch(() => null);
      if (response.ok) setErrorAnalysis(result);
      else setErrorAnalysis({ explanation: result?.error || "AI error analysis is unavailable right now." });
    } catch {
      setErrorAnalysis({ explanation: "AI error analysis is unavailable right now." });
    } finally {
      setAnalysisBusy(false);
    }
  };

  const runCode = async () => {
    if (!problem || busy) return;
    setBusy("run");
    setError("");
    setSubmission(null);
    setEvaluation(null);
    setErrorAnalysis(null);
    try {
      // Run Code = single execution against the editable stdin in the console.
      const response = await fetch("/api/execute-code", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ language, code, stdin: consoleInput }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Code execution failed.");
      const run = {
        stage: result.stage,
        exitCode: result.exitCode,
        timedOut: result.timedOut === true,
        stdout: result.stdout || "",
        stderr: result.stderr || "",
        executionMs: result.executionMs ?? null,
        compileMs: result.compileMs ?? null,
      };
      // If the stdin matches a public test case, compare output for a verdict.
      const matchingCase = (problem.testCases || []).find(
        (tc) => tc.public !== false && normalizeOutput(tc.input) === normalizeOutput(consoleInput)
      );
      const outputMatches = matchingCase ? normalizeOutput(run.stdout) === normalizeOutput(matchingCase.expectedOutput) : null;
      const failed = run.timedOut || run.exitCode !== 0 || outputMatches === false;
      setConsoleRun({ ...run, outputMatches });
      setSession((prev) => ({ ...prev, runs: prev.runs + 1, clean: prev.clean + (failed ? 0 : 1), failed: prev.failed + (failed ? 1 : 0) }));
      // AI analysis only on failure — successful runs show output only.
      if (failed) {
        analyzeRunFailure(run, outputMatches === false ? { expected: matchingCase.expectedOutput, actual: run.stdout } : null);
      }
    } catch (requestError) {
      setError(requestError.message);
      setConsoleRun(null);
    } finally {
      setBusy("");
    }
  };

  const requestHint = async () => {
    if (!problem || busy || hintBusy) return;
    const level = Math.min(hints.length + 1, 3);
    setHintBusy(true);
    try {
      const response = await fetch("/api/code-hint", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          language,
          code,
          problemTitle: problem.title,
          problemDescription: problem.description,
          level,
          previousHints: hints,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Could not get a hint.");
      if (result.hint) {
        setHints((prev) => [...prev, result.hint]);
        setSession((prev) => ({ ...prev, hints: prev.hints + 1 }));
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setHintBusy(false);
    }
  };

  const submitCode = async () => {
    if (!problem || busy) return;
    setBusy("submit");
    setError("");
    setEvaluation(null);
    try {
      // Step 1: real compile + full test-case execution on the backend.
      const submitResponse = await fetch("/api/submit-code", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          problemId: problem.problemId,
          language,
          code,
          testCases: problem.testCases,
        }),
      });
      const submitResult = await submitResponse.json().catch(() => null);
      if (!submitResponse.ok) throw new Error(submitResult?.error || "Code submission failed.");
      setSubmission(submitResult);

      // Step 2: AI evaluation grounded in the real execution results.
      try {
        const evalResponse = await fetch("/api/evaluate-code", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            problem: { title: problem.title, description: problem.description },
            language,
            code,
            compileError: submitResult.compile && !submitResult.compile.passed ? submitResult.compile.stderr : "",
            stats: submitResult.stats,
            executionMs: submitResult.stats?.totalExecutionMs || 0,
            sessionStats: session,
            results: (submitResult.results || []).map((item) => ({
              input: item.public ? item.input : "(hidden test)",
              expected: item.public ? item.expectedOutput : "(hidden)",
              actual: item.actual,
              passed: item.passed,
              stage: item.stage,
              timedOut: item.timedOut,
              hidden: !item.public,
            })),
          }),
        });
        const evalResult = await evalResponse.json().catch(() => null);
        if (evalResponse.ok) setEvaluation(evalResult);
      } catch {
        // Evaluation is best-effort — submission results still stand.
      }
    } catch (requestError) {
      setError(requestError.message);
      setSubmission(null);
    } finally {
      setBusy("");
    }
  };

  const displayResults = submission?.results?.length ? submission.results : null;
  const stats = submission?.stats || null;
  const compile = submission?.compile || null;
  const runFailed = consoleRun ? (consoleRun.timedOut || consoleRun.exitCode !== 0 || consoleRun.outputMatches === false) : false;

  return (
    <div className="coding-practice">
      <header className="coding-toolbar">
        <div>
          <span className="section-kicker">CODING PRACTICE</span>
          <h1>Genie interview coding</h1>
          <p>Get an AI-generated problem, write code, run it against test cases, then submit for feedback.</p>
        </div>
        <div className="coding-toolbar-controls">
          <label>
            <span>Language</span>
            <select value={language} onChange={(event) => { setLanguage(event.target.value); setProblem(null); setSubmission(null); setEvaluation(null); setConsoleRun(null); setErrorAnalysis(null); setHints([]); setCode(""); }}>
              {languages.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label>
            <span>Difficulty</span>
            <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
              {difficulties.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}
            </select>
          </label>
          <label className="coding-topic">
            <span>Topic (optional)</span>
            <input value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="e.g. arrays, recursion" maxLength={120} />
          </label>
          <button type="button" className="primary-button" onClick={generateProblem} disabled={!!busy}>
            {busy === "problem" ? "Generating…" : problem ? "New problem" : "Get problem"}
          </button>
        </div>
      </header>

      {error && <p className="coding-error" role="alert">{error}</p>}

      {!problem ? (
        <div className="coding-empty panel">
          <strong>No problem loaded</strong>
          <p>Pick a language and difficulty, then press <b>Get problem</b> — Genie will write a coding interview question with test cases.</p>
        </div>
      ) : (
        <div className="coding-layout">
          <section className="coding-problem panel">
            <div className="coding-problem-heading">
              <h2>{problem.title}</h2>
              <span className="coding-badge">{difficulty}</span>
            </div>
            <p className="coding-description">{problem.description}</p>
            {problem.inputFormat && <p><strong>Input:</strong> {problem.inputFormat}</p>}
            {problem.outputFormat && <p><strong>Output:</strong> {problem.outputFormat}</p>}
            {problem.constraints && <p><strong>Constraints:</strong> {problem.constraints}</p>}
            <p className="coding-test-count">
              {problem.testCases.length} test cases{problem.testCases.filter((tc) => tc.public !== false).length < problem.testCases.length ? ` (${problem.testCases.filter((tc) => tc.public !== false).length} public)` : ""}
              {stats ? ` · ${stats.passed}/${stats.total} passed` : ""}
            </p>
          </section>

          <section className="coding-editor-panel panel">
            <div className="coding-editor-bar">
              <span>Main.{languageExtensions[language] || language}</span>
              <div>
                <button type="button" onClick={runCode} disabled={!!busy || !code.trim()}>{busy === "run" ? "Running…" : "▶ Run Code"}</button>
                <button type="button" className="primary-button" onClick={submitCode} disabled={!!busy || !code.trim()}>{busy === "submit" ? "Compiling & testing…" : "Submit Code"}</button>
              </div>
            </div>
            <textarea
              className="coding-editor"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Tab") {
                  event.preventDefault();
                  const target = event.target;
                  const start = target.selectionStart;
                  const end = target.selectionEnd;
                  setCode(code.slice(0, start) + "    " + code.slice(end));
                  requestAnimationFrame(() => { target.selectionStart = target.selectionEnd = start + 4; });
                }
              }}
              spellCheck={false}
              aria-label="Code editor"
            />
          </section>
        </div>
      )}

      {problem && (
        <div className="coding-assist-grid">
          <section className="coding-console panel">
            <div className="coding-console-heading">
              <h3>Output console</h3>
              <span className="coding-session-chip">
                Session: {session.runs} run{session.runs === 1 ? "" : "s"} · {session.clean} clean · {session.failed} failed · {session.hints} hint{session.hints === 1 ? "" : "s"}
              </span>
            </div>
            <label className="coding-stdin">
              <span>Input (stdin)</span>
              <textarea value={consoleInput} onChange={(event) => setConsoleInput(event.target.value)} rows={2} spellCheck={false} placeholder="Input your program reads from stdin…" />
            </label>
            {!consoleRun ? (
              <p className="coding-console-empty">Click <b>▶ Run Code</b> to execute your program. Output, errors, and timing will appear here.</p>
            ) : (
              <div className={`coding-console-result ${runFailed ? "failed" : "passed"}`}>
                <div className="coding-console-status">
                  <span className={`coding-case-status ${runFailed ? "failed" : "passed"}`}>
                    {consoleRun.timedOut ? "Timed out" : consoleRun.stage === "compile" ? "Compilation error" : runFailed ? (consoleRun.outputMatches === false ? "Wrong output" : "Runtime error") : "Success"}
                  </span>
                  <span className="coding-console-meta">
                    {consoleRun.executionMs != null && `${consoleRun.executionMs}ms`}
                    {consoleRun.compileMs != null && ` · compile ${consoleRun.compileMs}ms`}
                    {consoleRun.exitCode != null && ` · exit ${consoleRun.exitCode}`}
                  </span>
                </div>
                {consoleRun.outputMatches === true && <p className="coding-console-match">Output matches the expected result for this input.</p>}
                {consoleRun.outputMatches === false && (
                  <p className="coding-console-match failed">Output does not match the expected result for this input.</p>
                )}
                {consoleRun.stdout && (
                  <div className="coding-console-block">
                    <strong>stdout</strong>
                    <pre>{consoleRun.stdout}</pre>
                  </div>
                )}
                {consoleRun.stderr && (
                  <div className="coding-console-block stderr">
                    <strong>stderr</strong>
                    <pre>{consoleRun.stderr}</pre>
                  </div>
                )}
                {!consoleRun.stdout && !consoleRun.stderr && !consoleRun.timedOut && (
                  <p className="coding-console-empty">(no output)</p>
                )}
              </div>
            )}
          </section>

          <section className="coding-ai panel">
            <div className="coding-ai-heading">
              <h3>AI suggestions &amp; tips</h3>
              <button type="button" onClick={requestHint} disabled={!!busy || hintBusy || !code.trim()}>
                {hintBusy ? "Thinking…" : hints.length ? `Hint ${Math.min(hints.length + 1, 3)}/3` : "Get a hint"}
              </button>
            </div>
            {analysisBusy && <p className="coding-ai-loading">Analyzing the error…</p>}
            {errorAnalysis && !analysisBusy && (
              <div className="coding-ai-analysis">
                {(errorAnalysis.errorType || errorAnalysis.errorLine != null) && (
                  <p className="coding-ai-errorline">
                    {errorAnalysis.errorType && <strong>{errorAnalysis.errorType}</strong>}
                    {errorAnalysis.errorLine != null && <span> · likely line {errorAnalysis.errorLine}</span>}
                  </p>
                )}
                {errorAnalysis.explanation && <p>{errorAnalysis.explanation}</p>}
                {errorAnalysis.whyItHappened && <p><strong>Why it happened:</strong> {errorAnalysis.whyItHappened}</p>}
                {errorAnalysis.suggestedFix && <p><strong>Suggested fix:</strong> {errorAnalysis.suggestedFix}</p>}
                {errorAnalysis.correctedSnippet && <CodeBlock code={errorAnalysis.correctedSnippet} language={language} />}
                {errorAnalysis.debuggingTips?.length > 0 && (
                  <div><strong>Debugging tips</strong><ul>{errorAnalysis.debuggingTips.map((item, i) => <li key={i}>{item}</li>)}</ul></div>
                )}
                {errorAnalysis.commonMistakes?.length > 0 && (
                  <div><strong>Common mistakes</strong><ul>{errorAnalysis.commonMistakes.map((item, i) => <li key={i}>{item}</li>)}</ul></div>
                )}
                {errorAnalysis.hint && <p className="coding-ai-hint"><strong>Hint:</strong> {errorAnalysis.hint}</p>}
              </div>
            )}
            {hints.length > 0 && (
              <div className="coding-ai-hints">
                <strong>Hints</strong>
                <ol>{hints.map((hint, i) => <li key={i}>{hint}</li>)}</ol>
              </div>
            )}
            {!errorAnalysis && !analysisBusy && hints.length === 0 && (
              <p className="coding-console-empty">
                Run your code to see AI error analysis here, or press <b>Get a hint</b> for progressive guidance on the problem. Hints never reveal the full solution.
              </p>
            )}
          </section>
        </div>
      )}

      {submission && (
        <section className="coding-submission panel">
          <div className="coding-submission-heading">
            <h3>Submission results</h3>
            <div className="coding-submission-badges">
              <span className="coding-lang-badge">{languages.find((item) => item.id === language)?.label || language}</span>
              {compile?.attempted && (
                <span className={`coding-compile-status ${compile.passed ? "passed" : "failed"}`}>
                  {compile.passed ? "Compiled" : compile.timedOut ? "Compile timed out" : "Compilation failed"}
                  {compile.compileMs ? ` · ${compile.compileMs}ms` : ""}
                </span>
              )}
              {!compile?.attempted && <span className="coding-compile-status passed">Interpreted</span>}
              {stats && (
                <span className={`coding-verdict-badge ${stats.failed === 0 ? "correct" : stats.passed > 0 ? "partially_correct" : "incorrect"}`}>
                  {stats.failed === 0 ? "All tests passed" : stats.passed > 0 ? "Partially passed" : "Failed"} · {stats.successRate}%
                </span>
              )}
            </div>
          </div>

          <div className="coding-submission-code">
            <strong>Submitted code</strong>
            <CodeBlock code={code} language={language} />
          </div>

          {compile?.attempted && !compile.passed && (
            <div className="coding-compile-error">
              <strong>Compilation error</strong>
              <pre>{compile.stderr || "(no compiler output)"}</pre>
              <p className="coding-hint-text">Test cases were not executed because compilation failed. Fix the errors above and submit again.</p>
            </div>
          )}

          {stats && (
            <div className="coding-stats-grid">
              <div className="coding-stat"><span>Total test cases</span><strong>{stats.total}</strong></div>
              <div className="coding-stat passed"><span>Passed</span><strong>{stats.passed}</strong></div>
              <div className="coding-stat failed"><span>Failed</span><strong>{stats.failed}</strong></div>
              <div className="coding-stat"><span>Success rate</span><strong>{stats.successRate}%</strong></div>
              <div className="coding-stat"><span>Total execution time</span><strong>{stats.totalExecutionMs}ms</strong></div>
              <div className="coding-stat"><span>Memory usage</span><strong>{submission.memoryBytes ? `${Math.round(submission.memoryBytes / 1024)}KB` : "—"}</strong></div>
            </div>
          )}

          {displayResults?.length > 0 && (
            <div className="coding-results">
              <h4>Test case results</h4>
              {displayResults.map((item) => {
                const isHidden = item.public === false;
                const label = item.stage === "compile" ? "Compilation error" : item.timedOut ? "Timed out" : item.passed ? "PASS" : "FAIL";
                return (
                  <article className={`coding-case ${item.passed ? "passed" : "failed"}`} key={item.index}>
                    <header>
                      <strong>Case {item.index + 1}{isHidden ? " · hidden" : ""}</strong>
                      <span className={`coding-case-status ${item.passed ? "passed" : "failed"}`}>{label}</span>
                    </header>
                    <dl>
                      <div><dt>Input</dt><dd><pre>{isHidden ? "(hidden test case)" : item.input || "(empty)"}</pre></dd></div>
                      <div><dt>Expected</dt><dd><pre>{isHidden ? "(hidden)" : item.expectedOutput ?? item.expected ?? "(empty)"}</pre></dd></div>
                      <div><dt>Actual</dt><dd><pre>{item.actual || "(no output)"}</pre></dd></div>
                      {item.executionMs != null && <div><dt>Time</dt><dd><pre>{item.executionMs}ms</pre></dd></div>}
                    </dl>
                    {!item.passed && item.stderr && <pre className="coding-stderr">{item.stderr}</pre>}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {evaluation && (
        <section className="coding-evaluation panel">
          <div className="coding-eval-heading">
            <h3>Genie evaluation</h3>
            <span className={`coding-verdict ${evaluation.verdict}`}>{verdictLabels[evaluation.verdict] || evaluation.verdict}{evaluation.score !== null && evaluation.score !== undefined ? ` · ${evaluation.score}/100` : ""}</span>
          </div>
          {evaluation.feedback && <p>{evaluation.feedback}</p>}
          {(evaluation.timeComplexity || evaluation.spaceComplexity) && (
            <p className="coding-complexity">
              {evaluation.timeComplexity && <span>Time: <strong>{evaluation.timeComplexity}</strong></span>}
              {evaluation.spaceComplexity && <span>Space: <strong>{evaluation.spaceComplexity}</strong></span>}
            </p>
          )}
          {evaluation.codeQuality?.length > 0 && (
            <div>
              <strong>Code quality</strong>
              <ul>{evaluation.codeQuality.map((item, index) => <li key={index}>{item}</li>)}</ul>
            </div>
          )}
          {(evaluation.suggestions?.length > 0 || evaluation.improvements?.length > 0) && (
            <div>
              <strong>Suggestions</strong>
              <ul>{(evaluation.suggestions?.length ? evaluation.suggestions : evaluation.improvements).map((item, index) => <li key={index}>{item}</li>)}</ul>
            </div>
          )}
          {evaluation.tips?.length > 0 && (
            <div>
              <strong>Learning tips</strong>
              <ul>{evaluation.tips.map((item, index) => <li key={index}>{item}</li>)}</ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
