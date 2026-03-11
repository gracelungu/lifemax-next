import type { ActionDraft, AppProfile, AutomationSettings, DailyTriad, GoalDraft, StoredAppState } from "@/lib/types";
import { addMonths, isoNow, toDateInputValue, toDateTimeInputValue } from "@/lib/utils";

export function defaultAutomationSettings(): AutomationSettings {
  return {
    remindersEnabled: true,
    calendarBlocksEnabled: true,
    recurringActionSuggestionsEnabled: true,
    weeklySummaryEnabled: true
  };
}

export function defaultProfile(): AppProfile {
  return {
    displayName: "Grace Lungu",
    email: "grace.lungu.bw@gmail.com",
    notificationsEnabled: true,
    workoutRemindersEnabled: true,
    weeklyDigestEnabled: true,
    sharingEnabled: false,
    dailyMoveGoal: 3,
    measurementSystem: "Metric",
    avatarTintHex: 0xf4c84f
  };
}

export function defaultDailyTriad(referenceDate = isoNow()): DailyTriad {
  return {
    date: referenceDate,
    mainActionID: null,
    smallActionID: null,
    enjoymentActionID: null
  };
}

export function emptyStoredState(referenceDate = isoNow()): StoredAppState {
  return {
    selectedTab: "dashboard",
    goals: [],
    actions: [],
    dailyTriad: defaultDailyTriad(referenceDate),
    priorityGoalIDs: [],
    automationSettings: defaultAutomationSettings(),
    preferredEnergy: "Medium",
    profile: defaultProfile()
  };
}

export function defaultGoalDraft(referenceDate = new Date()): GoalDraft {
  return {
    title: "",
    details: "",
    category: "",
    tags: "",
    startDate: toDateInputValue(referenceDate),
    targetDate: toDateInputValue(addMonths(referenceDate, 3)),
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
  };
}

export function defaultActionDraft(preselectedGoalID: string | null = null, category = "", referenceDate = new Date()): ActionDraft {
  return {
    title: "",
    category,
    tags: "",
    linkedGoalID: preselectedGoalID,
    type: "One-Time",
    effort: "Small",
    energyFit: "Low",
    hasDeadline: false,
    deadline: toDateTimeInputValue(referenceDate),
    schedule: "",
    status: "To Do",
    notes: "",
    evidence: "",
    enjoyment: false,
    impactScore: 3,
    unlocksCount: 0
  };
}
