import { defaultActionDraft, defaultGoalDraft, emptyStoredState } from "@/lib/sample-data";
import type {
  ActionDraft,
  ActionEffort,
  ActionRecommendation,
  ActionStatus,
  AppTab,
  CategoryBalanceItem,
  CompletionEvent,
  DailyTriadSlot,
  DerivedStoreState,
  EnergyFit,
  EvidenceItem,
  Goal,
  GoalDraft,
  GoalProgressMode,
  LifeAction,
  StoredAppState,
  TimelineHealth
} from "@/lib/types";
import {
  clamp,
  differenceInDays,
  formatTodayHeadline,
  formatRelative,
  initials,
  isSameWeek,
  isoNow,
  parseTags,
  startOfDay,
  toDate,
  trimmed,
  uid
} from "@/lib/utils";

export const STORAGE_KEY = "lifemaxing.app-state.json";

export const APP_TAB_TITLES: Record<AppTab, string> = {
  dashboard: "Summary",
  goals: "Goals",
  actions: "Actions",
  review: "Review",
  settings: "Profile"
};

export const DAILY_TRIAD_TITLES: Record<DailyTriadSlot, string> = {
  main: "Main Action",
  small: "Small Action",
  enjoyment: "Life Enjoyment"
};

export function progressValue(goal: Goal) {
  switch (goal.progressMode) {
    case "Percentage Progress":
      return clamp(goal.completionPercent);
    case "Metric Target":
      return goal.metricTarget > 0 ? clamp(goal.metricCurrent / goal.metricTarget) : 0;
    case "Milestone Progress":
      return goal.totalMilestones > 0 ? clamp(goal.completedMilestones / goal.totalMilestones) : 0;
    case "Momentum / Confidence":
      return clamp(goal.momentum * 0.65 + goal.confidence * 0.35);
  }
}

export function progressHeadline(goal: Goal) {
  switch (goal.progressMode) {
    case "Percentage Progress":
      return `${Math.round(goal.completionPercent * 100)}%`;
    case "Metric Target":
      return `${formatDecimal(goal.metricCurrent)} / ${formatDecimal(goal.metricTarget)}`;
    case "Milestone Progress":
      return `${goal.completedMilestones} / ${goal.totalMilestones} milestones`;
    case "Momentum / Confidence":
      return `Momentum ${Math.round(goal.momentum * 100)}`;
  }
}

export function progressBadge(goal: Goal) {
  if (goal.progressMode === "Milestone Progress") {
    return `${goal.completedMilestones}/${Math.max(goal.totalMilestones, 1)}`;
  }
  return `${Math.round(progressValue(goal) * 100)}%`;
}

export function progressDetail(goal: Goal) {
  switch (goal.progressMode) {
    case "Percentage Progress":
      return "Finite checklist";
    case "Metric Target":
      return `Target ${formatDecimal(goal.metricTarget)}`;
    case "Milestone Progress":
      return "Phased delivery";
    case "Momentum / Confidence":
      return `Confidence ${Math.round(goal.confidence * 100)}`;
  }
}

export function expectedProgress(goal: Goal, referenceDate = new Date()) {
  if (goal.status === "Completed") {
    return 1;
  }

  const startDate = toDate(goal.startDate) ?? new Date();
  const targetDate = toDate(goal.targetDate) ?? startDate;
  const total = targetDate.getTime() - startDate.getTime();
  if (total <= 0) {
    return progressValue(goal);
  }
  if (referenceDate <= startDate) {
    return 0;
  }
  if (referenceDate >= targetDate) {
    return 1;
  }

  const elapsed = referenceDate.getTime() - startDate.getTime();
  const raw = elapsed / total;
  if (goal.progressMode === "Momentum / Confidence") {
    return clamp(raw, 0.15, 0.95);
  }
  return clamp(raw);
}

export function timelineHealth(goal: Goal, referenceDate = new Date()): TimelineHealth {
  return progressValue(goal) + 0.08 >= expectedProgress(goal, referenceDate) ? "On Track" : "Slipping";
}

export function daysSinceLastAction(goal: Goal, referenceDate = new Date()) {
  const anchor = toDate(goal.lastActionDate) ?? toDate(goal.startDate) ?? referenceDate;
  return Math.max(0, differenceInDays(anchor, referenceDate));
}

