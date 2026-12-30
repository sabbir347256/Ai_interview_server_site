import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import Interview from "../interview/interview.model";
import { InterviewStatus } from "../interview/interview.interfaces";

const getUserId = (req: Request) => {
  const user = req.user as
    | {
        _id?: mongoose.Types.ObjectId | string;
        mongoUserId?: string;
      }
    | undefined;

  return user?._id?.toString() || user?.mongoUserId;
};

const getTalentPool = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = getUserId(req);

    if (!userId || !mongoose.isValidObjectId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const search = String(req.query.search || "")
      .trim()
      .toLowerCase();
    const roleFilter = String(req.query.role || "")
      .trim()
      .toLowerCase();

    const completedInterviews = await Interview.find({
      status: InterviewStatus.COMPLETED,
    })
      .populate("user", "name avatar")
      .sort({ finalScore: -1, completedAt: -1, createdAt: -1 })
      .lean();

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const interviewsToday = completedInterviews.filter(
      (item) =>
        new Date(item.completedAt || item.createdAt || Date.now()) >=
        todayStart,
    ).length;

    const uniqueParticipants = new Set(
      completedInterviews.map((item) => {
        if (
          typeof item.user === "object" &&
          item.user !== null &&
          "_id" in item.user
        ) {
          return String((item.user as { _id: unknown })._id);
        }
        return String(item.user);
      }),
    );

    const avgScore =
      completedInterviews.length > 0
        ? Math.round(
            completedInterviews.reduce(
              (acc, item) => acc + (Number(item.finalScore) || 0),
              0,
            ) / completedInterviews.length,
          )
        : 0;

    const topScore =
      completedInterviews.length > 0
        ? Math.max(
            ...completedInterviews.map((item) => Number(item.finalScore) || 0),
          )
        : 0;

    const userAttemptCounts = new Map<string, number>();
    for (const item of completedInterviews) {
      const uid =
        typeof item.user === "object" &&
        item.user !== null &&
        "_id" in item.user
          ? String((item.user as { _id: unknown })._id)
          : String(item.user);
      userAttemptCounts.set(uid, (userAttemptCounts.get(uid) || 0) + 1);
    }

    const rankedCandidates = completedInterviews
      .map((item, idx) => {
        const userDoc =
          typeof item.user === "object" && item.user !== null
            ? (item.user as { _id?: unknown; name?: string; avatar?: string })
            : null;

        const uid = userDoc?._id ? String(userDoc._id) : String(item.user);
        const score = Number(item.finalScore ?? 0);
        const isCurrentUser = uid === String(userId);

        let statusLabel = "Solid Effort";
        let statusColor = "bg-emerald-50 text-emerald-700";

        if (score >= 85) {
          statusLabel = "Top Performer";
          statusColor = "bg-[#E0E7FF] text-[#4F46E5]";
        } else if (score >= 70) {
          statusLabel = "Strong Contender";
          statusColor = "bg-sky-50 text-sky-700";
        } else if (score < 50) {
          statusLabel = "Needs Practice";
          statusColor = "bg-amber-50 text-amber-700";
        }

        const tags = [
          String(item.language || "").toUpperCase(),
          String(item.difficulty || "").toLowerCase(),
          `${userAttemptCounts.get(uid) || 1} runs`,
        ].filter(Boolean);

        return {
          id: String(item._id),
          rank: idx + 1,
          isCurrentUser,
          name: userDoc?.name || "Candidate",
          avatar: userDoc?.avatar || "",
          role: item.jobRole,
          status: statusLabel,
          statusColor,
          score,
          contentScore: Number(item.contentScore ?? score),
          fluencyScore: Number(item.fluencyScore ?? 0),
          expressionScore: Number(item.expressionScore ?? 0),
          attemptsCount: userAttemptCounts.get(uid) || 1,
          totalQuestions: item.totalQuestions || 0,
          tags,
          completedAt: item.completedAt || item.createdAt,
        };
      })
      .filter((c) => {
        const matchesSearch =
          !search ||
          c.name.toLowerCase().includes(search) ||
          c.role.toLowerCase().includes(search) ||
          c.tags.some((t) => t.toLowerCase().includes(search));
        const matchesRole =
          !roleFilter || c.role.toLowerCase().includes(roleFilter);
        return matchesSearch && matchesRole;
      });

    const avgExpression =
      completedInterviews.length > 0
        ? Math.round(
            completedInterviews.reduce(
              (acc, item) => acc + (Number(item.expressionScore) || 0),
              0,
            ) / completedInterviews.length,
          )
        : 0;

    const avgFluency =
      completedInterviews.length > 0
        ? Math.round(
            completedInterviews.reduce(
              (acc, item) => acc + (Number(item.fluencyScore) || 0),
              0,
            ) / completedInterviews.length,
          )
        : 0;

    const retentionBars = completedInterviews
      .slice(0, 6)
      .reverse()
      .map((item) => ({
        score: Number(item.finalScore) || 0,
        active: (Number(item.finalScore) || 0) >= 80,
      }));

    return res.status(200).json({
      success: true,
      message: "Talent leaderboard fetched successfully",
      data: {
        stats: {
          totalParticipants: uniqueParticipants.size,
          completedInterviews: completedInterviews.length,
          interviewsToday,
          avgScore,
          topScore,
        },
        candidates: rankedCandidates,
        retention: {
          culturalFitScore: avgExpression,
          onboardingPotential: avgFluency,
          bars: retentionBars,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const talentController = {
  getTalentPool,
};
