import React, { useEffect, useMemo, useRef, useState } from "react";

const categories = [
  ["basic", "Basic"],
  ["technical", "Technical"],
  ["advanced", "Advanced-level"],
  ["company", "Company-based"],
  ["hr", "HR"],
  ["coding", "Programming and coding"],
  ["resume", "Resume-based"],
  ["subject", "Subject-specific"],
];
const levels = ["L1", "L2", "L3"];
const adminTokenKey = "genie-question-bank-admin-token";

const blankQuestion = {
  title: "",
  category: "technical",
  courseName: "",
  subject: "",
  difficulty: "L1",
  companyName: "",
  jobRole: "",
  programmingLanguage: "",
  description: "",
  expectedAnswer: "",
  concepts: [],
  followUps: [],
  answerPoints: [],
  marks: 10,
  evaluationCriteria: [],
  coding: {
    problemStatement: "",
    inputFormat: "",
    outputFormat: "",
    constraints: "",
    sampleInput: "",
    sampleOutput: "",
    testCases: [{ input: "", expectedOutput: "" }],
    evaluationCriteria: [],
  },
};

async function request(path, token, options = {}) {
  const headers = new Headers(options.headers || {});
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData)) headers.set("content-type", "application/json");
  const response = await fetch(path, { ...options, headers });
  const isJson = response.headers.get("content-type")?.includes("application/json");
  const result = isJson ? await response.json() : null;
  if (!response.ok) throw new Error(result?.error || `Request failed (HTTP ${response.status}).`);
  return result;
}

function listText(value) {
  return Array.isArray(value) ? value.join("\n") : "";
}

