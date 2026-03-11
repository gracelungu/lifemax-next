export const APP_TABS = ["dashboard", "goals", "actions", "review", "settings"] as const;
export type AppTab = (typeof APP_TABS)[number];

export const GOAL_STATUSES = ["Active", "Paused", "Completed"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const REVIEW_CADENCES = ["Weekly", "Biweekly", "Monthly", "Quarterly"] as const;
export type ReviewCadence = (typeof REVIEW_CADENCES)[number];

export const GOAL_PROGRESS_MODES = [
  "Percentage Progress",
  "Metric Target",
  "Milestone Progress",
  "Momentum / Confidence"
] as const;
export type GoalProgressMode = (typeof GOAL_PROGRESS_MODES)[number];

export const ACTION_TYPES = ["One-Time", "Repeating", "Project Step"] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

export const ACTION_EFFORTS = ["Small", "Medium", "Big"] as const;
export type ActionEffort = (typeof ACTION_EFFORTS)[number];

export const ENERGY_FITS = ["Low", "Medium", "High"] as const;
export type EnergyFit = (typeof ENERGY_FITS)[number];

export const MEASUREMENT_SYSTEMS = ["Metric", "Imperial"] as const;
export type MeasurementSystem = (typeof MEASUREMENT_SYSTEMS)[number];

export const ACTION_STATUSES = ["To Do", "Doing", "Done", "Skipped"] as const;
export type ActionStatus = (typeof ACTION_STATUSES)[number];

export const TIMELINE_HEALTH = ["On Track", "Slipping"] as const;
export type TimelineHealth = (typeof TIMELINE_HEALTH)[number];

export const DAILY_TRIAD_SLOTS = ["main", "small", "enjoyment"] as const;
export type DailyTriadSlot = (typeof DAILY_TRIAD_SLOTS)[number];

export const GOAL_LIST_FILTERS = ["Active", "Paused", "Completed", "All"] as const;
export type GoalListFilter = (typeof GOAL_LIST_FILTERS)[number];

export const DEADLINE_FILTERS = ["All Deadlines", "Due Soon", "Overdue", "No Deadline"] as const;
export type DeadlineFilter = (typeof DEADLINE_FILTERS)[number];

export const EVIDENCE_KINDS = ["Link", "Photo", "Journal", "Contact"] as const;
export type EvidenceKind = (typeof EVIDENCE_KINDS)[number];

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
  avatarTintHex: number;
};

export type StoredAppState = {
  selectedTab: AppTab;
  goals: Goal[];
  actions: LifeAction[];
  dailyTriad: DailyTriad;
  priorityGoalIDs: string[];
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
  linkedGoalID: string | null;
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

export type CompletionEvent = {
  id: string;
  actionID: string;
  title: string;
  goalTitle: string;
  category: string;
  date: string;
};

export type CategoryBalanceItem = {
  id: string;
  category: string;
  count: number;
  share: number;
};

export type DerivedStoreState = {
  activeGoals: Goal[];
  activeGoalCount: number;
  actionsCompletedThisWeek: number;
  streakDays: number;
  momentumScore: number;
  winLog: CompletionEvent[];
  stalledGoals: Goal[];
  neglectedGoals: Goal[];
  weeklyCategoryBalance: CategoryBalanceItem[];
  weeklyReviewSummary: string;
  allGoalCategories: string[];
  allActionCategories: string[];
  todayHeadline: string;
  completionRateThisWeek: number;
  workoutEquivalentMinutes: number;
  profileInitials: string;
  goalChoices: Goal[];
};