export function actionStatusSortOrder(status: ActionStatus) {
  switch (status) {
    case "Doing":
      return 0;
    case "To Do":
      return 1;
    case "Done":
      return 2;
    case "Skipped":
      return 3;
  }
}

export function isPendingAction(action: LifeAction) {
  return action.status === "To Do" || action.status === "Doing";
}

export function actionDaysUntilDeadline(action: LifeAction, referenceDate = new Date()) {
  const deadline = toDate(action.deadline);
  return deadline ? differenceInDays(referenceDate, deadline) : null;
}

export function recentCompletionCount(action: LifeAction, days: number, referenceDate = new Date()) {
  return action.completionHistory.filter((value) => {
    const completionDate = toDate(value);
    if (!completionDate) {
      return false;
    }
    const difference = differenceInDays(completionDate, referenceDate);
    return difference >= 0 && difference <= days;
  }).length;
}

export function loadStoredState() {
  if (typeof window === "undefined") {
    return emptyStoredState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return emptyStoredState();
    }

    return normalizeStoredState(JSON.parse(raw) as Partial<StoredAppState>);
  } catch {
    return emptyStoredState();
  }
}

export function persistStoredState(state: StoredAppState) {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function normalizeStoredState(state: Partial<StoredAppState>): StoredAppState {
  const empty = emptyStoredState();
  const rawAvatarTintHex = state.profile?.avatarTintHex as number | string | undefined;
  const priorityGoalIDs = Array.isArray(state.priorityGoalIDs)
    ? state.priorityGoalIDs
    : Array.isArray((state as { weeklyPriorityGoalIDs?: string[] }).weeklyPriorityGoalIDs)
      ? (state as { weeklyPriorityGoalIDs: string[] }).weeklyPriorityGoalIDs
      : [];

  const avatarTintHex =
    typeof rawAvatarTintHex === "number"
      ? rawAvatarTintHex
      : typeof rawAvatarTintHex === "string"
        ? Number.parseInt(rawAvatarTintHex.replace("#", ""), 16)
        : empty.profile.avatarTintHex;

  return {
    selectedTab: state.selectedTab ?? empty.selectedTab,
    goals: Array.isArray(state.goals) ? state.goals : [],
    actions: Array.isArray(state.actions) ? state.actions : [],
    dailyTriad: state.dailyTriad ?? empty.dailyTriad,
    priorityGoalIDs,
    automationSettings: {
      ...empty.automationSettings,
      ...state.automationSettings
    },
    preferredEnergy: state.preferredEnergy ?? empty.preferredEnergy,
    profile: {
      ...empty.profile,
      ...state.profile,
      avatarTintHex
    }
  };
}

export function getCompletionEvents(state: StoredAppState): CompletionEvent[] {
  return state.actions
    .flatMap((action) =>
      action.completionHistory.map((date) => ({
        id: `${action.id}-${date}`,
        actionID: action.id,
        title: action.title,
        goalTitle: goalFor(state, action.linkedGoalID)?.title ?? "Unlinked Goal",
        category: goalFor(state, action.linkedGoalID)?.category ?? action.category,
        date
      }))
    )
    .sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime());
}

