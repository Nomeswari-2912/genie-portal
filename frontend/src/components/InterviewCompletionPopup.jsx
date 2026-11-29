import React from "react";

export default function InterviewCompletionPopup({
  isOpen,
  onClose,
  status = "Completed",
  reason = "",
  questionsAttempted = 0,
  answersSubmitted = 0,
  duration = 0,
  score = null,
  isTerminated = false,
}) {
  if (!isOpen) return null;

  const formatDuration = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) return "—";
    const minutes = Math.floor(seconds / 60);
    const remaining = Math.round(seconds % 60);
    return minutes ? `${minutes}m ${remaining}s` : `${remaining}s`;
  };

  return (
    <div className="interview-completion-overlay" role="dialog" aria-modal="true" aria-label="Interview completed">
      <div className="interview-completion-card">
        <div className="interview-completion-header">
          <div className={`interview-completion-icon ${isTerminated ? "terminated" : "completed"}`}>
            {isTerminated ? "⚠️" : "✅"}
          </div>
          <h2>Your Interview Is Completed</h2>
        </div>

        <div className="interview-completion-message">
          {isTerminated ? (
            <p>
              Your interview session has been automatically ended because suspicious activity was detected during the interview.
              Your interview progress and submitted responses have been saved.
            </p>
          ) : (
            <p>
              Congratulations! You have successfully completed your interview. Your responses have been evaluated and saved.
            </p>
          )}
        </div>

        <div className="interview-completion-details">
          <div className="completion-detail">
            <span className="detail-label">Status</span>
            <span className={`detail-value ${isTerminated ? "terminated" : "completed"}`}>
              {isTerminated ? "Terminated - Policy Violation" : status}
            </span>
          </div>

          {reason && (
            <div className="completion-detail">
              <span className="detail-label">Reason</span>
              <span className="detail-value">{reason}</span>
            </div>
          )}

          <div className="completion-detail">
            <span className="detail-label">Questions Attempted</span>
            <span className="detail-value">{questionsAttempted}</span>
          </div>

          <div className="completion-detail">
            <span className="detail-label">Answers Submitted</span>
            <span className="detail-value">{answersSubmitted}</span>
          </div>

          <div className="completion-detail">
            <span className="detail-label">Duration</span>
            <span className="detail-value">{formatDuration(duration)}</span>
          </div>

          {score !== null && score !== undefined && (
            <div className="completion-detail">
              <span className="detail-label">Overall Score</span>
              <span className="detail-value score">{score}/100</span>
            </div>
          )}
        </div>

        <div className="interview-completion-actions">
          <button type="button" className="primary-button" onClick={onClose}>
            Go to Home
          </button>
        </div>
      </div>
    </div>
  );
}
