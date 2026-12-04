import test from "node:test";
import assert from "node:assert/strict";
import { buildUsageStats } from "./usageModel.js";

const iso = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString();

test("login stats count unique students and separate first-time from returning logins", () => {
  const items = {
    activityLog: [
      { userId: "alice", at: iso(-10 * 86400000), sessionId: "old" },
      { userId: "alice", at: iso(-2 * 86400000), sessionId: "recent" },
      { userId: "bob", at: iso(-1 * 86400000), sessionId: "new" },
      { userId: "bob", at: iso(-1 * 86400000), sessionId: "new", kind: "engagement", durationSeconds: 30 },
    ],
  };
  const stats = buildUsageStats(items, { from: Date.now() - 7 * 86400000, to: Date.now() });

  assert.equal(stats.logins.sessions, 2);
  assert.equal(stats.logins.uniqueStudents, 2);
  assert.equal(stats.logins.newStudents, 1);
  assert.equal(stats.logins.returningStudents, 1);
  const allTime = buildUsageStats(items);
  assert.equal(allTime.logins.newStudents, 2);
  assert.equal(allTime.logins.returningStudents, 1);
});

test("login trend buckets honor a historical custom range", () => {
  const items = {
    activityLog: [
      { userId: "alice", at: "2020-01-02T12:00:00.000Z", sessionId: "historical" },
    ],
  };
  const stats = buildUsageStats(items, {
    from: Date.parse("2020-01-01T00:00:00.000Z"),
    to: Date.parse("2020-01-05T23:59:59.999Z"),
  });

  assert.equal(stats.logins.daily.find((day) => day.key === "2020-01-02")?.students, 1);
});

test("course activity uses distinct student-area pairs and reports their share", () => {
  const items = {
    progress: [
      { userId: "alice", moduleId: "math", updatedAt: iso(-1000) },
      { userId: "bob", moduleId: "math", updatedAt: iso(-1000) },
      { userId: "bob", moduleId: "science", updatedAt: iso(-1000) },
    ],
  };
  const stats = buildUsageStats(items);

  assert.equal(stats.enrollments.totalEnrollments, 3);
  assert.equal(stats.enrollments.topCourse.name, "math");
  assert.equal(stats.enrollments.lowestCourse.name, "science");
  assert.equal(stats.enrollments.courses[0].enrollmentPct, 66.7);
});

test("engagement totals include only recorded visible section durations", () => {
  const items = {
    activityLog: [
      { userId: "alice", kind: "engagement", at: iso(-1000), page: "#/resume", durationSeconds: 120 },
      { userId: "bob", kind: "engagement", at: iso(-1000), page: "#/resume", durationSeconds: 60 },
      { userId: "alice", kind: "session", at: iso(-1000), page: "#/resume" },
    ],
  };
  const stats = buildUsageStats(items);

  assert.equal(stats.engagement.totalSeconds, 180);
  assert.equal(stats.engagement.averageSecondsPerStudent, 90);
  assert.equal(stats.engagement.mostUsedSection.name, "Resume Builder");
});

test("empty reports do not invent a default student", () => {
  const stats = buildUsageStats({});

  assert.equal(stats.users.total, 0);
  assert.equal(stats.studentComparison.total, 0);
});

test("global course and plan filters scope summary analytics to matching students", () => {
  const items = {
    progress: [
      { userId: "alice", plan: "free", moduleId: "math", updatedAt: iso(-1000) },
      { userId: "bob", plan: "paid", moduleId: "math", updatedAt: iso(-1000) },
      { userId: "bob", plan: "paid", moduleId: "science", updatedAt: iso(-1000) },
    ],
  };
  const stats = buildUsageStats(items, null, { course: "math", plan: "paid" });

  assert.equal(stats.users.total, 1);
  assert.equal(stats.users.paid, 1);
  assert.equal(stats.enrollments.totalEnrollments, 1);
  assert.equal(stats.enrollments.courses[0].name, "math");
});

test("question-practice scores aggregate by skill and honor the selected date range", () => {
  const recent = iso(-1000);
  const old = "2020-01-02T12:00:00.000Z";
  const items = {
    progress: [
      { userId: "alice", kind: "interview-question-practice", skillTags: ["Python", "communication"], score: 80, updatedAt: recent },
      { userId: "bob", kind: "interview-question-practice", skillTags: ["Python"], score: 60, updatedAt: recent },
      { userId: "alice", kind: "interview-question-practice", skillTags: ["Python"], score: 100, updatedAt: old },
    ],
  };
  const stats = buildUsageStats(items, { from: Date.now() - 86400000, to: Date.now() });

  assert.deepEqual(stats.skillScores.map(({ skill, attempts, averageScore }) => ({ skill, attempts, averageScore })), [
    { skill: "communication", attempts: 1, averageScore: 80 },
    { skill: "Python", attempts: 2, averageScore: 70 },
  ]);
});