export function deriveState(state: StoredAppState, referenceDate = new Date()): DerivedStoreState {
  const completionEvents = getCompletionEvents(state);
  const activeGoals = [...state.goals]
    .filter((goal) => goal.status === "Active")
    .sort((left, right) => {
      const leftHealth = timelineHealth(left, referenceDate);
      const rightHealth = timelineHealth(right, referenceDate);
      if (leftHealth !== rightHealth) {
        return leftHealth === "Slipping" ? -1 : 1;
      }
      return new Date(left.targetDate).getTime() - new Date(right.targetDate).getTime();
    });

  const actionsCompletedThisWeek = completionEvents.filter((event) => isSameWeek(new Date(event.date), referenceDate)).length;
  const streakDays = computeStreakDays(completionEvents, referenceDate);

  const rawMomentumScore = completionEvents.reduce((score, event) => {
    const action = actionFor(state, event.actionID);
    if (!action) {
      return score;
    }

    const daysAgo = differenceInDays(new Date(event.date), referenceDate);
    const decay = Math.max(0.18, 1 - daysAgo / 21);
    return score + 10 * actionEffortWeight(action.effort) * decay;
  }, 18);
  const momentumScore = Math.round(clamp(rawMomentumScore + state.actions.filter((action) => action.status === "Doing").length * 3, 0, 100));

  const stalledGoals = activeGoals
    .filter((goal) => timelineHealth(goal, referenceDate) === "Slipping" || daysSinceLastAction(goal, referenceDate) >= 7)
    .sort((left, right) => daysSinceLastAction(right, referenceDate) - daysSinceLastAction(left, referenceDate));

  const neglectedGoals = [...activeGoals]
    .sort((left, right) => daysSinceLastAction(right, referenceDate) - daysSinceLastAction(left, referenceDate))
    .slice(0, 3);

  const weeklyEvents = completionEvents.filter((event) => isSameWeek(new Date(event.date), referenceDate));
  const weeklyCategoryBalance = balanceCategories(weeklyEvents);

  const allGoalCategories = [...new Set(state.goals.map((goal) => goal.category))].sort();
  const allActionCategories = [...new Set(state.actions.map((action) => action.category))].sort();
  const completionRateThisWeek = computeCompletionRateThisWeek(state, referenceDate);
  const workoutEquivalentMinutes = completionEvents.reduce((total, event) => {
    const action = actionFor(state, event.actionID);
    if (!action) {
      return total;
    }
    switch (action.effort) {
      case "Small":
        return total + 12;
      case "Medium":
        return total + 28;
      case "Big":
        return total + 45;
    }
  }, 0);

  return {
    activeGoals,
    activeGoalCount: activeGoals.length,
    actionsCompletedThisWeek,
    streakDays,
    momentumScore,
    winLog: completionEvents.slice(0, 8),
    stalledGoals,
    neglectedGoals,
    weeklyCategoryBalance,
    weeklyReviewSummary: weeklyReviewSummary(state, referenceDate),
    allGoalCategories,
    allActionCategories,
    todayHeadline: formatTodayHeadline(referenceDate),
    completionRateThisWeek,
    workoutEquivalentMinutes,
    profileInitials: initials(state.profile.displayName),
    goalChoices: [...state.goals].sort((left, right) => left.title.localeCompare(right.title))
  };
}

export function goalFor(state: StoredAppState, id: string | null | undefined) {
  return state.goals.find((goal) => goal.id === id) ?? null;
}

export function actionFor(state: StoredAppState, id: string | null | undefined) {
  return state.actions.find((action) => action.id === id) ?? null;
}

export function actionsForGoal(state: StoredAppState, goalID: string) {
  return state.actions
    .filter((action) => action.linkedGoalID === goalID)
    .sort((left, right) => {
      const leftOrder = actionStatusSortOrder(left.status);
      const rightOrder = actionStatusSortOrder(right.status);
      if (leftOrder !== rightOrder) {
        return leftOrder - rightOrder;
      }
      return (toDate(left.deadline)?.getTime() ?? Number.POSITIVE_INFINITY) - (toDate(right.deadline)?.getTime() ?? Number.POSITIVE_INFINITY);
    });
}

export function recommendationForGoal(state: StoredAppState, goalID: string) {
  return state.actions
    .filter((action) => action.linkedGoalID === goalID)
    .map((action) => recommendationForAction(state, action))
    .filter((value): value is ActionRecommendation => Boolean(value))
    .sort((left, right) => right.score - left.score)[0] ?? null;
}

export function nextActionForGoal(state: StoredAppState, goal: Goal) {
  return recommendationForGoal(state, goal.id)?.action ?? actionsForGoal(state, goal.id).find(isPendingAction) ?? null;
}

export function recommendedActions(state: StoredAppState, limit = 3) {
  return state.actions
    .map((action) => recommendationForAction(state, action))
    .filter((value): value is ActionRecommendation => Boolean(value))
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}

export function triadAction(state: StoredAppState, slot: DailyTriadSlot) {
  const id =
    slot === "main" ? state.dailyTriad.mainActionID : slot === "small" ? state.dailyTriad.smallActionID : state.dailyTriad.enjoymentActionID;
  return actionFor(state, id);
}

