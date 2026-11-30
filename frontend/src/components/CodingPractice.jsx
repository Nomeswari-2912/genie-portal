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
  const [results, setResults] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [evaluation, setEvaluation] = useState(null);

  const generateProblem = async () => {
    setBusy("problem");
    setError("");
    setResults(null);
    setSubmission(null);
    setEvaluation(null);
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
    } catch (requestError) {
      const fallback = fallbackProblem(language);
      setProblem(fallback);
      setCode(fallback.starterCode);
      setError(`AI problem generation is unavailable (${requestError.message}). Showing the built-in example instead.`);
    } finally {
      setBusy("");
    }
  };

  const runCode = async () => {
    if (!problem || busy) return;
    setBusy("run");
    setError("");
    setSubmission(null);
    setEvaluation(null);
    try {
      // Run Code = quick check on public cases only, via single-run endpoint.
      const publicCases = problem.testCases.filter((tc) => tc.public !== false);
      const settled = await Promise.all(publicCases.map(async (testCase) => {
        const response = await fetch("/api/execute-code", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ language, code, stdin: testCase.input }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error || "Code execution failed.");
        const stdout = result.stdout || "";
        const passed = result.exitCode === 0 && !result.timedOut && normalizeOutput(stdout) === normalizeOutput(testCase.expectedOutput);
        return {
          index: problem.testCases.indexOf(testCase),
          input: testCase.input,
          expectedOutput: testCase.expectedOutput,
          actual: result.timedOut ? "(timed out)" : stdout.trim() || (result.stderr || "").trim().split("\n").slice(0, 3).join("\n") || "(no output)",
          passed,
          public: true,
          stage: result.stage,
          stderr: result.stderr || "",
          exitCode: result.exitCode,
          timedOut: result.timedOut,
          executionMs: result.executionMs ?? null,
        };
      }));
      setResults(settled);
    } catch (requestError) {
      setError(requestError.message);
      setResults(null);
    } finally {
      setBusy("");
    }
  };

  const submitCode = async () => {
    if (!problem || busy) return;
    setBusy("submit");
    setError("");
    setResults(null);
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

  const displayResults = submission?.results?.length ? submission.results : results;
  const stats = submission?.stats || null;
  const compile = submission?.compile || null;
  const passedCount = displayResults ? displayResults.filter((item) => item.passed).length : 0;
  const publicCaseCount = problem ? problem.testCases.filter((tc) => tc.public !== false).length : 0;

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
            <select value={language} onChange={(event) => { setLanguage(event.target.value); setProblem(null); setResults(null); setSubmission(null); setEvaluation(null); setCode(""); }}>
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
              {problem.testCases.length} test cases{publicCaseCount < problem.testCases.length ? ` (${publicCaseCount} public)` : ""}
              {stats ? ` · ${stats.passed}/${stats.total} passed` : results ? ` · ${passedCount}/${results.length} passed` : ""}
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

      {!submission && results && (
        <section className="coding-results">
          <h3>Test case results · {passedCount}/{results.length} passed</h3>
          {results.map((item) => (
            <article className={`coding-case ${item.passed ? "passed" : "failed"}`} key={item.index}>
              <header>
                <strong>Case {item.index + 1}</strong>
                <span className={`coding-case-status ${item.passed ? "passed" : "failed"}`}>{item.passed ? "Passed" : item.stage === "compile" ? "Compilation error" : item.timedOut ? "Timed out" : "Failed"}</span>
              </header>
              <dl>
                <div><dt>Input</dt><dd><pre>{item.input}</pre></dd></div>
                <div><dt>Expected</dt><dd><pre>{item.expectedOutput}</pre></dd></div>
                <div><dt>Actual</dt><dd><pre>{item.actual || "(no output)"}</pre></dd></div>
                {item.executionMs != null && <div><dt>Time</dt><dd><pre>{item.executionMs}ms</pre></dd></div>}
              </dl>
              {!item.passed && item.stderr && <pre className="coding-stderr">{item.stderr}</pre>}
            </article>
          ))}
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
