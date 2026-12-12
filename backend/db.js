import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, GetCommand, QueryCommand, ScanCommand, DeleteCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";

// DynamoDB client configuration for local development
const client = new DynamoDBClient({
  region: "us-east-1",
  endpoint: "http://localhost:8000",
  credentials: {
    accessKeyId: "local",
    secretAccessKey: "local",
  },
});

const docClient = DynamoDBDocumentClient.from(client, {
  marshallOptions: {
    removeUndefinedValues: true,
  },
});

let activityPersistenceWarningShown = false;

// Table names
export const TABLES = {
  INTERVIEW_HISTORY: "genie-interview-history",
  QUESTION_BANKS: "genie-question-banks",
  INTERVIEW_QUESTIONS: "genie-interview-questions",
  RESUME_DATA: "genie-resume-data",
  ATTENDANCE: "genie-attendance",
  PRACTICE_PROGRESS: "genie-practice-progress",
  INTERVIEW_SETTINGS: "genie-interview-settings",
  RESUMES: "genie-resumes",
  ACTIVITY_LOG: "genie-activity-log",
};

// Generic CRUD operations
export async function putItem(tableName, item) {
  try {
    const command = new PutCommand({
      TableName: tableName,
      Item: item,
    });
    await docClient.send(command);
    if (tableName === TABLES.ACTIVITY_LOG) activityPersistenceWarningShown = false;
    return { success: true, item };
  } catch (error) {
    if (tableName === TABLES.ACTIVITY_LOG && error?.code === "ECONNREFUSED") {
      if (!activityPersistenceWarningShown) {
        console.warn("DynamoDB Local is unavailable at http://localhost:8000; activity events remain in browser localStorage. Start it with `npm run db:start` to enable database persistence.");
        activityPersistenceWarningShown = true;
      }
    } else {
      console.error(`Error putting item in ${tableName}:`, error);
    }
    return { success: false, error: error.message };
  }
}

export async function getItem(tableName, key) {
  try {
    const command = new GetCommand({
      TableName: tableName,
      Key: key,
    });
    const result = await docClient.send(command);
    return { success: true, item: result.Item || null };
  } catch (error) {
    console.error(`Error getting item from ${tableName}:`, error);
    return { success: false, error: error.message };
  }
}

export async function queryItems(tableName, keyConditionExpression, expressionAttributeValues, expressionAttributeNames = {}) {
  try {
    const command = new QueryCommand({
      TableName: tableName,
      KeyConditionExpression: keyConditionExpression,
      ExpressionAttributeValues: expressionAttributeValues,
      ExpressionAttributeNames: expressionAttributeNames,
    });
    const result = await docClient.send(command);
    return { success: true, items: result.Items || [] };
  } catch (error) {
    console.error(`Error querying ${tableName}:`, error);
    return { success: false, error: error.message };
  }
}

export async function scanItems(tableName, filterExpression = null, expressionAttributeValues = {}, expressionAttributeNames = {}) {
  try {
    const items = [];
    let lastEvaluatedKey;
    do {
      const command = new ScanCommand({
        TableName: tableName,
        FilterExpression: filterExpression,
        ExpressionAttributeValues: expressionAttributeValues,
        ExpressionAttributeNames: expressionAttributeNames,
        ExclusiveStartKey: lastEvaluatedKey,
      });
      const result = await docClient.send(command);
      items.push(...(result.Items || []));
      lastEvaluatedKey = result.LastEvaluatedKey;
    } while (lastEvaluatedKey);
    return { success: true, items };
  } catch (error) {
    console.error(`Error scanning ${tableName}:`, error);
    return { success: false, error: error.message };
  }
}

export async function deleteItem(tableName, key) {
  try {
    const command = new DeleteCommand({
      TableName: tableName,
      Key: key,
    });
    await docClient.send(command);
    return { success: true };
  } catch (error) {
    console.error(`Error deleting item from ${tableName}:`, error);
    return { success: false, error: error.message };
  }
}

export async function updateItem(tableName, key, updateExpression, expressionAttributeValues, expressionAttributeNames = {}) {
  try {
    const command = new UpdateCommand({
      TableName: tableName,
      Key: key,
      UpdateExpression: updateExpression,
      ExpressionAttributeValues: expressionAttributeValues,
      ExpressionAttributeNames: expressionAttributeNames,
      ReturnValues: "ALL_NEW",
    });
    const result = await docClient.send(command);
    return { success: true, item: result.Attributes };
  } catch (error) {
    console.error(`Error updating item in ${tableName}:`, error);
    return { success: false, error: error.message };
  }
}