export function triadCandidates(state: StoredAppState, slot: DailyTriadSlot) {
  const pending = state.actions.filter(isPendingAction);
  const filtered = pending.filter((action) => {
    if (slot === "main") {
      return !action.enjoyment && action.effort !== "Small";
    }
    if (slot === "small") {
      return action.effort === "Small";
    }
    return action.enjoyment || action.tags.some((tag) => {
      const lower = tag.toLowerCase();
      return lower.includes("joy") || lower.includes("fun");
    });
  });
  const source = filtered.length > 0 ? filtered : pending;
  return source
    .map((action) => ({ action, score: recommendationForAction(state, action)?.score ?? 0 }))
    .sort((left, right) => right.score - left.score)
    .map((entry) => entry.action)
    .slice(0, 6);
}

export function setTriad(state: StoredAppState, slot: DailyTriadSlot, actionID: string | null) {
  return {
    ...state,
    dailyTriad: {
      ...state.dailyTriad,
      ...(slot === "main" ? { mainActionID: actionID } : {}),
      ...(slot === "small" ? { smallActionID: actionID } : {}),
      ...(slot === "enjoyment" ? { enjoymentActionID: actionID } : {})
    }
  };
}

export function togglePriority(state: StoredAppState, goalID: string) {
  const current = new Set(state.priorityGoalIDs);
  if (current.has(goalID)) {
    current.delete(goalID);
  } else if (current.size < 3) {
    current.add(goalID);
  }
  return { ...state, priorityGoalIDs: [...current] };
}

export function startAction(state: StoredAppState, actionID: string) {
  const now = isoNow();
  const actions = state.actions.map((action) =>
    action.id === actionID ? { ...action, status: "Doing" as const, lastStartedAt: now } : action
  );
  const changed = actions.find((action) => action.id === actionID);
  return changed ? touchGoal({ ...state, actions }, changed.linkedGoalID, now) : state;
}

export function completeAction(state: StoredAppState, actionID: string) {
  const now = isoNow();
  const updatedAction = actionFor(state, actionID);
  if (!updatedAction) {
    return state;
  }

  const actions = state.actions.map((action) => {
    if (action.id !== actionID) {
      return action;
    }

    const nextStatus: LifeAction["status"] = action.type === "Repeating" ? "To Do" : "Done";
    return {
      ...action,
      status: nextStatus,
      deadline: action.type === "Repeating" ? nextDeadline(now, action.schedule) : action.deadline,
      lastCompletedAt: now,
      completionHistory: [...action.completionHistory, now]
    };
  });

  return updateGoalProgress({ ...state, actions }, updatedAction, now);
}

export function skipAction(state: StoredAppState, actionID: string) {
  return {
    ...state,
    actions: state.actions.map((action) => (action.id === actionID ? { ...action, status: "Skipped" as const } : action))
  };
}

export function reopenAction(state: StoredAppState, actionID: string) {
  return {
    ...state,
    actions: state.actions.map((action) => (action.id === actionID ? { ...action, status: "To Do" as const } : action))
  };
}

export function deleteAction(state: StoredAppState, actionID: string) {
  return {
    ...state,
    actions: state.actions.filter((action) => action.id !== actionID),
    dailyTriad: {
      ...state.dailyTriad,
      mainActionID: state.dailyTriad.mainActionID === actionID ? null : state.dailyTriad.mainActionID,
      smallActionID: state.dailyTriad.smallActionID === actionID ? null : state.dailyTriad.smallActionID,
      enjoymentActionID: state.dailyTriad.enjoymentActionID === actionID ? null : state.dailyTriad.enjoymentActionID
    }
  };
}

export function setNotificationsEnabled(state: StoredAppState, enabled: boolean) {
  if (enabled) {
    return {
      ...state,
      profile: { ...state.profile, notificationsEnabled: true }
    };
  }

  return {
    ...state,
    profile: { ...state.profile, notificationsEnabled: false },
    automationSettings: {
      ...state.automationSettings,
      remindersEnabled: false,
      weeklySummaryEnabled: false
    }
  };
}