function QuestionEditor({ initial, source = "manual", onSave, onCancel, saveLabel = "Save draft" }) {
  const [values, setValues] = useState(() => ({
    ...blankQuestion,
    ...initial,
    coding: { ...blankQuestion.coding, ...(initial?.coding || {}) },
  }));
  const [listValues, setListValues] = useState(() => ({
    concepts: listText(initial?.concepts),
    followUps: listText(initial?.followUps),
    answerPoints: listText(initial?.answerPoints),
    evaluationCriteria: listText(initial?.evaluationCriteria),
    codingEvaluationCriteria: listText(initial?.coding?.evaluationCriteria),
    testCases: JSON.stringify(initial?.coding?.testCases || blankQuestion.coding.testCases, null, 2),
  }));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const setField = (field, value) => setValues((current) => ({ ...current, [field]: value }));
  const setCodingField = (field, value) => setValues((current) => ({
    ...current,
    coding: { ...current.coding, [field]: value },
  }));
  const setList = (field, value) => setListValues((current) => ({ ...current, [field]: value }));
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    let coding;
    try {
      coding = values.category === "coding"
        ? {
          ...values.coding,
          testCases: JSON.parse(listValues.testCases),
          evaluationCriteria: listValues.codingEvaluationCriteria.split("\n").map((item) => item.trim()).filter(Boolean),
        }
        : null;
    } catch {
      setError("Coding test cases must be valid JSON (an array of input and expectedOutput objects).");
      return;
    }
    const payload = {
      ...values,
      source,
      marks: Number(values.marks),
      concepts: listValues.concepts.split("\n").map((item) => item.trim()).filter(Boolean),
      followUps: listValues.followUps.split("\n").map((item) => item.trim()).filter(Boolean),
      answerPoints: listValues.answerPoints.split("\n").map((item) => item.trim()).filter(Boolean),
      evaluationCriteria: listValues.evaluationCriteria.split("\n").map((item) => item.trim()).filter(Boolean),
      coding,
    };
    setSaving(true);
    try {
      await onSave(payload);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this question.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="question-editor" onSubmit={submit}>
      <div className="question-editor-grid">
        <label>Question title<input required maxLength={180} value={values.title} onChange={(event) => setField("title", event.target.value)} /></label>
        <label>Category<select value={values.category} onChange={(event) => setField("category", event.target.value)}>{categories.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Difficulty<select value={values.difficulty} onChange={(event) => setField("difficulty", event.target.value)}>{levels.map((level) => <option key={level} value={level}>{level}</option>)}</select></label>
        <label>Course (optional)<input maxLength={120} value={values.courseName} onChange={(event) => setField("courseName", event.target.value)} /></label>
        <label>Subject<input maxLength={120} value={values.subject} onChange={(event) => setField("subject", event.target.value)} /></label>
        <label>Company (optional)<input maxLength={120} value={values.companyName} onChange={(event) => setField("companyName", event.target.value)} /></label>
        <label>Job role<input maxLength={120} value={values.jobRole} onChange={(event) => setField("jobRole", event.target.value)} /></label>
        <label>Programming language<input maxLength={60} value={values.programmingLanguage} onChange={(event) => setField("programmingLanguage", event.target.value)} /></label>
        <label>Marks<input type="number" min="1" max="100" value={values.marks} onChange={(event) => setField("marks", event.target.value)} /></label>
        <label className="question-editor-wide">Question description<textarea required maxLength={6000} rows="3" value={values.description} onChange={(event) => setField("description", event.target.value)} /></label>
        <label className="question-editor-wide">Expected answer / evaluation guidance<textarea required maxLength={6000} rows="3" value={values.expectedAnswer} onChange={(event) => setField("expectedAnswer", event.target.value)} /></label>
        <label>Important concepts (one per line)<textarea rows="3" value={listValues.concepts} onChange={(event) => setList("concepts", event.target.value)} /></label>
        <label>Suggested answer points (one per line)<textarea rows="3" value={listValues.answerPoints} onChange={(event) => setList("answerPoints", event.target.value)} /></label>
        <label>Follow-up questions (one per line)<textarea rows="3" value={listValues.followUps} onChange={(event) => setList("followUps", event.target.value)} /></label>
        <label>Evaluation criteria (one per line)<textarea rows="3" value={listValues.evaluationCriteria} onChange={(event) => setList("evaluationCriteria", event.target.value)} /></label>
        {values.category === "coding" && (
          <>
            <label className="question-editor-wide">Coding problem statement<textarea required rows="3" value={values.coding.problemStatement} onChange={(event) => setCodingField("problemStatement", event.target.value)} /></label>
            <label>Input format<textarea required rows="2" value={values.coding.inputFormat} onChange={(event) => setCodingField("inputFormat", event.target.value)} /></label>
            <label>Output format<textarea required rows="2" value={values.coding.outputFormat} onChange={(event) => setCodingField("outputFormat", event.target.value)} /></label>
            <label>Constraints<textarea required rows="2" value={values.coding.constraints} onChange={(event) => setCodingField("constraints", event.target.value)} /></label>
            <label>Sample input<textarea required rows="2" value={values.coding.sampleInput} onChange={(event) => setCodingField("sampleInput", event.target.value)} /></label>
            <label>Sample output<textarea required rows="2" value={values.coding.sampleOutput} onChange={(event) => setCodingField("sampleOutput", event.target.value)} /></label>
            <label className="question-editor-wide">Test cases (JSON array)<textarea required rows="5" value={listValues.testCases} onChange={(event) => setList("testCases", event.target.value)} /></label>
            <label className="question-editor-wide">Coding evaluation criteria (one per line)<textarea rows="2" value={listValues.codingEvaluationCriteria} onChange={(event) => setList("codingEvaluationCriteria", event.target.value)} /></label>
          </>
        )}
      </div>
      {error && <p className="question-bank-error" role="alert">{error}</p>}
      <div className="question-editor-actions">
        {onCancel && <button type="button" className="secondary-button" onClick={onCancel} disabled={saving}>Cancel</button>}
        <button type="submit" className="primary-button" disabled={saving}>{saving ? "Saving…" : saveLabel}</button>
      </div>
    </form>
  );
}

function downloadJson(data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "genie-interview-questions.json";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function QuestionBankManager({ onBack }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(adminTokenKey) || "");
  const [tokenDraft, setTokenDraft] = useState(() => sessionStorage.getItem(adminTokenKey) || "");
  const [questions, setQuestions] = useState([]);
  const [counts, setCounts] = useState({ generated: 0, published: 0, total: 0 });
  const [claudeConfigured, setClaudeConfigured] = useState(false);
  const [apiReady, setApiReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [editingId, setEditingId] = useState("");
  const [creating, setCreating] = useState(false);
  const [previewQuestions, setPreviewQuestions] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [generation, setGeneration] = useState({ category: "technical", difficulty: "L1", count: 5, courseName: "", subject: "", companyName: "", jobRole: "", programmingLanguage: "", syllabusContext: "" });
  const importInput = useRef(null);

  const loadQuestions = async (activeToken = token) => {
    if (!activeToken) return;
    setLoading(true);
    setError("");
    try {
      const result = await request("/api/admin/interview-questions", activeToken);
      setQuestions(result.questions || []);
      setCounts(result.counts || { generated: 0, published: 0, total: 0 });
      setClaudeConfigured(result.claudeConfigured === true);
      setApiReady(true);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the question bank.");
      setQuestions([]);
      setApiReady(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadQuestions(token);
  }, [token]);

  const visibleQuestions = useMemo(() => questions.filter((question) => {
    const matchesText = !search || [question.title, question.subject, question.courseName, question.jobRole, question.companyName]
      .some((value) => String(value || "").toLowerCase().includes(search.toLowerCase()));
    return matchesText && (!filterCategory || question.category === filterCategory);
  }), [questions, search, filterCategory]);

  const connect = (event) => {
    event.preventDefault();
    const nextToken = tokenDraft.trim();
    if (!nextToken) {
      setError("Enter the administrator token configured on the backend.");
      return;
    }
    sessionStorage.setItem(adminTokenKey, nextToken);
    setToken(nextToken);
    setNotice("");
  };

  const disconnect = () => {
    sessionStorage.removeItem(adminTokenKey);
    setToken("");
    setTokenDraft("");
    setQuestions([]);
    setError("");
    setNotice("Admin session ended.");
  };

  const generate = async (event) => {
    event.preventDefault();
    setGenerating(true);
    setError("");
    setNotice("");
    try {
      const result = await request("/api/admin/interview-questions/generate", token, {
        method: "POST",
        body: JSON.stringify({ ...generation, count: Number(generation.count) }),
      });
      setPreviewQuestions(result.questions || []);
      setNotice(`${result.questions?.length || 0} questions ready for review${result.duplicatesSkipped ? `; ${result.duplicatesSkipped} duplicates skipped` : ""}. Nothing is saved until you choose Save draft.`);
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : "Question generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const saveNewQuestion = async (payload, origin = "manual") => {
    await request("/api/admin/interview-questions", token, {
      method: "POST",
      body: JSON.stringify({ ...payload, source: origin }),
    });
    setCreating(false);
    setNotice("Question saved as a draft.");
    await loadQuestions();
  };

  const saveEditedQuestion = async (questionId, payload) => {
    await request(`/api/admin/interview-questions/${encodeURIComponent(questionId)}`, token, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    setEditingId("");
    setNotice("Question updated as a new draft version. Approval and publication were reset.");
    await loadQuestions();
  };

  const saveGeneratedQuestion = async (previewQuestion, payload) => {
    await saveNewQuestion(payload, "claude");
    setPreviewQuestions((current) => current.filter((item) => item !== previewQuestion));
  };

  const setQuestionStatus = async (questionId, status) => {
    setError("");
    setNotice("");
    try {
      await request(`/api/admin/interview-questions/${encodeURIComponent(questionId)}/status`, token, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice(status === "published" ? "Question published to Genie Bot." : `Question marked ${status}.`);
      await loadQuestions();
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "Could not update question status.");
    }
  };

  const removeQuestion = async (questionId) => {
    if (!window.confirm("Delete this question and its saved version history?")) return;
    setError("");
    try {
      await request(`/api/admin/interview-questions/${encodeURIComponent(questionId)}`, token, { method: "DELETE" });
      setNotice("Question deleted.");
      await loadQuestions();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete the question.");
    }
  };

  const exportQuestions = async () => {
    try {
      const result = await request("/api/admin/interview-questions/export", token);
      downloadJson(result);
      setNotice("Question bank exported.");
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "Could not export the question bank.");
    }
  };

  const importQuestions = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setNotice("");
    try {
      const content = JSON.parse(await file.text());
      const result = await request("/api/admin/interview-questions/import", token, {
        method: "POST",
        body: JSON.stringify(content),
      });
      setNotice(`${result.imported} questions imported as drafts; ${result.duplicatesSkipped} duplicates skipped.`);
      await loadQuestions();
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Could not import the question file.");
    } finally {
      event.target.value = "";
    }
  };

  return (
    <section className="question-bank-page">
      <div className="question-bank-header">
        <button type="button" className="secondary-button" onClick={onBack}>← Smart Interview Tools</button>
        <div>
          <span className="section-kicker">SMART INTERVIEW TOOLS</span>
          <h1>Interview Question Bank</h1>
          <p>Review and publish prepared questions for Genie Bot interview practice.</p>
        </div>
      </div>

      <div className="question-bank-connection panel">
        <div>
          <strong>Admin access</strong>
          <p>Management is protected by the backend-only <code>QUESTION_BANK_ADMIN_TOKEN</code>.</p>
        </div>
        {token ? (
          <button type="button" className="secondary-button" onClick={disconnect}>Disconnect admin session</button>
        ) : (
          <form onSubmit={connect} className="question-bank-token-form">
            <label htmlFor="question-bank-token">Administrator token</label>
            <input id="question-bank-token" type="password" autoComplete="current-password" value={tokenDraft} onChange={(event) => setTokenDraft(event.target.value)} />
            <button type="submit" className="primary-button">Connect</button>
          </form>
        )}
      </div>

      {error && <p className="question-bank-error" role="alert">{error}</p>}
      {notice && <p className="question-bank-notice" role="status">{notice}</p>}

      {token && (
        <>
          <div className="question-bank-stats">
            <article><span>Total questions</span><strong>{counts.total}</strong></article>
            <article><span>Claude generated</span><strong>{counts.generated}</strong></article>
            <article><span>Published to Genie Bot</span><strong>{counts.published}</strong></article>
            <article><span>Genie Bot integration</span><strong className={`question-bank-live${apiReady ? "" : " is-unavailable"}`}>{loading ? "Checking…" : apiReady ? "Ready" : "Unavailable"}</strong></article>
          </div>

          <div className="question-bank-limitation">
            Course enrollment verification is not configured in this portal yet. Genie Bot only serves published questions without a course restriction; course-tagged questions remain admin-only.
          </div>

          <section className="question-bank-generation panel">
            <div className="question-bank-section-heading">
              <div><span className="section-kicker">BATCH QUESTION PREPARATION</span><h2>Generate questions using Claude</h2></div>
              <span className={`question-bank-config ${claudeConfigured ? "is-ready" : ""}`}>{claudeConfigured ? "Claude configured" : "Claude not configured"}</span>
            </div>
            <p>Generation is only requested when you submit this form. Questions are returned as an editable preview and are not stored until you save them.</p>
            <form className="question-bank-generation-form" onSubmit={generate}>
              <label>Category<select value={generation.category} onChange={(event) => setGeneration((current) => ({ ...current, category: event.target.value }))}>{categories.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
              <label>Difficulty<select value={generation.difficulty} onChange={(event) => setGeneration((current) => ({ ...current, difficulty: event.target.value }))}>{levels.map((level) => <option key={level} value={level}>{level}</option>)}</select></label>
              <label>Batch size (max 8)<input type="number" min="1" max="8" value={generation.count} onChange={(event) => setGeneration((current) => ({ ...current, count: event.target.value }))} /></label>
              <label>Course name (optional)<input maxLength={120} value={generation.courseName} onChange={(event) => setGeneration((current) => ({ ...current, courseName: event.target.value }))} /></label>
              <label>Subject<input maxLength={120} value={generation.subject} onChange={(event) => setGeneration((current) => ({ ...current, subject: event.target.value }))} /></label>
              <label>Company (optional)<input maxLength={120} value={generation.companyName} onChange={(event) => setGeneration((current) => ({ ...current, companyName: event.target.value }))} /></label>
              <label>Job role<input maxLength={120} value={generation.jobRole} onChange={(event) => setGeneration((current) => ({ ...current, jobRole: event.target.value }))} /></label>
              <label>Programming language<input maxLength={60} value={generation.programmingLanguage} onChange={(event) => setGeneration((current) => ({ ...current, programmingLanguage: event.target.value }))} /></label>
              <label className="question-bank-context">Authorized syllabus / learning context<textarea rows="3" maxLength={10000} value={generation.syllabusContext} onChange={(event) => setGeneration((current) => ({ ...current, syllabusContext: event.target.value }))} /></label>
              {generation.category === "company" && <p className="question-bank-company-note">Company questions are AI-generated practice material, not verified or actual company interview questions.</p>}
              <button type="submit" className="primary-button" disabled={generating || !claudeConfigured}>{generating ? "Generating…" : "Generate preview"}</button>
            </form>
          </section>

          {previewQuestions.length > 0 && (
            <section className="question-bank-preview">
              <div className="question-bank-section-heading"><div><span className="section-kicker">NOT SAVED YET</span><h2>Generated question preview</h2></div></div>
              {previewQuestions.map((question, index) => (
                <details className="question-bank-item" key={`${question.title}-${index}`}>
                  <summary><span><strong>{question.title}</strong><small>{question.category} · {question.difficulty}{question.subject ? ` · ${question.subject}` : ""}</small></span><span className="question-bank-status draft">Preview</span></summary>
                  <QuestionEditor initial={question} source="claude" saveLabel="Save as draft" onSave={(payload) => saveGeneratedQuestion(question, payload)} />
                </details>
              ))}
            </section>
          )}

          <section className="question-bank-list-section">
            <div className="question-bank-section-heading">
              <div><span className="section-kicker">QUESTION REPOSITORY</span><h2>Manage questions</h2></div>
              <div className="question-bank-toolbar">
                <button type="button" className="primary-button" onClick={() => setCreating((current) => !current)}>{creating ? "Cancel new question" : "＋ Create question"}</button>
                <button type="button" className="secondary-button" onClick={exportQuestions}>Export JSON</button>
                <button type="button" className="secondary-button" onClick={() => importInput.current?.click()}>Import JSON</button>
                <input ref={importInput} type="file" accept="application/json,.json" hidden onChange={importQuestions} />
              </div>
            </div>
            {creating && <div className="question-bank-item"><QuestionEditor onCancel={() => setCreating(false)} onSave={(payload) => saveNewQuestion(payload)} /></div>}
            <div className="question-bank-filters">
              <input aria-label="Search questions" placeholder="Search title, course, subject, company…" value={search} onChange={(event) => setSearch(event.target.value)} />
              <select aria-label="Filter by category" value={filterCategory} onChange={(event) => setFilterCategory(event.target.value)}>
                <option value="">All categories</option>
                {categories.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
              <button type="button" className="text-action" onClick={() => { setSearch(""); setFilterCategory(""); }}>Reset</button>
              <button type="button" className="text-action" onClick={() => loadQuestions()} disabled={loading}>{loading ? "Refreshing…" : "Refresh"}</button>
            </div>
            {loading && questions.length === 0 ? <p className="question-bank-empty">Loading question bank…</p> :
              visibleQuestions.length === 0 ? <p className="question-bank-empty">{questions.length ? "No questions match these filters." : "No questions have been added yet. Generate, import, or create one to get started."}</p> :
                <div className="question-bank-list">
                  {visibleQuestions.map((question) => (
                    <article className="question-bank-item" key={question.questionId}>
                      {editingId === question.questionId ? (
                        <QuestionEditor initial={question} onCancel={() => setEditingId("")} onSave={(payload) => saveEditedQuestion(question.questionId, payload)} saveLabel="Save new version" />
                      ) : (
                        <>
                          <div className="question-bank-item-heading">
                            <div><h3>{question.title}</h3><p>{categories.find(([id]) => id === question.category)?.[1] || question.category} · {question.difficulty}{question.subject ? ` · ${question.subject}` : ""}{question.courseName ? ` · ${question.courseName}` : ""}</p></div>
                            <span className={`question-bank-status ${question.status || "draft"}`}>{question.status || "draft"}</span>
                          </div>
                          <p className="question-bank-description">{question.description}</p>
                          {question.category === "company" && <p className="question-bank-company-note">AI-generated practice question; not verified company interview content.</p>}
                          <div className="question-bank-version">Version {question.version || 1}</div>
                          {!!question.history?.length && <details className="question-bank-version-history">
                            <summary>Previous versions ({question.history.length})</summary>
                            <ol>{question.history.map((version) => <li key={`${version.version}-${version.savedAt}`}>v{version.version} · {new Date(version.savedAt).toLocaleString()} · {version.snapshot?.title || "Question version"}</li>)}</ol>
                          </details>}
                          <div className="question-bank-item-actions">
                            <button type="button" className="text-action" onClick={() => setEditingId(question.questionId)}>Edit</button>
                            {question.status !== "approved" && question.status !== "published" && <button type="button" className="text-action" onClick={() => setQuestionStatus(question.questionId, "approved")}>Approve</button>}
                            {question.approved && !question.published && <button type="button" className="text-action" onClick={() => setQuestionStatus(question.questionId, "published")}>Publish</button>}
                            {question.status !== "rejected" && <button type="button" className="text-action" onClick={() => setQuestionStatus(question.questionId, "rejected")}>Reject</button>}
                            <button type="button" className="text-action danger" onClick={() => removeQuestion(question.questionId)}>Delete</button>
                          </div>
                        </>
                      )}
                    </article>
                  ))}
                </div>}
          </section>
        </>
      )}
    </section>
  );
}
