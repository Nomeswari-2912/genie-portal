import React, { useEffect, useRef, useState } from "react";

const languages = [
  { code: "en", name: "English", flag: "🇺🇸" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "de", name: "Deutsch", flag: "🇩🇪" },
  { code: "ru", name: "Русский", flag: "🇷🇺" },
  { code: "zh", name: "中文", flag: "🇨🇳" },
  { code: "hi", name: "हिन्दी", flag: "🇮🇳" },
  { code: "te", name: "తెలుగు", flag: "🇮🇳" },
];

const speechLanguages = {
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  ru: "ru-RU",
  zh: "zh-CN",
  hi: "hi-IN",
  te: "te-IN",
};

function getSpeechRecognition() {
  return window.SpeechRecognition || window.webkitSpeechRecognition;
}

export default function DoubtClarification() {
  const [language, setLanguage] = useState("en");
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [message, setMessage] = useState("");
  const [answer, setAnswer] = useState("");
  const [answerProvider, setAnswerProvider] = useState(null);
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const fileInput = useRef(null);
  const answerRef = useRef(null);
  const messageInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const transcriptRef = useRef("");
  const discardTranscriptRef = useRef(false);
  const [listening, setListening] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [genieMode, setGenieMode] = useState("ask");
  const [practiceCategory, setPracticeCategory] = useState("technical");
  const [practiceDifficulty, setPracticeDifficulty] = useState("L1");
  const [practiceQuestions, setPracticeQuestions] = useState([]);
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [practiceAnswer, setPracticeAnswer] = useState("");
  const [practiceEvaluation, setPracticeEvaluation] = useState(null);
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [practiceEvaluating, setPracticeEvaluating] = useState(false);
  const [practiceError, setPracticeError] = useState("");

  useEffect(() => {
    if (!image) {
      setImagePreview("");
      return undefined;
    }

    const preview = URL.createObjectURL(image);
    setImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [image]);

  useEffect(() => () => recognitionRef.current?.stop(), []);

  useEffect(() => {
    const answerEl = answerRef.current;
    const inputEl = messageInputRef.current;
    if (!answerEl || !inputEl) return undefined;
    const syncHeight = () => {
      inputEl.style.height = `${answerEl.offsetHeight}px`;
    };
    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(answerEl);
    window.addEventListener("resize", syncHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncHeight);
    };
  }, []);

  useEffect(() => {
    if (genieMode !== "practice") return undefined;
    let active = true;
    setPracticeLoading(true);
    setPracticeError("");
    setPracticeEvaluation(null);
    setPracticeAnswer("");
    fetch(`/api/interview-questions/practice?category=${encodeURIComponent(practiceCategory)}&difficulty=${encodeURIComponent(practiceDifficulty)}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load interview practice questions.");
        if (active) {
          setPracticeQuestions(result.questions || []);
          setPracticeIndex(0);
        }
      })
      .catch((error) => {
        if (active) {
          setPracticeQuestions([]);
          setPracticeError(error instanceof Error ? error.message : "Could not load interview practice questions.");
        }
      })
      .finally(() => {
        if (active) setPracticeLoading(false);
      });
    return () => { active = false; };
  }, [genieMode, practiceCategory, practiceDifficulty]);

  const submitPracticeAnswer = async (event) => {
    event.preventDefault();
    const currentQuestion = practiceQuestions[practiceIndex];
    if (!currentQuestion || !practiceAnswer.trim() || practiceEvaluating) return;
    setPracticeEvaluating(true);
    setPracticeError("");
    setPracticeEvaluation(null);
    try {
      const response = await fetch("/api/interview-questions/practice/evaluate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ questionId: currentQuestion.questionId, answer: practiceAnswer.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Genie could not evaluate this answer.");
      setPracticeEvaluation(result);
    } catch (error) {
      setPracticeError(error instanceof Error ? error.message : "Genie could not evaluate this answer.");
    } finally {
      setPracticeEvaluating(false);
    }
  };

  const nextPracticeQuestion = () => {
    setPracticeIndex((current) => (current + 1) % practiceQuestions.length);
    setPracticeAnswer("");
    setPracticeEvaluation(null);
    setPracticeError("");
  };

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) {
      setVoiceError("Voice input is not supported in this browser. You can type your message instead.");
      return;
    }

    setVoiceError("");
    setVoiceDraft("");
    transcriptRef.current = "";
    discardTranscriptRef.current = false;
    const recognition = new SpeechRecognition();
    recognition.lang = speechLanguages[language] || "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => setListening(true);
    recognition.onresult = (event) => {
      let interim = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const transcript = event.results[index][0]?.transcript?.trim();
        if (!transcript) continue;
        if (event.results[index].isFinal) {
          transcriptRef.current = `${transcriptRef.current} ${transcript}`.trim();
        } else {
          interim = `${interim} ${transcript}`.trim();
        }
      }
      setVoiceDraft([transcriptRef.current, interim].filter(Boolean).join(" "));
    };
    recognition.onerror = (event) => {
      const error = event.error === "not-allowed"
        ? "Microphone access was denied. Allow microphone access or type your message."
        : event.error === "no-speech"
          ? "No speech was detected. Try again or type your message."
          : `Voice input failed (${event.error}). You can type your message instead.`;
      setVoiceError(error);
      setListening(false);
    };
    recognition.onend = () => {
      const transcript = transcriptRef.current.trim();
      if (transcript && !discardTranscriptRef.current) {
        setMessage((current) => [current.trim(), transcript].filter(Boolean).join(" ").slice(0, 1000));
      }
      setVoiceDraft("");
      setListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (error) {
      console.error("Could not start Genie voice input.", error);
      recognitionRef.current = null;
      setListening(false);
      setVoiceError("Could not start voice input. Check microphone permission and try again.");
    }
  };

  const chooseImage = (event) => {
    const selected = event.target.files?.[0];
    if (!selected) return;

    setErrorMessage("");
    setActionMessage("");
    setAnswer("");
    setAnswerProvider(null);
    setMessages([]);
    if (!selected.type.startsWith("image/")) {
      setImage(null);
      setStatus("error");
      setErrorMessage("Choose an image file to continue.");
      event.target.value = "";
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setImage(null);
      setStatus("error");
      setErrorMessage("Choose an image smaller than 10 MB.");
      event.target.value = "";
      return;
    }

    setImage(selected);
    setStatus("ready");
  };

  const getAnswer = async (event) => {
    event.preventDefault();
    const currentMessage = message.trim();
    if ((!image && !currentMessage) || status === "loading" || listening || (messages.length > 0 && !currentMessage)) return;

    setStatus("loading");
    setErrorMessage("");
    setActionMessage("");
    setAnswerProvider(null);

    const formData = new FormData();
    if (image) formData.append("image", image);
    formData.append("language", language);
    formData.append("message", currentMessage);
    formData.append("history", JSON.stringify(messages.slice(-6).map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      text: turn.text,
    }))));

    try {
      const response = await fetch("/api/solve-image", {
        method: "POST",
        body: formData,
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || `The image could not be answered (HTTP ${response.status}).`);
      }
      if (typeof result.answer !== "string" || !result.answer.trim()) {
        throw new Error("The AI service did not return an answer. Try another image.");
      }

      const answerText = result.answer.trim();
      setAnswer(answerText);
      setAnswerProvider({
        provider: result.provider,
        model: result.model,
        cacheHit: result.cacheHit === true,
      });
      setMessage("");
      setMessages((current) => [
        ...current,
        { role: "user", text: currentMessage || "Please explain this screenshot." },
        { role: "assistant", text: answerText },
      ]);
      setStatus("answered");
    } catch (error) {
      console.error("Could not get Genie's answer.", error);
      setErrorMessage(error instanceof Error ? error.message : "Genie could not answer. Please try again.");
      setStatus("error");
    }
  };

  const clearImage = () => {
    discardTranscriptRef.current = true;
    recognitionRef.current?.stop();
    setImage(null);
    setMessage("");
    setAnswer("");
    setAnswerProvider(null);
    setMessages([]);
    setStatus("idle");
    setErrorMessage("");
    setActionMessage("");
    setVoiceError("");
    setVoiceDraft("");
    if (fileInput.current) fileInput.current.value = "";
  };

  const copyAnswer = async () => {
    try {
      await navigator.clipboard.writeText(answer);
      setActionMessage("Answer copied.");
    } catch (error) {
      console.error("Could not copy the answer.", error);
      setActionMessage("Copy is unavailable in this browser.");
    }
  };

  const downloadAnswer = () => {
    const url = URL.createObjectURL(new Blob([answer], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "genie-answer.txt";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setActionMessage("Answer downloaded.");
  };

  return (
    <div className="tool-page genie-page">
      <div className="page-heading genie-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR DOUBT-CLARIFICATION COMPANION</div>
          <h1>Every question deserves <span className="serif-accent">a clear answer.</span></h1>
          <p>{genieMode === "practice" ? "Practice from the approved interview question bank and get AI-powered feedback." : "Upload a screenshot or type a question, then continue with follow-ups."}</p>
        </div>
        {genieMode === "ask" && <label className="language-picker">
          <span>ANSWER LANGUAGE</span>
          <select aria-label="Answer language" value={language} onChange={(event) => setLanguage(event.target.value)}>
            {languages.map((item) => <option key={item.code} value={item.code}>{item.flag} {item.name}</option>)}
          </select>
        </label>}
      </div>

      <div className="genie-mode-tabs" role="tablist" aria-label="Genie Bot mode">
        <button type="button" role="tab" aria-selected={genieMode === "ask"} className={genieMode === "ask" ? "active" : ""} onClick={() => setGenieMode("ask")}>Ask Genie</button>
        <button type="button" role="tab" aria-selected={genieMode === "practice"} className={genieMode === "practice" ? "active" : ""} onClick={() => setGenieMode("practice")}>Interview Practice</button>
      </div>

      {genieMode === "practice" ? (
        <section className="genie-practice-panel panel" aria-label="Interview question practice">
          <div className="genie-practice-filters">
            <label>Interview category<select value={practiceCategory} onChange={(event) => setPracticeCategory(event.target.value)}>
              <option value="basic">Basic</option><option value="technical">Technical</option><option value="advanced">Advanced-level</option><option value="company">Company-based</option><option value="hr">HR</option><option value="coding">Programming and coding</option><option value="resume">Resume-based</option><option value="subject">Subject-specific</option>
            </select></label>
            <label>Difficulty<select value={practiceDifficulty} onChange={(event) => setPracticeDifficulty(event.target.value)}>{["L1", "L2", "L3"].map((level) => <option key={level} value={level}>{level}</option>)}</select></label>
          </div>
          {practiceCategory === "company" && <p className="genie-practice-disclaimer">Company-based questions are AI-generated practice material, not verified or actual company interview questions.</p>}
          <p className="genie-practice-disclaimer">Only approved and published general questions are available here. Course-specific practice will be enabled when verified student enrollment data is integrated.</p>
          <p className="genie-practice-disclaimer">Your submitted answer is sent to the configured Genie AI provider for feedback. Do not include personal or confidential information.</p>
          {practiceLoading ? <div className="answer-placeholder loading-answer" role="status"><span className="answer-spinner" /><p>Loading approved questions…</p></div> :
            practiceError && !practiceQuestions.length ? <div className="answer-notice" role="alert"><span>!</span><p>{practiceError}</p></div> :
              practiceQuestions.length === 0 ? <div className="question-bank-empty">No published questions are available for this category and level yet. Check back after an administrator publishes questions.</div> :
                <form onSubmit={submitPracticeAnswer}>
                  <article className="genie-practice-question">
                    <div className="genie-practice-question-meta"><span>{practiceCategory}</span><span>{practiceDifficulty}</span><span>{practiceIndex + 1} of {practiceQuestions.length}</span></div>
                    <h2>{practiceQuestions[practiceIndex].title}</h2>
                    <p>{practiceQuestions[practiceIndex].description}</p>
                    {practiceQuestions[practiceIndex].subject && <small>Subject: {practiceQuestions[practiceIndex].subject}</small>}
                    {practiceQuestions[practiceIndex].companyName && <small>Company practice: {practiceQuestions[practiceIndex].companyName}{practiceQuestions[practiceIndex].jobRole ? ` · ${practiceQuestions[practiceIndex].jobRole}` : ""}</small>}
                    {practiceQuestions[practiceIndex].coding && <div className="genie-practice-coding">
                      <p><strong>Problem</strong><br />{practiceQuestions[practiceIndex].coding.problemStatement}</p>
                      <p><strong>Input format</strong><br />{practiceQuestions[practiceIndex].coding.inputFormat}</p>
                      <p><strong>Output format</strong><br />{practiceQuestions[practiceIndex].coding.outputFormat}</p>
                      <p><strong>Constraints</strong><br />{practiceQuestions[practiceIndex].coding.constraints}</p>
                      <div><strong>Sample input</strong><pre>{practiceQuestions[practiceIndex].coding.sampleInput}</pre></div>
                      <div><strong>Sample output</strong><pre>{practiceQuestions[practiceIndex].coding.sampleOutput}</pre></div>
                    </div>}
                  </article>
                  <label className="genie-practice-answer-label" htmlFor="genie-practice-answer">Your answer</label>
                  <textarea id="genie-practice-answer" className="genie-practice-answer" value={practiceAnswer} onChange={(event) => setPracticeAnswer(event.target.value)} maxLength={5000} rows={6} placeholder="Write your answer here…" disabled={practiceEvaluating} />
                  {practiceError && <p className="question-bank-error" role="alert">{practiceError}</p>}
                  <div className="genie-practice-actions">
                    <button type="submit" className="primary-button" disabled={!practiceAnswer.trim() || practiceEvaluating}>{practiceEvaluating ? "Evaluating…" : "Submit answer"}</button>
                    {practiceQuestions.length > 1 && <button type="button" className="secondary-button" onClick={nextPracticeQuestion}>Next question</button>}
                  </div>
                  {practiceEvaluation && <article className="genie-practice-feedback" aria-live="polite">
                    <div><span className="section-kicker">GENIE FEEDBACK</span><strong>{practiceEvaluation.score}/100</strong></div>
                    <p>{practiceEvaluation.feedback}</p>
                    {!!practiceEvaluation.strengths?.length && <section><h3>Strengths</h3><ul>{practiceEvaluation.strengths.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></section>}
                    {!!practiceEvaluation.improvements?.length && <section><h3>Suggestions to improve</h3><ul>{practiceEvaluation.improvements.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></section>}
                    {practiceEvaluation.followUp && <section><h3>Suggested follow-up question</h3><p>{practiceEvaluation.followUp}</p></section>}
                    <small>Evaluation by {practiceEvaluation.provider} · {practiceEvaluation.model}</small>
                  </article>}
                </form>}
        </section>
      ) : <div className="doubt-layout">
        <div className="doubt-main">
          <section className="doubt-question panel" aria-labelledby="question-title">
            <div className="doubt-section-heading">
              <div><span className="section-kicker">{image ? "YOUR SCREENSHOT" : "ASK GENIE"}</span><h2 id="question-title">{messages.length ? (image ? "Ask a follow-up about this screenshot." : "Ask Genie a follow-up.") : image ? "Screenshot ready. Ask Genie about it." : "Ask a question or upload a screenshot."}</h2></div>
              {image && <span className="image-ready-badge"><i /> Image ready</span>}
            </div>
            {image && imagePreview ? (
              <div className="uploaded-question">
                <img src={imagePreview} alt={`Screenshot preview: ${image.name}`} />
                <div><strong>{image.name}</strong><span>{(image.size / 1024).toFixed(0)} KB · Ready to solve</span></div>
                <button className="remove-image-button" type="button" onClick={clearImage} aria-label="Remove uploaded screenshot" disabled={status === "loading"}>×</button>
              </div>
            ) : (
              <button className="screenshot-dropzone" type="button" onClick={() => fileInput.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
                event.preventDefault();
                const file = event.dataTransfer.files?.[0];
                if (!file) return;
                const transfer = new DataTransfer();
                transfer.items.add(file);
                if (fileInput.current) {
                  fileInput.current.files = transfer.files;
                  fileInput.current.dispatchEvent(new Event("change", { bubbles: true }));
                }
              }}>
                <span className="dropzone-icon">↥</span>
                <strong>Choose a screenshot to upload</strong>
                <span>or drag and drop an image here</span>
                <small>PNG, JPG, WEBP · Up to 10 MB</small>
                <small>You can also ask Genie without a screenshot below.</small>
              </button>
            )}
          </section>

          <section className="doubt-answer panel" aria-labelledby="answer-title" aria-live="polite" ref={answerRef}>
            <div className="doubt-section-heading answer-heading">
              <div><span className="section-kicker">GENIE’S EXPLANATION</span><h2 id="answer-title">{messages.length ? "Conversation with Genie" : "Answer"}</h2></div>
              {status === "answered" && (
                <span className="answer-ready">
                  <i /> Answer ready
                  {answerProvider && (
                    <small className="genie-provider-meta">
                      {answerProvider.provider === "ollama" ? "Local" : "External"} · {answerProvider.provider} · {answerProvider.model}
                      {answerProvider.cacheHit ? " · cached" : ""}
                    </small>
                  )}
                </span>
              )}
            </div>

            {messages.length > 0 && (
              <div className="genie-chat-thread">
                {messages.map((turn, index) => (
                  <article className={`genie-chat-turn ${turn.role === "user" ? "from-user" : "from-genie"}`} key={`${index}-${turn.role}`}>
                    <strong>{turn.role === "user" ? "You" : "Genie"}</strong>
                    <p>{turn.text}</p>
                  </article>
                ))}
              </div>
            )}
            {status === "loading" && (
              <div className="answer-placeholder loading-answer" role="status">
                <span className="answer-spinner" />
                <p>{messages.length ? "Genie is thinking…" : image ? "Genie is analyzing your screenshot and preparing an explanation…" : "Genie is answering your question…"}</p>
              </div>
            )}
            {status === "error" && <div className="answer-notice" role="alert"><span>!</span><p>{errorMessage}</p></div>}
            {messages.length === 0 && status !== "loading" && status !== "error" && (
              <div className="answer-placeholder"><img className="answer-genie-icon" src="/genie-mascot.png" alt="" /><p>Genie's answer will appear here after you ask a question or upload a screenshot.</p></div>
            )}

            {status === "answered" && (
              <div className="answer-actions">
                <button type="button" className="secondary-button" onClick={clearImage}>＋ Start a New Conversation</button>
                <div>
                  <button type="button" className="text-action" onClick={downloadAnswer}><span>↓</span> Download</button>
                  <button type="button" className="text-action" onClick={copyAnswer}><span>▢</span> Copy</button>
                </div>
              </div>
            )}
            {actionMessage && <span className="action-feedback" role="status">{actionMessage}</span>}
          </section>

          <form className="doubt-compose panel upload-only-compose genie-form-container" onSubmit={getAnswer}>
            <div className="genie-message-entry genie-message-box">
              <div className="genie-message-heading">
                <label className="message-field-label" htmlFor="genie-message">MESSAGE TO GENIE <span>{image ? "OPTIONAL" : "REQUIRED"}</span></label>
                <button className={`voice-input-button${listening ? " is-listening" : ""}`} type="button" onClick={toggleVoiceInput} aria-pressed={listening} disabled={status === "loading"}>
                  <span aria-hidden="true">{listening ? "■" : "🎙"}</span> {listening ? "Stop listening" : "Speak"}
                </button>
              </div>
              <textarea
                id="genie-message"
                ref={messageInputRef}
                className="genie-message-input"
                value={[message, voiceDraft].filter(Boolean).join(" ")}
                onChange={(event) => setMessage(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder={messages.length ? (image ? "Ask a follow-up about the screenshot…" : "Ask Genie a follow-up…") : "Ask Genie a question or tell it what to focus on…"}
                maxLength={1000}
                rows={2}
                disabled={status === "loading" || listening}
              />
              {listening && <span className="voice-input-status" role="status">Listening… speak your question. Your words will appear here.</span>}
              <span className="voice-input-help">Speak to dictate, then review and press Get Answer. Enter sends; Shift+Enter adds a line.</span>
              {voiceError && <span className="voice-input-error" role="alert">{voiceError}</span>}
            </div>
            <div className="upload-only-entry genie-upload-box">
              <input ref={fileInput} className="file-input-hidden" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={chooseImage} aria-label="Upload a screenshot" disabled={status === "loading"} />
              <button type="button" className="upload-button" onClick={() => fileInput.current?.click()} disabled={status === "loading"}><span>↥</span> {image ? "Change Screenshot" : "Upload Screenshot"}</button>
              <span className="upload-hint">PNG, JPG, WEBP · up to 10 MB</span>
            </div>
            <div className="compose-actions">
              <button type="button" className="clear-button" onClick={clearImage} disabled={status === "loading" || (!image && !message.trim() && messages.length === 0 && status !== "error")}>Clear</button>
              <button type="submit" className="get-answer-button" disabled={(!image && !message.trim()) || status === "loading" || listening || (messages.length > 0 && !message.trim())}>{status === "loading" ? "Thinking…" : status === "error" ? "Try again" : messages.length ? "Send" : "Get Answer"} <span>{status === "loading" ? "…" : "→"}</span></button>
            </div>
          </form>
          <p className="genie-disclaimer">{image ? "Your screenshot stays attached while you ask follow-up questions. Check each answer for accuracy." : "You can ask typed questions or upload a screenshot. Check each answer for accuracy."}</p>
        </div>

        <aside className="doubt-aside">
          <div className="doubt-tip"><img className="tip-genie-icon" src="/genie-mascot.png" alt="" /><span className="section-kicker">HOW GENIE HELPS</span><p>Ask a question directly or upload a screenshot from any subject.</p></div>
          <div className="doubt-tip"><span className="tip-sparkle">↺</span><span className="section-kicker">TAKE YOUR TIME</span><p>Genie answers typed questions and explains screenshots in your chosen language.</p></div>
        </aside>
      </div>}

    </div>
  );
}