export function setWorkoutRemindersEnabled(state: StoredAppState, enabled: boolean) {
  if (enabled && !state.profile.notificationsEnabled) {
    return {
      ...state,
      profile: { ...state.profile, notificationsEnabled: true, workoutRemindersEnabled: true },
      automationSettings: { ...state.automationSettings, remindersEnabled: true }
    };
  }

  return {
    ...state,
    profile: { ...state.profile, workoutRemindersEnabled: enabled },
    automationSettings: { ...state.automationSettings, remindersEnabled: enabled }
  };
}

export function setWeeklyDigestEnabled(state: StoredAppState, enabled: boolean) {
  if (enabled && !state.profile.notificationsEnabled) {
    return {
      ...state,
      profile: { ...state.profile, notificationsEnabled: true, weeklyDigestEnabled: true },
      automationSettings: { ...state.automationSettings, weeklySummaryEnabled: true }
    };
  }

  return {
    ...state,
    profile: { ...state.profile, weeklyDigestEnabled: enabled },
    automationSettings: { ...state.automationSettings, weeklySummaryEnabled: enabled }
  };
}

export function reviveGoal(state: StoredAppState, goalID: string) {
  const now = isoNow();
  return {
    ...state,
    goals: state.goals.map((goal) =>
      goal.id === goalID ? { ...goal, status: "Active" as const, lastActionDate: now } : goal
    )
  };
}

export function addGoal(state: StoredAppState, draft: GoalDraft) {
  const goal: Goal = {
    id: uid(),
    title: trimmed(draft.title),
    details: trimmed(draft.details),
    category: trimmed(draft.category),
    tags: parseTags(draft.tags),
    startDate: new Date(`${draft.startDate}T00:00:00`).toISOString(),
    targetDate: new Date(`${draft.targetDate}T00:00:00`).toISOString(),
    reviewCadence: draft.usesReviewCadence ? draft.reviewCadence : null,
    status: draft.status,
    successDefinition: trimmed(draft.successDefinition),
    progressMode: draft.progressMode,
    completionPercent: clamp(draft.completionPercent),
    metricCurrent: Math.max(0, draft.metricCurrent),
    metricTarget: Math.max(1, draft.metricTarget),
    completedMilestones: Math.min(draft.completedMilestones, draft.totalMilestones),
    totalMilestones: Math.max(1, draft.totalMilestones),
    momentum: clamp(draft.momentum),
    confidence: clamp(draft.confidence),
    lastActionDate: null
  };
  return {
    ...state,
    goals: [...state.goals, goal].sort((left, right) => new Date(left.targetDate).getTime() - new Date(right.targetDate).getTime())
  };
}

export function addAction(state: StoredAppState, draft: ActionDraft) {
  const goal = draft.linkedGoalID ? goalFor(state, draft.linkedGoalID) : null;
  if (!goal) {
    return state;
  }
  const contribution = actionContribution(goal.progressMode, draft.effort, draft.type);
  const action: LifeAction = {
    id: uid(),
    title: trimmed(draft.title),
    category: trimmed(draft.category) || goal.category,
    tags: parseTags(draft.tags),
    linkedGoalID: goal.id,
    type: draft.type,
    effort: draft.effort,
    energyFit: draft.energyFit,
    deadline: draft.hasDeadline ? new Date(draft.deadline).toISOString() : null,
    schedule: trimmed(draft.schedule) || null,
    status: draft.status,
    notes: trimmed(draft.notes),
    evidence: parseEvidence(draft.evidence),
    unlocksCount: draft.unlocksCount,
    impactScore: draft.impactScore,
    enjoyment: draft.enjoyment,
    lastStartedAt: null,
    lastCompletedAt: null,
    completionHistory: [],
    progressContribution: contribution.progress,
    metricContribution: contribution.metric,
    milestoneContribution: contribution.milestones,
    momentumContribution: contribution.momentum
  };
  return { ...state, actions: [...state.actions, action] };
}

export function paceMessage(goal: Goal) {
  const expected = expectedProgress(goal);
  const actual = progressValue(goal);
  const delta = Math.round((expected - actual) * 100);

  if (timelineHealth(goal) === "On Track") {
    return "You are moving at a healthy pace. Keep stacking repeatable actions.";
  }
  if (delta <= 0) {
    return "Momentum is softer than the schedule suggests. One meaningful move will tighten it up.";
  }
  return `You are about ${delta}% behind the ideal pace. Prioritize the next concrete move instead of broad planning.`;
}

