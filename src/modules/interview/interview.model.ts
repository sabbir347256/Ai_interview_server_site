import mongoose, { Schema } from "mongoose";
import {
  IAnswerMetrics,
  IInterview,
  IInterviewAnswer,
  InterviewDifficulty,
  InterviewLanguage,
  InterviewStatus,
} from "./interview.interfaces";

const metricsSchema = new Schema<IAnswerMetrics>(
  {
    durationSeconds: { type: Number, default: 0, min: 0 },
    wordsPerMinute: { type: Number, default: 0, min: 0 },
    fillerCount: { type: Number, default: 0, min: 0 },
    pauseCount: { type: Number, default: 0, min: 0 },
    eyeContactPercent: { type: Number, default: 0, min: 0, max: 100 },
    expressionScore: { type: Number, default: 0, min: 0, max: 100 },
    cameraEnabled: { type: Boolean, default: false },
  },
  { _id: false },
);

const answerSchema = new Schema<IInterviewAnswer>(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
    metrics: { type: metricsSchema },
    contentScore: { type: Number, min: 0, max: 100 },
    fluencyScore: { type: Number, min: 0, max: 100 },
    expressionScore: { type: Number, min: 0, max: 100 },
    score: { type: Number, min: 0, max: 100 },
    feedback: { type: String },
    suggestedAnswer: { type: String },
  },
  { _id: false },
);

const interviewSchema = new Schema<IInterview>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    jobRole: { type: String, required: true, trim: true, maxlength: 100 },
    language: {
      type: String,
      enum: Object.values(InterviewLanguage),
      required: true,
    },
    difficulty: {
      type: String,
      enum: Object.values(InterviewDifficulty),
      required: true,
    },
    totalQuestions: { type: Number, required: true, min: 3, max: 10 },
    questions: { type: [String], required: true },
    answers: { type: [answerSchema], default: [] },
    currentQuestionIndex: { type: Number, default: 0 },
    status: {
      type: String,
      enum: Object.values(InterviewStatus),
      default: InterviewStatus.IN_PROGRESS,
      index: true,
    },
    contentScore: { type: Number, min: 0, max: 100 },
    fluencyScore: { type: Number, min: 0, max: 100 },
    expressionScore: { type: Number, min: 0, max: 100 },
    finalScore: { type: Number, min: 0, max: 100 },
    overallFeedback: String,
    strengths: { type: [String], default: [] },
    improvements: { type: [String], default: [] },
    startedAt: { type: Date, default: Date.now },
    completedAt: Date,
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

interviewSchema.index({ user: 1, createdAt: -1 });

const Interview: mongoose.Model<IInterview> =
  (mongoose.models.Interview as mongoose.Model<IInterview>) ||
  mongoose.model<IInterview>("Interview", interviewSchema);

export default Interview;