// Interview History operations
export async function saveInterviewHistory(interviewId, data) {
  const item = {
    interviewId,
    ...data,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  return await putItem(TABLES.INTERVIEW_HISTORY, item);
}

export async function getInterviewHistory(interviewId) {
  return await getItem(TABLES.INTERVIEW_HISTORY, { interviewId });
}

// Activity log operations — one record per portal session/login ping.
export async function saveActivityEvent(userId, event = {}) {
  const at = new Date().toISOString();
  const durationSeconds = Number(event.durationSeconds);
  const item = {
    userId,
    at,
    kind: typeof event.kind === "string" && event.kind ? event.kind.slice(0, 40) : "session",
    sessionId: typeof event.sessionId === "string" ? event.sessionId.slice(0, 120) : undefined,
    page: typeof event.page === "string" ? event.page.slice(0, 120) : undefined,
    durationSeconds: Number.isFinite(durationSeconds) && durationSeconds > 0
      ? Math.min(Math.floor(durationSeconds), 86400)
      : undefined,
  };
  return await putItem(TABLES.ACTIVITY_LOG, item);
}

export async function getAllActivityEvents() {
  return await scanItems(TABLES.ACTIVITY_LOG);
}

export async function getAllInterviewHistory() {
  return await scanItems(TABLES.INTERVIEW_HISTORY);
}

export async function deleteInterviewHistory(interviewId) {
  return await deleteItem(TABLES.INTERVIEW_HISTORY, { interviewId });
}

// Question Bank operations
export async function saveQuestionBank(userId, sessionId, questions) {
  const item = {
    userId,
    sessionId,
    questions,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  return await putItem(TABLES.QUESTION_BANKS, item);
}

export async function getQuestionBank(userId, sessionId) {
  return await getItem(TABLES.QUESTION_BANKS, { userId, sessionId });
}

export async function getAllQuestionBanks(userId) {
  return await queryItems(
    TABLES.QUESTION_BANKS,
    "userId = :userId",
    { ":userId": userId }
  );
}

export async function saveInterviewQuestion(question) {
  return await putItem(TABLES.INTERVIEW_QUESTIONS, question);
}

export async function getInterviewQuestion(questionId) {
  return await getItem(TABLES.INTERVIEW_QUESTIONS, { questionId });
}

export async function getAllInterviewQuestions() {
  return await scanItems(TABLES.INTERVIEW_QUESTIONS);
}

export async function deleteInterviewQuestion(questionId) {
  return await deleteItem(TABLES.INTERVIEW_QUESTIONS, { questionId });
}

// Resume Data operations
export async function saveResumeData(userId, resumeData) {
  const item = {
    userId,
    ...resumeData,
    updatedAt: new Date().toISOString(),
  };
  return await putItem(TABLES.RESUME_DATA, item);
}

export async function getResumeData(userId) {
  return await getItem(TABLES.RESUME_DATA, { userId });
}

// Attendance operations
export async function saveAttendance(userId, date, attendanceData) {
  const item = {
    userId,
    date,
    ...attendanceData,
    updatedAt: new Date().toISOString(),
  };
  return await putItem(TABLES.ATTENDANCE, item);
}

export async function getAttendance(userId, date) {
  return await getItem(TABLES.ATTENDANCE, { userId, date });
}

export async function getAllAttendance(userId) {
  return await queryItems(
    TABLES.ATTENDANCE,
    "userId = :userId",
    { ":userId": userId }
  );
}

// Practice Progress operations
export async function savePracticeProgress(userId, moduleId, progressData) {
  const item = {
    userId,
    moduleId,
    ...progressData,
    updatedAt: new Date().toISOString(),
  };
  return await putItem(TABLES.PRACTICE_PROGRESS, item);
}

export async function getPracticeProgress(userId, moduleId) {
  return await getItem(TABLES.PRACTICE_PROGRESS, { userId, moduleId });
}

export async function getAllPracticeProgress(userId) {
  return await queryItems(
    TABLES.PRACTICE_PROGRESS,
    "userId = :userId",
    { ":userId": userId }
  );
}

// Interview Settings operations
export async function saveInterviewSettings(userId, settings) {
  const item = {
    userId,
    ...settings,
    updatedAt: new Date().toISOString(),
  };
  return await putItem(TABLES.INTERVIEW_SETTINGS, item);
}

export async function getInterviewSettings(userId) {
  return await getItem(TABLES.INTERVIEW_SETTINGS, { userId });
}

// Resume Builder operations — multiple resumes per user
export async function saveResume(userId, resumeId, resumeData) {
  const item = {
    userId,
    resumeId,
    ...resumeData,
    updatedAt: new Date().toISOString(),
  };
  return await putItem(TABLES.RESUMES, item);
}

export async function getResume(userId, resumeId) {
  return await getItem(TABLES.RESUMES, { userId, resumeId });
}

export async function getAllResumes(userId) {
  return await queryItems(
    TABLES.RESUMES,
    "userId = :userId",
    { ":userId": userId }
  );
}

export async function deleteResume(userId, resumeId) {
  return await deleteItem(TABLES.RESUMES, { userId, resumeId });
}

// Initialize tables (for development)
export async function createTables() {
  const { CreateTableCommand } = await import("@aws-sdk/client-dynamodb");

  const tables = [
    {
      TableName: TABLES.INTERVIEW_HISTORY,
      KeySchema: [{ AttributeName: "interviewId", KeyType: "HASH" }],
      AttributeDefinitions: [{ AttributeName: "interviewId", AttributeType: "S" }],
      BillingMode: "PAY_PER_REQUEST",
    },
    {
      TableName: TABLES.QUESTION_BANKS,
      KeySchema: [
        { AttributeName: "userId", KeyType: "HASH" },
        { AttributeName: "sessionId", KeyType: "RANGE" },
      ],
      AttributeDefinitions: [
        { AttributeName: "userId", AttributeType: "S" },
        { AttributeName: "sessionId", AttributeType: "S" },
      ],
      BillingMode: "PAY_PER_REQUEST",
    },
    {
      TableName: TABLES.INTERVIEW_QUESTIONS,
      KeySchema: [{ AttributeName: "questionId", KeyType: "HASH" }],
      AttributeDefinitions: [{ AttributeName: "questionId", AttributeType: "S" }],
      BillingMode: "PAY_PER_REQUEST",
    },
    {
      TableName: TABLES.RESUME_DATA,
      KeySchema: [{ AttributeName: "userId", KeyType: "HASH" }],
      AttributeDefinitions: [{ AttributeName: "userId", AttributeType: "S" }],
      BillingMode: "PAY_PER_REQUEST",
    },
    {
      TableName: TABLES.ATTENDANCE,
      KeySchema: [
        { AttributeName: "userId", KeyType: "HASH" },
        { AttributeName: "date", KeyType: "RANGE" },
      ],
      AttributeDefinitions: [
        { AttributeName: "userId", AttributeType: "S" },
        { AttributeName: "date", AttributeType: "S" },
      ],
      BillingMode: "PAY_PER_REQUEST",
    },
    {
      TableName: TABLES.PRACTICE_PROGRESS,
      KeySchema: [
        { AttributeName: "userId", KeyType: "HASH" },
        { AttributeName: "moduleId", KeyType: "RANGE" },
      ],
      AttributeDefinitions: [
        { AttributeName: "userId", AttributeType: "S" },
        { AttributeName: "moduleId", AttributeType: "S" },
      ],
      BillingMode: "PAY_PER_REQUEST",
    },
    {
      TableName: TABLES.INTERVIEW_SETTINGS,
      KeySchema: [{ AttributeName: "userId", KeyType: "HASH" }],
      AttributeDefinitions: [{ AttributeName: "userId", AttributeType: "S" }],
      BillingMode: "PAY_PER_REQUEST",
    },
    {
      TableName: TABLES.RESUMES,
      KeySchema: [
        { AttributeName: "userId", KeyType: "HASH" },
        { AttributeName: "resumeId", KeyType: "RANGE" },
      ],
      AttributeDefinitions: [
        { AttributeName: "userId", AttributeType: "S" },
        { AttributeName: "resumeId", AttributeType: "S" },
      ],
      BillingMode: "PAY_PER_REQUEST",
    },
    {
      TableName: TABLES.ACTIVITY_LOG,
      KeySchema: [
        { AttributeName: "userId", KeyType: "HASH" },
        { AttributeName: "at", KeyType: "RANGE" },
      ],
      AttributeDefinitions: [
        { AttributeName: "userId", AttributeType: "S" },
        { AttributeName: "at", AttributeType: "S" },
      ],
      BillingMode: "PAY_PER_REQUEST",
    },
  ];

  for (const table of tables) {
    try {
      const command = new CreateTableCommand(table);
      await client.send(command);
      console.log(`Created table: ${table.TableName}`);
    } catch (error) {
      if (error.name === "ResourceInUseException") {
        console.log(`Table ${table.TableName} already exists`);
      } else {
        console.error(`Error creating table ${table.TableName}:`, error);
      }
    }
  }
}

export default {
  TABLES,
  putItem,
  getItem,
  queryItems,
  scanItems,
  deleteItem,
  updateItem,
  saveInterviewHistory,
  getInterviewHistory,
  getAllInterviewHistory,
  deleteInterviewHistory,
  saveActivityEvent,
  getAllActivityEvents,
  saveQuestionBank,
  getQuestionBank,
  getAllQuestionBanks,
  saveInterviewQuestion,
  getInterviewQuestion,
  getAllInterviewQuestions,
  deleteInterviewQuestion,
  saveResumeData,
  getResumeData,
  saveAttendance,
  getAttendance,
  getAllAttendance,
  savePracticeProgress,
  getPracticeProgress,
  getAllPracticeProgress,
  saveInterviewSettings,
  getInterviewSettings,
  saveResume,
  getResume,
  getAllResumes,
  deleteResume,
  createTables,
};