export function effortCountThisWeek(state: StoredAppState, effort: ActionEffort, referenceDate = new Date()) {
  return getCompletionEvents(state).reduce((total, event) => {
    if (!isSameWeek(new Date(event.date), referenceDate)) {
      return total;
    }
    const action = actionFor(state, event.actionID);
    return action?.effort === effort ? total + 1 : total;
  }, 0);
}

export function defaultDrafts(referenceDate = new Date()) {
  return {
    goalDraft: defaultGoalDraft(referenceDate),
    actionDraft: defaultActionDraft(null, "", referenceDate)
  };
}

function recommendationForAction(state: StoredAppState, action: LifeAction): ActionRecommendation | null {
  if (!isPendingAction(action)) {
    return null;
  }
  const goal = goalFor(state, action.linkedGoalID);
  if (!goal) {
    return null;
  }

  let score = action.impactScore * 8;
  const reasons: string[] = [];
  const deadlineDelta = actionDaysUntilDeadline(action);
  if (deadlineDelta !== null) {
    if (deadlineDelta < 0) {
      score += 28;
      reasons.push("overdue");
    } else if (deadlineDelta === 0) {
      score += 22;
      reasons.push("due today");
    } else if (deadlineDelta <= 2) {
      score += 16;
      reasons.push("due soon");
    } else if (deadlineDelta <= 7) {
      score += 8;
    }
  }

  if (action.unlocksCount > 0) {
    score += action.unlocksCount * 6;
    reasons.push(action.unlocksCount === 1 ? "unlocks a next step" : "unlocks multiple steps");
  }
  if (timelineHealth(goal) === "Slipping") {
    score += 15;
    reasons.push("goal is slipping");
  }

  const neglectDays = daysSinceLastAction(goal);
  if (neglectDays > 0) {
    score += Math.min(neglectDays * 1.5, 18);
    if (neglectDays >= 5) {
      reasons.push("goal has been quiet");
    }
  }

  switch (state.preferredEnergy) {
    case "Low":
      if (action.effort === "Small") {
        score += 12;
        reasons.push("fits low energy");
      }
      if (action.energyFit === "Low") {
        score += 8;
      }
      if (action.energyFit === "High") {
        score -= 8;
      }
      break;
    case "Medium":
      if (action.energyFit === "Medium") {
        score += 6;
      }
      break;
    case "High":
      if (action.energyFit === "High") {
        score += 8;
      }
      if (action.effort === "Big") {
        score += 4;
      }
      break;
  }

  if (action.type === "Repeating") {
    score -= 4;
  }

  const recentDoneCount = recentCompletionCount(action, 7);
  if (recentDoneCount >= 3) {
    score -= recentDoneCount * 3;
    reasons.push("recently repeated often");
  }

  if (action.status === "Doing") {
    score += 6;
    reasons.push("already in motion");
  }

  if (action.enjoyment && !state.dailyTriad.enjoymentActionID) {
    score += 5;
    reasons.push("good joy pick");
  }

  return {
    id: action.id,
    action,
    goal,
    score,
    reasons: reasons.slice(0, 3)
  };
}

function touchGoal(state: StoredAppState, goalID: string, date: string) {
  return {
    ...state,
    goals: state.goals.map((goal) => (goal.id === goalID ? { ...goal, lastActionDate: date } : goal))
  };
}

