import type { ExamPoints } from "./exam-scoring.js";
import type { QuestionKind, QuestionAnswer } from "./question-types";
import type { SessionPolicy } from "./session-policy";
export type LearningQuestion = {
  kind?: QuestionKind;
  id: string;
  chapterId: string;
  chapterTitle: string;
  text: string;
  choices: string[];
  lesson: string;
};
export type MatrixRow = {
  key: string;
  chapterId: string;
  chapterTitle: string;
  lesson: string;
  available: number;
};
export type LearningChapter = {
  practiceAllowed?: boolean;
  hunt?: {
    papers?: {
      slot: number;
      title: string;
      uploadedAt: number;
      questionCount: number;
      /** Questions per part (18/12/2026). */
      parts?: Record<import("./question-types").QuestionKind, number>;
    }[];
    /** Anti-cheating options for this chapter's hunt (18/12/2026). */
    integrity?: import("./exam-integrity").ExamIntegrity;
    nextSlot?: number;
    hasQuestions: boolean;
    uploadedAt: number;
    title: string;
    startsAt: number;
    closesAt: number | null;
    durationMinutes: number;
    preparationMinutes: number;
    tabLimit: number;
    open: boolean;
  } | null;
  levelMinutes?: number;
  id: string;
  title: string;
  semester: string;
  accuracyBasis: "all" | "latest";
  examAllowed: boolean;
  seconds: number;
  level: number;
  accuracy: number;
  answered: number;
  openCorrections: number;
  tickets: { granted: number; used: number; remaining: number };
  eligible: boolean;
  missing: string[];
};
export type ExamDefinition = {
  participants?: { joined: number; submitted: number };
  myRun?: { id: string; status: string } | null;
  delivery?: "online" | "scheduled";
  durationMinutes?: number;
  preparationMinutes?: number;
  startedAt?: number | null;
  scheduledStartAt?: number | null;
  progressChapterId?: string | null;
  progressChapterTitle?: string | null;
  /** Teacher-set points per question kind; null = equal scoring. */
  points?: ExamPoints | null;
  id: string;
  title: string;
  startsAt: number;
  closesAt: number;
  tabLimit: number;
  enabled: boolean;
  questionCount: number;
  blockedChapters: { id: string; title: string }[];
};
export type ExamRun = {
  /** 18/12/2026: watermark, one-question-at-a-time and full screen. */
  integrity?: import("./exam-integrity").RunIntegrityView;
  policy?: SessionPolicy;
  practiceAfterSubmission?: boolean;
  delivery?: "online" | "scheduled";
  id: string;
  title: string;
  kind: "hunt" | "official";
  status: "active" | "submitted";
  startedAt: number;
  deadlineAt: number;
  serverNow: number;
  warnings: number;
  tabLimit: number;
  questions: LearningQuestion[];
  answers: Record<string, QuestionAnswer>;
  score: number | null;
  points?: ExamPoints | null;
  pointsEarned?: number | null;
  pointsMax?: number | null;
  reason: string | null;
  results?: {
    questionId: string;
    correct: boolean;
    correctIndex: number;
    correctAnswer?: string;
    explanation: string;
    earned?: number;
    max?: number;
  }[];
  revision: number;
};
export type LearningReward = {
  sourceType?: "hunt" | "online" | "tree";
  examId?: string;
  rank?: number;
  score?: number;
  elapsedMs?: number;
  /** Chapters this reward belongs to; absent on older servers. */
  chapterIds?: string[];
  id: string;
  studentName: string;
  label: string;
  points: number;
  status: "pending" | "approved" | "rejected";
  createdAt: number;
};
export type LearningOverview = {
  rewardRules?: boolean;
  huntMinimumScore?: number;
  huntTeacherControlled?: boolean;
  huntPaperSlots?: boolean;
  examDeletion?: boolean;
  /** The teacher can reopen a hunt handed in because of "rời tab". */
  huntRetakes?: boolean;
  examScheduling?: boolean;
  examEditing?: boolean;
  examProgressCredit?: boolean;
  reviewPapers?: boolean;
  classManagement?: boolean;
  sessionPolicy?: SessionPolicy;
  serverNow?: number;
  onlineExamGroups?: boolean;
  onlineExams?: boolean;
  levelMinutes?: number;
  canConfigureLevels?: boolean;
  examCreation?: boolean;
  chapters: LearningChapter[];
  matrix: MatrixRow[];
  blueprints: {
    id: string;
    title: string;
    chapterIds: string[];
    questionCount: number;
    weights: Record<string, number>;
    source?: "upload" | "bank";
    creditChapterId?: string | null;
    createdAt?: number;
  }[];
  exams: ExamDefinition[];
  runs: {
    id: string;
    examId?: string | null;
    delivery?: "online" | "scheduled";
    title: string;
    kind: string;
    studentName: string;
    status: string;
    score: number | null;
    deadlineAt: number;
    warnings: number;
    /** Start to submission, capped at the deadline; absent on older servers. */
    elapsedMs?: number | null;
    /** Handed in by the app because of "rời tab"; teachers only. */
    canRetake?: boolean;
  }[];
  reviews: {
    id: string;
    title: string;
    currentIndex: number;
    questionCount: number;
  }[];
  rewards: LearningReward[];
};

export type ExamNotice = {
  id: string;
  classroomId: string;
  classroomName: string;
  subject: string;
  teacherName: string;
  title: string;
  startsAt: number;
  closesAt: number;
  durationMinutes: number;
  preparationMinutes: number;
  questionCount: number;
  runId: string | null;
};
