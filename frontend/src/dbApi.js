import { apiFetch } from "./api.js";

// Database API client for DynamoDB integration
const dbApi = {
  // Interview History
  async saveInterviewHistory(interviewId, data) {
    try {
      const response = await apiFetch("/api/db/interview-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interviewId, ...data }),
      });
      return await response.json();
    } catch (error) {
      console.error("Error saving interview history:", error);
      return { success: false, error: error.message };
    }
  },

  async getInterviewHistory(userId, interviewId) {
    try {
      const response = await apiFetch(`/api/db/interview-history/${userId}/${interviewId}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting interview history:", error);
      return { success: false, error: error.message };
    }
  },

  async getAllInterviewHistory(userId) {
    try {
      const response = await apiFetch(`/api/db/interview-history/${userId}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting all interview history:", error);
      return { success: false, error: error.message };
    }
  },

  async deleteInterviewHistory(userId, interviewId) {
    try {
      const response = await apiFetch(`/api/db/interview-history/${userId}/${interviewId}`, {
        method: "DELETE",
      });
      return await response.json();
    } catch (error) {
      console.error("Error deleting interview history:", error);
      return { success: false, error: error.message };
    }
  },

  // Question Banks
  async saveQuestionBank(userId, sessionId, questions) {
    try {
      const response = await apiFetch("/api/db/question-banks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, sessionId, questions }),
      });
      return await response.json();
    } catch (error) {
      console.error("Error saving question bank:", error);
      return { success: false, error: error.message };
    }
  },

  async getQuestionBank(userId, sessionId) {
    try {
      const response = await apiFetch(`/api/db/question-banks/${userId}/${sessionId}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting question bank:", error);
      return { success: false, error: error.message };
    }
  },

  async getAllQuestionBanks(userId) {
    try {
      const response = await apiFetch(`/api/db/question-banks/${userId}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting all question banks:", error);
      return { success: false, error: error.message };
    }
  },

  // Resume Data
  async saveResumeData(userId, data) {
    try {
      const response = await apiFetch("/api/db/resume-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...data }),
      });
      return await response.json();
    } catch (error) {
      console.error("Error saving resume data:", error);
      return { success: false, error: error.message };
    }
  },

  async getResumeData(userId) {
    try {
      const response = await apiFetch(`/api/db/resume-data/${userId}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting resume data:", error);
      return { success: false, error: error.message };
    }
  },

  // Attendance
  async saveAttendance(userId, date, data) {
    try {
      const response = await apiFetch("/api/db/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, date, ...data }),
      });
      return await response.json();
    } catch (error) {
      console.error("Error saving attendance:", error);
      return { success: false, error: error.message };
    }
  },

  async getAttendance(userId, date) {
    try {
      const response = await apiFetch(`/api/db/attendance/${userId}/${date}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting attendance:", error);
      return { success: false, error: error.message };
    }
  },

  async getAllAttendance(userId) {
    try {
      const response = await apiFetch(`/api/db/attendance/${userId}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting all attendance:", error);
      return { success: false, error: error.message };
    }
  },

  // Practice Progress
  async savePracticeProgress(userId, moduleId, data) {
    try {
      const response = await apiFetch("/api/db/practice-progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, moduleId, ...data }),
      });
      return await response.json();
    } catch (error) {
      console.error("Error saving practice progress:", error);
      return { success: false, error: error.message };
    }
  },

  async getPracticeProgress(userId, moduleId) {
    try {
      const response = await apiFetch(`/api/db/practice-progress/${userId}/${moduleId}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting practice progress:", error);
      return { success: false, error: error.message };
    }
  },

  async getAllPracticeProgress(userId) {
    try {
      const response = await apiFetch(`/api/db/practice-progress/${userId}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting all practice progress:", error);
      return { success: false, error: error.message };
    }
  },

  // Interview Settings
  async saveInterviewSettings(userId, data) {
    try {
      const response = await apiFetch("/api/db/interview-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...data }),
      });
      return await response.json();
    } catch (error) {
      console.error("Error saving interview settings:", error);
      return { success: false, error: error.message };
    }
  },

  async getInterviewSettings(userId) {
    try {
      const response = await apiFetch(`/api/db/interview-settings/${userId}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting interview settings:", error);
      return { success: false, error: error.message };
    }
  },

  // Resume Builder — multiple saved resumes per user
  async getAllResumes(userId) {
    try {
      const response = await apiFetch(`/api/db/resumes/${userId}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting resumes:", error);
      return { success: false, error: error.message };
    }
  },

  async getResume(userId, resumeId) {
    try {
      const response = await apiFetch(`/api/db/resumes/${userId}/${resumeId}`);
      return await response.json();
    } catch (error) {
      console.error("Error getting resume:", error);
      return { success: false, error: error.message };
    }
  },

  async saveResume(userId, resumeId, data) {
    try {
      const response = await apiFetch("/api/db/resumes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, resumeId, ...data }),
      });
      return await response.json();
    } catch (error) {
      console.error("Error saving resume:", error);
      return { success: false, error: error.message };
    }
  },

  async deleteResume(userId, resumeId) {
    try {
      const response = await apiFetch(`/api/db/resumes/${userId}/${resumeId}`, {
        method: "DELETE",
      });
      return await response.json();
    } catch (error) {
      console.error("Error deleting resume:", error);
      return { success: false, error: error.message };
    }
  },
};

export default dbApi;