function updateGoalProgress(state: StoredAppState, action: LifeAction, date: string) {
  return {
    ...touchGoal(state, action.linkedGoalID, date),
    goals: state.goals.map((goal) => {
      if (goal.id !== action.linkedGoalID) {
        return goal;
      }

      let nextGoal = { ...goal, lastActionDate: date };
      switch (goal.progressMode) {
        case "Percentage Progress":
          nextGoal = {
            ...nextGoal,
            completionPercent: clamp(goal.completionPercent + Math.max(action.progressContribution, effortDefaultProgressContribution(action.effort)))
          };
          break;
        case "Metric Target":
          nextGoal = {
            ...nextGoal,
            metricCurrent: Math.min(goal.metricTarget, goal.metricCurrent + Math.max(action.metricContribution, effortDefaultMetricContribution(action.effort)))
          };
          break;
        case "Milestone Progress":
          nextGoal = {
            ...nextGoal,
            completedMilestones: Math.min(goal.totalMilestones, goal.completedMilestones + Math.max(1, action.milestoneContribution))
          };
          break;
        case "Momentum / Confidence":
          nextGoal = {
            ...nextGoal,
            momentum: clamp(goal.momentum + Math.max(action.momentumContribution, effortDefaultProgressContribution(action.effort))),
            confidence: clamp(goal.confidence + 0.06)
          };
          break;
      }

      if (progressValue(nextGoal) >= 0.999) {
        nextGoal.status = "Completed";
      }
      return nextGoal;
    })
  };
}

function nextDeadline(referenceDateISO: string, schedule: string | null) {
  if (!schedule) {
    return null;
  }
  const normalized = schedule.toLowerCase();
  const referenceDate = new Date(referenceDateISO);
  if (normalized.includes("day")) {
    referenceDate.setDate(referenceDate.getDate() + 1);
  } else if (normalized.includes("week") || normalized.includes("thu") || normalized.includes("mon") || normalized.includes("fri")) {
    referenceDate.setDate(referenceDate.getDate() + 7);
  } else if (normalized.includes("month")) {
    referenceDate.setMonth(referenceDate.getMonth() + 1);
  } else {
    referenceDate.setDate(referenceDate.getDate() + 3);
  }
  return referenceDate.toISOString();
}

function parseEvidence(raw: string): EvidenceItem[] {
  return raw
    .split(/\n|,/g)
    .map((token) => token.trim())
    .filter(Boolean)
    .map((token) => {
      const lower = token.toLowerCase();
      const kind =
        lower.startsWith("http")
          ? "Link"
          : lower.includes("photo")
            ? "Photo"
            : lower.includes("contact") || lower.includes("call")
              ? "Contact"
              : "Journal";
      return { id: uid(), kind, value: token };
    });
}

function actionContribution(progressMode: GoalProgressMode, effort: ActionEffort, type: LifeAction["type"]) {
  switch (progressMode) {
    case "Percentage Progress":
      return { progress: effortDefaultProgressContribution(effort), metric: 0, milestones: 0, momentum: 0 };
    case "Metric Target":
      return { progress: 0, metric: effortDefaultMetricContribution(effort), milestones: 0, momentum: 0 };
    case "Milestone Progress":
      return { progress: 0, metric: 0, milestones: type === "Project Step" ? 1 : 0, momentum: 0 };
    case "Momentum / Confidence":
      return { progress: 0, metric: 0, milestones: 0, momentum: effortDefaultProgressContribution(effort) };
  }
}

function effortDefaultProgressContribution(effort: ActionEffort) {
  switch (effort) {
    case "Small":
      return 0.05;
    case "Medium":
      return 0.1;
    case "Big":
      return 0.18;
  }
}

function effortDefaultMetricContribution(effort: ActionEffort) {
  switch (effort) {
    case "Small":
      return 2.5;
    case "Medium":
      return 6;
    case "Big":
      return 10;
  }
}

function actionEffortWeight(effort: ActionEffort) {
  switch (effort) {
    case "Small":
      return 1;
    case "Medium":
      return 1.45;
    case "Big":
      return 1.9;
  }
}

function weeklyReviewSummary(state: StoredAppState, referenceDate = new Date()) {
  const derived = deriveStateSummaryOnly(state, referenceDate);
  if (derived.actionsCompletedThisWeek === 0) {
    return "Momentum is quiet right now. Pick one tiny move and let the week restart gently.";
  }
  const lagging = derived.stalledGoals.slice(0, 2).map((goal) => goal.title);
  if (lagging.length === 0) {
    return "Consistency is good. Keep the next week narrow so the current pace stays easy to repeat.";
  }
  return `You banked ${derived.actionsCompletedThisWeek} wins this week. Protect that momentum, then revive ${lagging.join(" and ")}.`;
}

