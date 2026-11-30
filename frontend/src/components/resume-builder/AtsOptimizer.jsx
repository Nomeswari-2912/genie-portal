import React, { useState } from "react";

function TipList({ title, items, tone = "tip" }) {
  if (!items?.length) return null;
  return (
    <div className={`rb-ats-block rb-ats-${tone}`}>
      <h4>{title}</h4>
      <ul>
        {items.map((item, index) => <li key={index}>{item}</li>)}
      </ul>
    </div>
  );
}

export default function AtsOptimizer({ open, onClose, onAnalyze, onApplySkills, busy }) {
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  if (!open) return null;

  const analyze = async () => {
    if (!jobDescription.trim()) {
      setError("Paste the job description first.");
      return;
    }
    setError("");
    try {
      const data = await onAnalyze(jobDescription.trim());
      setResult(data);
    } catch (err) {
      setError(err?.message || "The ATS analysis failed. Please try again.");
      setResult(null);
    }
  };

  const score = result?.score;
  const scoreTone = score == null ? "" : score >= 70 ? "good" : score >= 40 ? "mid" : "low";

  return (
    <div className="rb-modal-overlay" role="dialog" aria-modal="true" aria-label="Beat the ATS">
      <div className="rb-modal">
        <header className="rb-modal-head">
          <div>
            <span className="section-kicker">BEAT THE ATS</span>
            <h2>Optimize with AI</h2>
          </div>
          <button type="button" className="rb-modal-close" onClick={onClose} aria-label="Close">×</button>
        </header>

        <div className="rb-modal-body">
          <label className="rb-field">
            <span className="rb-field-label">Job Description</span>
            <textarea
              className="rb-input rb-textarea"
              rows={7}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job description you are targeting…"
            />
          </label>
          {error && <p className="rb-error">{error}</p>}

          {result && (
            <div className="rb-ats-results">
              <div className={`rb-ats-score ${scoreTone}`}>
                <span className="rb-ats-score-value">{score ?? "—"}</span>
                <span className="rb-ats-score-label">Estimated ATS compatibility</span>
                <span className="rb-ats-score-note">Based on keyword coverage — not a guarantee of scoring or selection.</span>
              </div>

              {result.missingKeywords?.length > 0 && (
                <div className="rb-ats-block">
                  <h4>Missing keywords ({result.missingKeywords.length})</h4>
                  <div className="rb-ats-keywords">
                    {result.missingKeywords.map((kw) => <span key={kw} className="rb-ats-keyword">{kw}</span>)}
                  </div>
                </div>
              )}

              <TipList title="Summary improvements" items={result.analysis?.summaryTips} />
              <TipList title="Bullet point tips" items={result.analysis?.bulletTips} />
              <TipList title="Formatting & structure" items={result.analysis?.generalTips} />

              {result.analysis?.skillSuggestions?.length > 0 && (
                <div className="rb-ats-block">
                  <h4>Suggested skills to add</h4>
                  <div className="rb-ats-keywords">
                    {result.analysis.skillSuggestions.map((skill) => <span key={skill} className="rb-ats-keyword rb-ats-keyword--skill">{skill}</span>)}
                  </div>
                  <button
                    type="button"
                    className="rb-secondary rb-ats-add-skills"
                    onClick={() => {
                      const added = onApplySkills?.(result.analysis.skillSuggestions) || 0;
                      if (added > 0) setError("");
                    }}
                  >
                    + Add these skills to my resume
                  </button>
                </div>
              )}

              {!result.analysis && (
                <p className="rb-ats-note">Keyword analysis completed. Re-run for detailed AI suggestions if needed.</p>
              )}
            </div>
          )}
        </div>

        <footer className="rb-modal-foot">
          <button type="button" className="rb-secondary" onClick={onClose}>Close</button>
          <button type="button" className="rb-primary" disabled={busy} onClick={analyze}>
            {busy ? "Analyzing…" : result ? "Re-analyze" : "Analyze Resume"}
          </button>
        </footer>
      </div>
    </div>
  );
}
