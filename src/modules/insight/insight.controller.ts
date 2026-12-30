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

const calculateStreakDays = (dates: Date[]) => {
  if (!dates.length) return 0;

  const uniqueDays = Array.from(
    new Set(
      dates.map((d) => {
        const dt = new Date(d);
        return new Date(
          dt.getFullYear(),
          dt.getMonth(),
          dt.getDate(),
        ).getTime();
      }),
    ),
  ).sort((a, b) => b - a);

  const today = new Date();
  const todayMs = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();
  const oneDayMs = 24 * 60 * 60 * 1000;

  if (uniqueDays[0] < todayMs - oneDayMs) {
    return 0;
  }

  let streak = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    if (uniqueDays[i - 1] - uniqueDays[i] === oneDayMs) {
      streak += 1;
    } else {
      break;
    }
  }

  return streak;
};

const getPerformerInsights = async (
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

    const userObjectId = new mongoose.Types.ObjectId(userId);
    const range = String(req.query.range || "quarterly").toLowerCase();

    const now = new Date();
    let fromDate: Date | null = null;
    if (range === "weekly") {
      fromDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === "monthly") {
      fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (range === "quarterly") {
      fromDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    }

    const filter: Record<string, unknown> = {
      user: userObjectId,
      status: InterviewStatus.COMPLETED,
    };

    if (fromDate) {
      filter.createdAt = { $gte: fromDate };
    }

    const [completedInterviews, allDatesDocs] = await Promise.all([
      Interview.find(filter).sort({ createdAt: 1 }).lean(),
      Interview.find({
        user: userObjectId,
        status: InterviewStatus.COMPLETED,
      })
        .select("completedAt createdAt")
        .lean(),
    ]);

    const totalCompleted = completedInterviews.length;

    const avgOf = (getter: (item: any) => number) => {
      if (!totalCompleted) return 0;
      const sum = completedInterviews.reduce(
        (acc, item) => acc + (Number(getter(item)) || 0),
        0,
      );
      return Math.round(sum / totalCompleted);
    };

    const avgContent = avgOf(
      (item) => item.contentScore ?? item.finalScore ?? 0,
    );
    const avgFluency = avgOf(
      (item) => item.fluencyScore ?? item.finalScore ?? 0,
    );
    const avgExpression = avgOf((item) => item.expressionScore ?? 0);
    const avgFinal = avgOf((item) => item.finalScore ?? 0);

    const skills = [
      {
        name: "Technical & Content",
        percentage: avgContent,
        color: "bg-[#6366F1]",
      },
      {
        name: "Speech Fluency",
        percentage: avgFluency,
        color: "bg-[#6366F1]",
      },
      {
        name: "Camera & Expression",
        percentage: avgExpression,
        color: "bg-[#6366F1]",
      },
      {
        name: "Overall Readiness",
        percentage: avgFinal,
        color: "bg-[#4B5563]",
      },
    ];

    const iconOrder = ["Layers", "MessageSquare", "Target"];
    const uniqueImprovements: string[] = [];

    for (let i = completedInterviews.length - 1; i >= 0; i--) {
      const list = completedInterviews[i].improvements || [];
      for (const text of list) {
        if (typeof text === "string") {
          const clean = text.trim();
          if (clean && !uniqueImprovements.includes(clean)) {
            uniqueImprovements.push(clean);
          }
        }
        if (uniqueImprovements.length >= 3) break;
      }
      if (uniqueImprovements.length >= 3) break;
    }

    const improvements = uniqueImprovements.map((description, idx) => ({
      title: `Focus Area ${idx + 1}`,
      description,
      iconType: iconOrder[idx % iconOrder.length],
      tags: [
        {
          label: idx === 0 ? "PRIORITY HIGH" : "PRIORITY MID",
          bg: idx === 0 ? "bg-[#FEE2E2]" : "bg-[#FEF3C7]",
          text: idx === 0 ? "text-[#EF4444]" : "text-[#D97706]",
        },
        {
          label: "AI FEEDBACK",
          bg: "bg-[#EEF2FF]",
          text: "text-[#6366F1]",
        },
      ],
    }));

    const lastInterview = completedInterviews[totalCompleted - 1];
    const previousInterview =
      totalCompleted > 1 ? completedInterviews[totalCompleted - 2] : null;

    const lastScoreOutOf10 = lastInterview?.finalScore
      ? (lastInterview.finalScore / 10).toFixed(1)
      : "0.0";

    const scoreDelta =
      lastInterview && previousInterview
        ? Math.round(
            (lastInterview.finalScore || 0) -
              (previousInterview.finalScore || 0),
          )
        : 0;

    const streakDays = calculateStreakDays(
      allDatesDocs.map((doc) => doc.completedAt || doc.createdAt || new Date()),
    );

    const readinessChart = completedInterviews.map((item) => ({
      date: new Date(
        item.completedAt || item.createdAt || Date.now(),
      ).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      score: item.finalScore || 0,
    }));

    const recommendedFocus =
      lastInterview && uniqueImprovements[0]
        ? `${lastInterview.jobRole}: ${uniqueImprovements[0]}`
        : "";

    return res.status(200).json({
      success: true,
      message: "Performer insights fetched successfully",
      data: {
        totalCompleted,
        skills,
        improvements,
        lastScore: lastScoreOutOf10,
        scoreDelta,
        streakDays,
        latestObservation: lastInterview?.overallFeedback || "",
        recommendedFocus,
        lastInterviewAt:
          lastInterview?.completedAt || lastInterview?.createdAt || null,
        readinessChart,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const insightController = {
  getPerformerInsights,
};