function deriveStateSummaryOnly(state: StoredAppState, referenceDate: Date) {
  const completionEvents = getCompletionEvents(state);
  const actionsCompletedThisWeek = completionEvents.filter((event) => isSameWeek(new Date(event.date), referenceDate)).length;
  const activeGoals = state.goals.filter((goal) => goal.status === "Active");
  const stalledGoals = activeGoals
    .filter((goal) => timelineHealth(goal, referenceDate) === "Slipping" || daysSinceLastAction(goal, referenceDate) >= 7)
    .sort((left, right) => daysSinceLastAction(right, referenceDate) - daysSinceLastAction(left, referenceDate));
  return { actionsCompletedThisWeek, stalledGoals };
}

function balanceCategories(weeklyEvents: CompletionEvent[]): CategoryBalanceItem[] {
  if (weeklyEvents.length === 0) {
    return [];
  }
  const counts = new Map<string, number>();
  for (const event of weeklyEvents) {
    counts.set(event.category, (counts.get(event.category) ?? 0) + 1);
  }
  const total = Math.max(weeklyEvents.length, 1);
  return [...counts.entries()]
    .map(([category, count]) => ({ id: category, category, count, share: count / total }))
    .sort((left, right) => right.count - left.count);
}

function computeCompletionRateThisWeek(state: StoredAppState, referenceDate: Date) {
  const weeklyActions = state.actions.filter((action) => {
    const deadline = toDate(action.deadline);
    if (!deadline) {
      return action.status === "Done" || action.status === "Doing";
    }
    return isSameWeek(deadline, referenceDate);
  });
  if (weeklyActions.length === 0) {
    return 0;
  }
  const completed = weeklyActions.filter((action) => action.status === "Done" || action.status === "Doing").length;
  return completed / weeklyActions.length;
}

function computeStreakDays(events: CompletionEvent[], referenceDate: Date) {
  const completionDays = new Set(events.map((event) => startOfDay(new Date(event.date)).getTime()));
  const today = startOfDay(referenceDate);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  let anchor: Date | null = null;
  if (completionDays.has(today.getTime())) {
    anchor = today;
  } else if (completionDays.has(yesterday.getTime())) {
    anchor = yesterday;
  } else {
    return 0;
  }

  let count = 0;
  let current = anchor;
  while (completionDays.has(current.getTime())) {
    count += 1;
    current = new Date(current);
    current.setDate(current.getDate() - 1);
  }
  return count;
}

function formatDecimal(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value);
}

export function categoryStyle(category: string) {
  const normalized = category.toLowerCase();
  const symbols = ["sparkles", "bolt", "chart-no-axes-column-increasing", "leaf", "users", "brain", "dumbbell"];
  if (normalized.includes("health") || normalized.includes("fitness")) {
    return { tint: "text-primary", fill: "bg-primary/15", border: "border-primary/25", symbol: "activity" };
  }
  if (normalized.includes("finance") || normalized.includes("money")) {
    return { tint: "text-white", fill: "bg-white/10", border: "border-white/10", symbol: "banknote" };
  }
  if (normalized.includes("learn") || normalized.includes("study")) {
    return { tint: "text-white", fill: "bg-white/10", border: "border-white/10", symbol: "book-open" };
  }
  if (normalized.includes("relationship") || normalized.includes("friend") || normalized.includes("family")) {
    return { tint: "text-white", fill: "bg-white/10", border: "border-white/10", symbol: "users" };
  }
  const seed = [...normalized].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const index = seed % symbols.length;
  return {
    tint: index % 3 === 0 ? "text-primary" : "text-white",
    fill: index % 3 === 0 ? "bg-primary/15" : "bg-white/10",
    border: index % 3 === 0 ? "border-primary/25" : "border-white/10",
    symbol: symbols[index]
  };
}

export function timelineText(health: TimelineHealth) {
  return health;
}

export function actionStatusLabel(status: ActionStatus) {
  return status;
}

export function triadSlotAccent(slot: DailyTriadSlot) {
  switch (slot) {
    case "main":
      return "text-primary";
    case "small":
      return "text-white";
    case "enjoyment":
      return "text-white/80";
  }
}

export function winSubtitle(event: CompletionEvent) {
  return `${event.goalTitle} • ${formatRelative(event.date)}`;
}
