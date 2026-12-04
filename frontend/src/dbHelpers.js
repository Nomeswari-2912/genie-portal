import dbApi from "./dbApi.js";

const USER_ID = "default-user"; // TODO: Replace with actual user ID from auth

// Generic helper to get data from DynamoDB with localStorage fallback
export async function getData(key, apiMethod, localStorageKey) {
  try {
    const result = await apiMethod(USER_ID);
    if (result.success && result.item) {
      return result.item;
    }
    // Fallback to localStorage
    const saved = localStorage.getItem(localStorageKey);
    return saved ? JSON.parse(saved) : null;
  } catch (error) {
    console.error(`Error getting ${key}:`, error);
    // Fallback to localStorage
    const saved = localStorage.getItem(localStorageKey);
    return saved ? JSON.parse(saved) : null;
  }
}

// Generic helper to save data to DynamoDB with localStorage backup
export async function saveData(key, apiMethod, localStorageKey, data) {
  try {
    // Save to DynamoDB
    const result = await apiMethod(USER_ID, data);
    if (!result.success) {
      console.error(`Failed to save ${key} to DynamoDB:`, result.error);
    }
    // Always save to localStorage as backup
    localStorage.setItem(localStorageKey, JSON.stringify(data));
    return result;
  } catch (error) {
    console.error(`Error saving ${key}:`, error);
    // Fallback to localStorage only
    localStorage.setItem(localStorageKey, JSON.stringify(data));
    return { success: false, error: error.message };
  }
}

// Specific helpers for different data types
export async function getResumeData() {
  return await getData("resume", dbApi.getResumeData, "genie-resume-details");
}

export async function saveResumeData(data) {
  return await saveData("resume", dbApi.saveResumeData, "genie-resume-details", data);
}

export async function getInterviewSettings() {
  return await getData("settings", dbApi.getInterviewSettings, "genie-interview-settings");
}

export async function saveInterviewSettings(data) {
  return await saveData("settings", dbApi.saveInterviewSettings, "genie-interview-settings", data);
}

export async function getQuestionBank(sessionId) {
  return await getData("question-bank", (userId) => dbApi.getQuestionBank(userId, sessionId), `genie-interview-questions-${sessionId}`);
}

export async function saveQuestionBank(sessionId, questions) {
  return await saveData("question-bank", (userId, data) => dbApi.saveQuestionBank(userId, sessionId, data), `genie-interview-questions-${sessionId}`, questions);
}

export async function getPracticeProgress(moduleId) {
  return await getData("practice-progress", (userId) => dbApi.getPracticeProgress(userId, moduleId), `genie-practice-${moduleId}`);
}

export async function savePracticeProgress(moduleId, data) {
  return await saveData("practice-progress", (userId, data) => dbApi.savePracticeProgress(userId, moduleId, data), `genie-practice-${moduleId}`, data);
}

export async function getAllPracticeProgress() {
  let databaseItems = [];
  try {
    const result = await dbApi.getAllPracticeProgress(USER_ID);
    if (result.success && Array.isArray(result.items)) databaseItems = result.items;
  } catch (error) {
    console.error("Error getting all practice progress:", error);
  }

  const localItems = [];
  const prefix = "genie-practice-";
  for (const key of Object.keys(localStorage).filter((item) => item.startsWith(prefix))) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved && typeof saved === "object") {
        localItems.push({
          userId: USER_ID,
          moduleId: key.slice(prefix.length),
          ...saved,
        });
      }
    } catch (error) {
      console.error(`Error reading local practice progress (${key}):`, error);
    }
  }

  const byModule = new Map();
  for (const item of [...localItems, ...databaseItems]) {
    if (item?.moduleId) byModule.set(item.moduleId, { ...byModule.get(item.moduleId), ...item });
  }
  return [...byModule.values()];
}

export async function getAttendance(date) {
  return await getData("attendance", (userId) => dbApi.getAttendance(userId, date), `genie-attendance-${date}`);
}

export async function saveAttendance(date, data) {
  return await saveData("attendance", (userId, data) => dbApi.saveAttendance(userId, date, data), `genie-attendance-${date}`, data);
}

export async function getAllAttendance() {
  try {
    const result = await dbApi.getAllAttendance(USER_ID);
    if (result.success && result.items) {
      return result.items;
    }
    // Fallback to localStorage
    const keys = Object.keys(localStorage).filter(key => key.startsWith("genie-attendance-"));
    return keys.map(key => JSON.parse(localStorage.getItem(key)));
  } catch (error) {
    console.error("Error getting all attendance:", error);
    // Fallback to localStorage
    const keys = Object.keys(localStorage).filter(key => key.startsWith("genie-attendance-"));
    return keys.map(key => JSON.parse(localStorage.getItem(key)));
  }
}
