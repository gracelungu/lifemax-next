export type AppTab = "dashboard" | "goals" | "actions" | "review" | "settings";
export type GoalStatus = "Active" | "Paused" | "Completed";
export type ReviewCadence = "Weekly" | "Biweekly" | "Monthly" | "Quarterly";
export type GoalProgressMode =
  | "Percentage Progress"
  | "Metric Target"
  | "Milestone Progress"
  | "Momentum / Confidence";
export type ActionType = "One-Time" | "Repeating" | "Project Step";
export type ActionEffort = "Small" | "Medium" | "Big";
export type EnergyFit = "Low" | "Medium" | "High";
export type MeasurementSystem = "Metric" | "Imperial";
export type ActionStatus = "To Do" | "Doing" | "Done" | "Skipped";
export type TimelineHealth = "On Track" | "Slipping";
export type DailyTriadSlot = "main" | "small" | "enjoyment";
export type EvidenceKind = "Link" | "Photo" | "Journal" | "Contact";

export type EvidenceItem = {
  id: string;
  kind: EvidenceKind;
  value: string;
};

export type Goal = {
  id: string;
  title: string;
  details: string;
  category: string;
  tags: string[];
  startDate: string;
  targetDate: string;
  reviewCadence: ReviewCadence | null;
  status: GoalStatus;
  successDefinition: string;
  progressMode: GoalProgressMode;
  completionPercent: number;
  metricCurrent: number;
  metricTarget: number;
  completedMilestones: number;
  totalMilestones: number;
  momentum: number;
  confidence: number;
  lastActionDate: string | null;
};

export type LifeAction = {
  id: string;
  title: string;
  category: string;
  tags: string[];
  linkedGoalID: string;
  type: ActionType;
  effort: ActionEffort;
  energyFit: EnergyFit;
  deadline: string | null;
  schedule: string | null;
  status: ActionStatus;
  notes: string;
  evidence: EvidenceItem[];
  unlocksCount: number;
  impactScore: number;
  enjoyment: boolean;
  lastStartedAt: string | null;
  lastCompletedAt: string | null;
  completionHistory: string[];
  progressContribution: number;
  metricContribution: number;
  milestoneContribution: number;
  momentumContribution: number;
};

export type DailyTriad = {
  date: string;
  mainActionID: string | null;
  smallActionID: string | null;
  enjoymentActionID: string | null;
};

export type AutomationSettings = {
  remindersEnabled: boolean;
  calendarBlocksEnabled: boolean;
  recurringActionSuggestionsEnabled: boolean;
  weeklySummaryEnabled: boolean;
};

export type AppProfile = {
  displayName: string;
  email: string;
  notificationsEnabled: boolean;
  workoutRemindersEnabled: boolean;
  weeklyDigestEnabled: boolean;
  sharingEnabled: boolean;
  dailyMoveGoal: number;
  measurementSystem: MeasurementSystem;
  avatarTintHex: string;
};

export type AppState = {
  selectedTab: AppTab;
  goals: Goal[];
  actions: LifeAction[];
  dailyTriad: DailyTriad;
  weeklyPriorityGoalIDs: string[];
  automationSettings: AutomationSettings;
  preferredEnergy: EnergyFit;
  profile: AppProfile;
};

export type GoalDraft = {
  title: string;
  details: string;
  category: string;
  tags: string;
  startDate: string;
  targetDate: string;
  usesReviewCadence: boolean;
  reviewCadence: ReviewCadence;
  status: GoalStatus;
  successDefinition: string;
  progressMode: GoalProgressMode;
  completionPercent: number;
  metricCurrent: number;
  metricTarget: number;
  completedMilestones: number;
  totalMilestones: number;
  momentum: number;
  confidence: number;
};

export type ActionDraft = {
  title: string;
  category: string;
  tags: string;
  linkedGoalID: string;
  type: ActionType;
  effort: ActionEffort;
  energyFit: EnergyFit;
  hasDeadline: boolean;
  deadline: string;
  schedule: string;
  status: ActionStatus;
  notes: string;
  evidence: string;
  enjoyment: boolean;
  impactScore: number;
  unlocksCount: number;
};

export type ActionRecommendation = {
  id: string;
  action: LifeAction;
  goal: Goal;
  score: number;
  reasons: string[];
};
