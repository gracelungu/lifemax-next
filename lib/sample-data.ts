import type { ActionDraft, AppState, GoalDraft } from "@/lib/types";
import { uid } from "@/lib/utils";

const today = new Date();
const addDays = (value: number) => {
  const next = new Date(today);
  next.setDate(next.getDate() + value);
  return next.toISOString();
};

const healthGoalId = uid();
const businessGoalId = uid();
const relationshipsGoalId = uid();

export const defaultGoalDraft = (): GoalDraft => ({
  title: "",
  details: "",
  category: "",
  tags: "",
  startDate: today.toISOString().slice(0, 10),
  targetDate: addDays(90).slice(0, 10),
  usesReviewCadence: true,
  reviewCadence: "Weekly",
  status: "Active",
  successDefinition: "",
  progressMode: "Percentage Progress",
  completionPercent: 0.2,
  metricCurrent: 10,
  metricTarget: 100,
  completedMilestones: 1,
  totalMilestones: 4,
  momentum: 0.5,
  confidence: 0.5
});

export const defaultActionDraft = (goalId = ""): ActionDraft => ({
  title: "",
  category: "",
  tags: "",
  linkedGoalID: goalId,
  type: "One-Time",
  effort: "Small",
  energyFit: "Low",
  hasDeadline: false,
  deadline: today.toISOString().slice(0, 10),
  schedule: "",
  status: "To Do",
  notes: "",
  evidence: "",
  enjoyment: false,
  impactScore: 3,
  unlocksCount: 0
});

export const seedState = (): AppState => ({
  selectedTab: "dashboard",
  goals: [
    {
      id: healthGoalId,
      title: "Build a steady training rhythm",
      details: "Land four strength sessions a week without letting recovery collapse.",
      category: "Health",
      tags: ["fitness", "training", "consistency"],
      startDate: addDays(-28),
      targetDate: addDays(84),
      reviewCadence: "Weekly",
      status: "Active",
      successDefinition: "Twelve consecutive weeks with 4 sessions and 8k daily steps.",
      progressMode: "Percentage Progress",
      completionPercent: 0.42,
      metricCurrent: 0,
      metricTarget: 0,
      completedMilestones: 0,
      totalMilestones: 0,
      momentum: 0.64,
      confidence: 0.7,
      lastActionDate: addDays(-1)
    },
    {
      id: businessGoalId,
      title: "Ship the LifeMaxing web product",
      details: "Port the mobile flow into a desktop-ready system and launch the first usable build.",
      category: "Business",
      tags: ["product", "launch", "build"],
      startDate: addDays(-19),
      targetDate: addDays(35),
      reviewCadence: "Weekly",
      status: "Active",
      successDefinition: "Production app live with onboarding, dashboard, and actions flow.",
      progressMode: "Milestone Progress",
      completionPercent: 0,
      metricCurrent: 0,
      metricTarget: 0,
      completedMilestones: 2,
      totalMilestones: 5,
      momentum: 0.58,
      confidence: 0.55,
      lastActionDate: addDays(-3)
    },
    {
      id: relationshipsGoalId,
      title: "Create richer weekends",
      details: "Use weekends for meaningful social plans instead of passive recovery.",
      category: "Relationships",
      tags: ["joy", "friends", "weekend"],
      startDate: addDays(-10),
      targetDate: addDays(50),
      reviewCadence: "Biweekly",
      status: "Active",
      successDefinition: "Book one intentional social or fun activity each weekend for 8 weeks.",
      progressMode: "Momentum / Confidence",
      completionPercent: 0,
      metricCurrent: 0,
      metricTarget: 0,
      completedMilestones: 0,
      totalMilestones: 0,
      momentum: 0.44,
      confidence: 0.62,
      lastActionDate: addDays(-6)
    }
  ],
  actions: [
    {
      id: uid(),
      title: "Book Friday training slot",
      category: "Health",
      tags: ["calendar"],
      linkedGoalID: healthGoalId,
      type: "Repeating",
      effort: "Small",
      energyFit: "Low",
      deadline: addDays(1),
      schedule: "Every week",
      status: "Doing",
      notes: "Keep this session fixed before other tasks fill the evening.",
      evidence: [],
      unlocksCount: 1,
      impactScore: 4,
      enjoyment: false,
      lastStartedAt: addDays(-1),
      lastCompletedAt: addDays(-2),
      completionHistory: [addDays(-6), addDays(-2)],
      progressContribution: 0.05,
      metricContribution: 0,
      milestoneContribution: 0,
      momentumContribution: 0
    },
    {
      id: uid(),
      title: "Finish review dashboard UI",
      category: "Business",
      tags: ["frontend", "launch"],
      linkedGoalID: businessGoalId,
      type: "Project Step",
      effort: "Big",
      energyFit: "High",
      deadline: addDays(2),
      schedule: null,
      status: "To Do",
      notes: "Get the charts, pace summary, and effort balance into one coherent screen.",
      evidence: [],
      unlocksCount: 2,
      impactScore: 5,
      enjoyment: false,
      lastStartedAt: null,
      lastCompletedAt: null,
      completionHistory: [],
      progressContribution: 0,
      metricContribution: 0,
      milestoneContribution: 1,
      momentumContribution: 0
    },
    {
      id: uid(),
      title: "Text two friends for Saturday dinner",
      category: "Relationships",
      tags: ["joy", "weekend"],
      linkedGoalID: relationshipsGoalId,
      type: "One-Time",
      effort: "Small",
      energyFit: "Low",
      deadline: addDays(3),
      schedule: null,
      status: "To Do",
      notes: "Lock in a plan before the weekend becomes vague.",
      evidence: [],
      unlocksCount: 1,
      impactScore: 4,
      enjoyment: true,
      lastStartedAt: null,
      lastCompletedAt: null,
      completionHistory: [],
      progressContribution: 0,
      metricContribution: 0,
      milestoneContribution: 0,
      momentumContribution: 0.05
    },
    {
      id: uid(),
      title: "Record this week's shipped screens",
      category: "Business",
      tags: ["review", "evidence"],
      linkedGoalID: businessGoalId,
      type: "Repeating",
      effort: "Medium",
      energyFit: "Medium",
      deadline: addDays(4),
      schedule: "Every week",
      status: "To Do",
      notes: "Capture what shipped so weekly review has evidence instead of vague recall.",
      evidence: [],
      unlocksCount: 0,
      impactScore: 3,
      enjoyment: false,
      lastStartedAt: null,
      lastCompletedAt: addDays(-5),
      completionHistory: [addDays(-12), addDays(-5)],
      progressContribution: 0,
      metricContribution: 0,
      milestoneContribution: 1,
      momentumContribution: 0
    }
  ],
  dailyTriad: {
    date: today.toISOString(),
    mainActionID: null,
    smallActionID: null,
    enjoymentActionID: null
  },
  weeklyPriorityGoalIDs: [healthGoalId, businessGoalId],
  automationSettings: {
    remindersEnabled: true,
    calendarBlocksEnabled: true,
    recurringActionSuggestionsEnabled: true,
    weeklySummaryEnabled: true
  },
  preferredEnergy: "Medium",
  profile: {
    displayName: "Grace Lungu",
    email: "grace.lungu.bw@gmail.com",
    notificationsEnabled: true,
    workoutRemindersEnabled: true,
    weeklyDigestEnabled: true,
    sharingEnabled: false,
    dailyMoveGoal: 3,
    measurementSystem: "Metric",
    avatarTintHex: "#f4c84f"
  }
});
