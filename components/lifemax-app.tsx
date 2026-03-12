"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  BookOpen,
  Bolt,
  Brain,
  ChartColumnIncreasing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Dumbbell,
  Ellipsis,
  Flag,
  Leaf,
  Plus,
  Sparkles,
  Users,
  X
} from "lucide-react";
import { defaultActionDraft, defaultGoalDraft, emptyStoredState } from "@/lib/sample-data";
import {
  APP_TAB_TITLES,
  DAILY_TRIAD_TITLES,
  STORAGE_KEY,
  actionDaysUntilDeadline,
  addAction,
  addGoal,
  categoryStyle,
  completeAction,
  deleteAction,
  daysSinceLastAction,
  deriveState,
  expectedProgress,
  goalFor,
  loadStoredState,
  nextActionForGoal,
  paceMessage,
  persistStoredState,
  progressBadge,
  progressDetail,
  progressHeadline,
  progressValue,
  recommendedActions,
  reopenAction,
  reviveGoal,
  setNotificationsEnabled,
  setTriad,
  setWeeklyDigestEnabled,
  setWorkoutRemindersEnabled,
  skipAction,
  startAction,
  timelineHealth,
  togglePriority,
  triadAction,
  triadCandidates,
  winSubtitle
} from "@/lib/life-store";
import { firebaseEnabled, loadCloudState, onUserChange, saveCloudState, signInGoogle, signOutGoogle } from "@/lib/firebase";
import type {
  ActionDraft,
  ActionEffort,
  ActionStatus,
  AppTab,
  DailyTriadSlot,
  DeadlineFilter,
  EnergyFit,
  Goal,
  GoalDraft,
  GoalListFilter,
  GoalProgressMode,
  LifeAction,
  MeasurementSystem,
  StoredAppState
} from "@/lib/types";
import { cn, formatMonthDay, fromDateTimeInputValue, toDate, toDateTimeInputValue } from "@/lib/utils";

type Overlay =
  | { type: "account" }
  | { type: "add-goal" }
  | { type: "add-action"; goalID: string | null; category: string }
  | { type: "notifications" }
  | { type: "health" }
  | { type: "units" }
  | { type: "energy" }
  | null;

type Screen =
  | { type: "tab"; tab: AppTab }
  | { type: "goal-detail"; goalID: string };

const GOAL_FILTERS: GoalListFilter[] = ["Active", "Paused", "Completed", "All"];
const DEADLINE_FILTER_OPTIONS: DeadlineFilter[] = ["All Deadlines", "Due Soon", "Overdue", "No Deadline"];
const ACTION_STATUS_OPTIONS: ActionStatus[] = ["To Do", "Doing", "Done", "Skipped"];
const ACTION_EFFORT_OPTIONS: ActionEffort[] = ["Small", "Medium", "Big"];
const ENERGY_OPTIONS: EnergyFit[] = ["Low", "Medium", "High"];
const MEASUREMENT_OPTIONS: MeasurementSystem[] = ["Metric", "Imperial"];
const GOAL_PROGRESS_OPTIONS: GoalProgressMode[] = [
  "Percentage Progress",
  "Metric Target",
  "Milestone Progress",
  "Momentum / Confidence"
];
const GOAL_STATUS_OPTIONS: Goal["status"][] = ["Active", "Paused", "Completed"];
const REVIEW_CADENCE_OPTIONS: NonNullable<Goal["reviewCadence"]>[] = ["Weekly", "Biweekly", "Monthly", "Quarterly"];
const ACTION_TYPE_OPTIONS: LifeAction["type"][] = ["One-Time", "Repeating", "Project Step"];

export function LifeMaxingApp() {
  const [state, setState] = useState<StoredAppState>(emptyStoredState());
  const [ready, setReady] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [screen, setScreen] = useState<Screen>({ type: "tab", tab: "dashboard" });
  const [uidUser, setUidUser] = useState<string | null>(null);
  const [authDisplayName, setAuthDisplayName] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [goalFilter, setGoalFilter] = useState<GoalListFilter>("Active");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState<ActionStatus | null>(null);
  const [selectedEffort, setSelectedEffort] = useState<ActionEffort | null>(null);
  const [selectedDeadline, setSelectedDeadline] = useState<DeadlineFilter>("All Deadlines");
  const [selectedGoalID, setSelectedGoalID] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadStoredState();
    setState(loaded);
    setScreen({ type: "tab", tab: loaded.selectedTab });
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) {
      return;
    }
    persistStoredState(state);
    if (uidUser) {
      saveCloudState(uidUser, state).catch(() => {});
    }
  }, [ready, state, uidUser]);

  useEffect(
    () =>
      onUserChange(async (user) => {
        setUidUser(user?.uid ?? null);
        setAuthDisplayName(user?.displayName ?? null);
        setAuthEmail(user?.email ?? null);
        if (!user?.uid) {
          return;
        }
        const cloud = await loadCloudState(user.uid);
        if (cloud) {
          setState(cloud);
          setScreen({ type: "tab", tab: cloud.selectedTab });
        }
      }),
    []
  );

  const derived = useMemo(() => deriveState(state), [state]);
  const focusGoals = derived.activeGoals.slice(0, 3);
  const recommendations = useMemo(() => recommendedActions(state), [state]);
  const currentTab = screen.type === "tab" ? screen.tab : state.selectedTab;
  const filteredGoals = useMemo(() => {
    if (goalFilter === "All") {
      return derived.goalChoices;
    }
    return state.goals.filter((goal) => goal.status === goalFilter);
  }, [derived.goalChoices, goalFilter, state.goals]);
  const filteredActions = useMemo(() => {
    return [...state.actions]
      .filter((action) => {
        if (selectedCategory !== "All" && action.category !== selectedCategory) {
          return false;
        }
        if (selectedStatus && action.status !== selectedStatus) {
          return false;
        }
        if (selectedEffort && action.effort !== selectedEffort) {
          return false;
        }
        if (selectedGoalID && action.linkedGoalID !== selectedGoalID) {
          return false;
        }

        const deadlineDelta = actionDaysUntilDeadline(action);
        switch (selectedDeadline) {
          case "All Deadlines":
            return true;
          case "Due Soon":
            return deadlineDelta !== null && deadlineDelta >= 0 && deadlineDelta <= 3;
          case "Overdue":
            return deadlineDelta !== null && deadlineDelta < 0;
          case "No Deadline":
            return action.deadline === null;
        }
      })
      .sort((left, right) => {
        const leftOrder = left.status === "Doing" ? 0 : left.status === "To Do" ? 1 : left.status === "Done" ? 2 : 3;
        const rightOrder = right.status === "Doing" ? 0 : right.status === "To Do" ? 1 : right.status === "Done" ? 2 : 3;
        if (leftOrder !== rightOrder) {
          return leftOrder - rightOrder;
        }
        return (toDate(left.deadline)?.getTime() ?? Number.POSITIVE_INFINITY) - (toDate(right.deadline)?.getTime() ?? Number.POSITIVE_INFINITY);
      });
  }, [selectedCategory, selectedDeadline, selectedEffort, selectedGoalID, selectedStatus, state.actions]);

  function updateState(updater: (value: StoredAppState) => StoredAppState) {
    setState((current) => updater(current));
  }

  function openTab(tab: AppTab) {
    setState((current) => ({ ...current, selectedTab: tab }));
    setScreen({ type: "tab", tab });
  }

  const rootView =
    screen.type === "goal-detail" ? (
      <GoalDetailScreen
        goal={goalFor(state, screen.goalID)}
        actions={state.actions.filter((action) => action.linkedGoalID === screen.goalID)}
        onBack={() => setScreen({ type: "tab", tab: "goals" })}
        onOpenAddAction={(goalID, category) => setOverlay({ type: "add-action", goalID, category })}
        state={state}
        updateState={updateState}
      />
    ) : (
      <div className="space-y-0">
        <div className="px-5 pb-32 pt-3">
          {currentTab === "dashboard" && (
            <SummaryScreen
              state={state}
              derived={derived}
              focusGoals={focusGoals}
              recommendations={recommendations}
              onOpenGoal={(goalID) => setScreen({ type: "goal-detail", goalID })}
              onOpenAccount={() => setOverlay({ type: "account" })}
              onOpenTab={openTab}
              updateState={updateState}
            />
          )}
          {currentTab === "goals" && (
            <GoalsScreen
              goals={filteredGoals}
              filter={goalFilter}
              onFilterChange={setGoalFilter}
              onOpenAddGoal={() => setOverlay({ type: "add-goal" })}
              onOpenGoal={(goalID) => setScreen({ type: "goal-detail", goalID })}
            />
          )}
          {currentTab === "actions" && (
            <ActionsScreen
              state={state}
              derived={derived}
              actions={filteredActions}
              selectedCategory={selectedCategory}
              selectedStatus={selectedStatus}
              selectedEffort={selectedEffort}
              selectedDeadline={selectedDeadline}
              selectedGoalID={selectedGoalID}
              onCategoryChange={setSelectedCategory}
              onStatusChange={setSelectedStatus}
              onEffortChange={setSelectedEffort}
              onDeadlineChange={setSelectedDeadline}
              onGoalChange={setSelectedGoalID}
              onOpenAddAction={() => setOverlay({ type: "add-action", goalID: null, category: "" })}
              updateState={updateState}
            />
          )}
          {currentTab === "review" && (
            <ReviewScreen
              state={state}
              derived={derived}
              updateState={updateState}
            />
          )}
          {currentTab === "settings" && (
            <ProfileScreen
              state={state}
              derived={derived}
              uidUser={uidUser}
              onOpenOverlay={setOverlay}
              updateState={updateState}
            />
          )}
        </div>
        <TabBar currentTab={currentTab} onSelect={openTab} />
      </div>
    );

  return (
    <main className="min-h-screen bg-background text-white">
      <div className="mx-auto min-h-screen w-full max-w-md bg-background shadow-glow md:my-0 md:min-h-screen">
        {rootView}
      </div>
      {overlay?.type === "account" && (
        <AccountModal
          state={state}
          derived={derived}
          uidUser={uidUser}
          authDisplayName={authDisplayName}
          authEmail={authEmail}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay?.type === "add-goal" && (
        <AddGoalModal
          onClose={() => setOverlay(null)}
          onSave={(draft) => {
            updateState((current) => addGoal(current, draft));
            setOverlay(null);
          }}
        />
      )}
      {overlay?.type === "add-action" && (
        <AddActionModal
          state={state}
          goalID={overlay.goalID}
          category={overlay.category}
          onClose={() => setOverlay(null)}
          onSave={(draft) => {
            updateState((current) => addAction(current, draft));
            setOverlay(null);
          }}
        />
      )}
      {overlay?.type === "notifications" && (
        <SettingsModal title="Notifications" onClose={() => setOverlay(null)}>
          <div className="space-y-4">
            <ToggleRow
              title="Allow notifications"
              checked={state.profile.notificationsEnabled}
              onChange={(checked) => updateState((current) => setNotificationsEnabled(current, checked))}
            />
            <ToggleRow
              title="Workout reminders"
              checked={state.profile.workoutRemindersEnabled}
              onChange={(checked) => updateState((current) => setWorkoutRemindersEnabled(current, checked))}
            />
            <ToggleRow
              title="Weekly digest"
              checked={state.profile.weeklyDigestEnabled}
              onChange={(checked) => updateState((current) => setWeeklyDigestEnabled(current, checked))}
            />
          </div>
        </SettingsModal>
      )}
      {overlay?.type === "health" && (
        <SettingsModal title="Health Details" onClose={() => setOverlay(null)}>
          <div className="space-y-5">
            <StepperRow
              label={`Daily move goal: ${state.profile.dailyMoveGoal}`}
              value={state.profile.dailyMoveGoal}
              min={1}
              max={12}
              onChange={(value) =>
                updateState((current) => ({
                  ...current,
                  profile: { ...current.profile, dailyMoveGoal: value }
                }))
              }
            />
            <ToggleRow
              title="Share activity"
              checked={state.profile.sharingEnabled}
              onChange={(checked) =>
                updateState((current) => ({
                  ...current,
                  profile: { ...current.profile, sharingEnabled: checked }
                }))
              }
            />
          </div>
        </SettingsModal>
      )}
      {overlay?.type === "units" && (
        <SettingsModal title="Units" onClose={() => setOverlay(null)}>
          <div className="overflow-hidden rounded-panel border border-border bg-surface">
            {MEASUREMENT_OPTIONS.map((option) => (
              <button
                key={option}
                className="flex w-full items-center justify-between border-b border-border px-5 py-4 text-left last:border-b-0"
                onClick={() =>
                  updateState((current) => ({
                    ...current,
                    profile: { ...current.profile, measurementSystem: option }
                  }))
                }
              >
                <span>{option}</span>
                {state.profile.measurementSystem === option ? <Check className="h-4 w-4 text-primary" /> : null}
              </button>
            ))}
          </div>
        </SettingsModal>
      )}
      {overlay?.type === "energy" && (
        <SettingsModal title="Energy" onClose={() => setOverlay(null)}>
          <div className="space-y-5">
            <p className="text-sm text-muted">Recommendation scoring shifts with your actual bandwidth.</p>
            <SegmentedPicker
              value={state.preferredEnergy}
              options={ENERGY_OPTIONS}
              onChange={(value) => updateState((current) => ({ ...current, preferredEnergy: value }))}
            />
          </div>
        </SettingsModal>
      )}
    </main>
  );
}

function SummaryScreen({
  state,
  derived,
  focusGoals,
  recommendations,
  onOpenGoal,
  onOpenAccount,
  onOpenTab,
  updateState
}: {
  state: StoredAppState;
  derived: ReturnType<typeof deriveState>;
  focusGoals: Goal[];
  recommendations: ReturnType<typeof recommendedActions>;
  onOpenGoal: (goalID: string) => void;
  onOpenAccount: () => void;
  onOpenTab: (tab: AppTab) => void;
  updateState: (updater: (value: StoredAppState) => StoredAppState) => void;
}) {
  return (
    <div className="space-y-7">
      <header className="flex items-start justify-between gap-4 pt-1">
        <div className="space-y-1">
          <h1 className="text-[2rem] font-bold tracking-tight">Summary</h1>
          <p className="text-xs text-muted">{derived.todayHeadline}</p>
        </div>
        <button onClick={onOpenAccount}>
          <ProfileAvatar initials={derived.profileInitials} tint={state.profile.avatarTintHex} />
        </button>
      </header>

      {state.goals.length === 0 && state.actions.length === 0 ? (
        <GradientPanel className="space-y-4 p-6">
          <h2 className="text-[2rem] font-bold leading-none">Start Your System</h2>
          <p className="text-sm text-muted">
            Add your first goal and action. Everything you enter now is saved locally on this device.
          </p>
          <div className="space-y-3">
            <button className="primary-button w-full" onClick={() => onOpenTab("goals")}>
              Create a Goal
            </button>
            <button className="secondary-button w-full" onClick={() => onOpenTab("actions")}>
              Add an Action
            </button>
          </div>
        </GradientPanel>
      ) : (
        <>
          <GradientPanel className="space-y-5 p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="flex-1 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Active Energy</p>
                <h2 className="text-[2.15rem] font-bold leading-[1.05] tracking-tight">
                  Keep today light,
                  <br />
                  keep it moving.
                </h2>
                <p className="max-w-[16rem] text-sm text-muted">
                  Your summary shows what is in motion, what needs one push, and what can wait.
                </p>
              </div>
              <MomentumRing score={derived.momentumScore} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <StatCard value={`${derived.actionsCompletedThisWeek}`} label="Move" />
              <StatCard value={`${Math.round(derived.completionRateThisWeek * 100)}%`} label="Close" />
              <StatCard value={`${derived.workoutEquivalentMinutes}`} label="Minutes" />
            </div>
          </GradientPanel>

          <section className="space-y-4">
            <SectionHeader title="Today" detail="Three deliberate slots. Nothing else competes here." />
            <div className="space-y-3">
              {(["main", "small", "enjoyment"] as DailyTriadSlot[]).map((slot) => (
                <TriadSlotCard
                  key={slot}
                  slot={slot}
                  action={triadAction(state, slot)}
                  candidates={triadCandidates(state, slot)}
                  onClear={() => updateState((current) => setTriad(current, slot, null))}
                  onSelect={(actionID) => updateState((current) => setTriad(current, slot, actionID))}
                />
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <SectionHeader title="Focus" detail="Active goals and the cleanest next action for each." />
              <button className="text-xs font-semibold text-primary" onClick={() => onOpenTab("goals")}>All Goals</button>
            </div>
            <div className="space-y-3">
              {focusGoals.map((goal) => (
                <GoalDashboardCard
                  key={goal.id}
                  goal={goal}
                  nextAction={nextActionForGoal(state, goal)}
                  onOpenGoal={() => onOpenGoal(goal.id)}
                  updateState={updateState}
                />
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <SectionHeader title="Activity" detail={derived.weeklyReviewSummary} />
            <div className="flex snap-x gap-3 overflow-x-auto pb-1">
              {recommendations.map((recommendation) => (
                <RecommendationCard key={recommendation.id} recommendation={recommendation} updateState={updateState} />
              ))}
              {derived.neglectedGoals[0] ? (
                <NeglectedGoalCard
                  goal={derived.neglectedGoals[0]}
                  onRevive={() => updateState((current) => reviveGoal(current, derived.neglectedGoals[0].id))}
                />
              ) : null}
            </div>
          </section>

          <section className="space-y-4">
            <SectionHeader title="Recent Wins" detail="A short log, not a scrapbook." />
            <SurfaceCard className="divide-y divide-border overflow-hidden p-0">
              {derived.winLog.map((win, index) => (
                <div key={win.id} className="flex items-start gap-3 px-5 py-4">
                  <div className={cn("mt-1.5 h-2 w-2 rounded-full", index === 0 ? "bg-primary" : "bg-white/30")} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{win.title}</p>
                    <p className="text-sm text-muted">{winSubtitle(win)}</p>
                  </div>
                </div>
              ))}
            </SurfaceCard>
          </section>
        </>
      )}
    </div>
  );
}

function GoalsScreen({
  goals,
  filter,
  onFilterChange,
  onOpenAddGoal,
  onOpenGoal
}: {
  goals: Goal[];
  filter: GoalListFilter;
  onFilterChange: (value: GoalListFilter) => void;
  onOpenAddGoal: () => void;
  onOpenGoal: (goalID: string) => void;
}) {
  return (
    <div className="space-y-5">
      <ScreenHeader
        title="Goals"
        detail="A cleaner list of active pursuits, their pace, and the next move."
        trailing={<IconButton icon={<Plus className="h-4 w-4" />} onClick={onOpenAddGoal} />}
      />
      <SegmentedPicker value={filter} options={GOAL_FILTERS} onChange={onFilterChange} />
      {goals.length === 0 ? (
        <EmptyCollectionCard
          title="No Goals Yet"
          detail="Create your first goal to populate the dashboard and review screens."
        />
      ) : (
        <div className="space-y-3">
          {goals.map((goal) => (
            <button key={goal.id} className="block w-full text-left" onClick={() => onOpenGoal(goal.id)}>
              <GoalSummaryCard goal={goal} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function GoalDetailScreen({
  goal,
  actions,
  onBack,
  onOpenAddAction,
  state,
  updateState
}: {
  goal: Goal | null;
  actions: LifeAction[];
  onBack: () => void;
  onOpenAddAction: (goalID: string, category: string) => void;
  state: StoredAppState;
  updateState: (updater: (value: StoredAppState) => StoredAppState) => void;
}) {
  if (!goal) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6 text-muted">Goal not found.</div>
    );
  }

  const orderedActions = [...actions].sort((left, right) => {
    const leftOrder = left.status === "Doing" ? 0 : left.status === "To Do" ? 1 : left.status === "Done" ? 2 : 3;
    const rightOrder = right.status === "Doing" ? 0 : right.status === "To Do" ? 1 : right.status === "Done" ? 2 : 3;
    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder;
    }
    return (toDate(left.deadline)?.getTime() ?? Number.POSITIVE_INFINITY) - (toDate(right.deadline)?.getTime() ?? Number.POSITIVE_INFINITY);
  });

  return (
    <div className="px-5 pb-24 pt-3">
      <div className="mb-5 flex items-center justify-between">
        <button className="flex items-center gap-2 text-sm text-muted" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Goals
        </button>
        <IconButton icon={<Plus className="h-4 w-4" />} onClick={() => onOpenAddAction(goal.id, goal.category)} />
      </div>
      <div className="space-y-5">
        <GoalHeroCard goal={goal} />
        <GradientPanel className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold">Timeline</h3>
            <TimelineBadge health={timelineHealth(goal)} />
          </div>
          <p className="text-sm text-muted">
            {formatMonthDay(goal.startDate)} to {formatMonthDay(goal.targetDate)}
          </p>
          <div className="relative h-3 overflow-hidden rounded-full bg-white/10">
            <div className="absolute inset-y-0 left-0 rounded-full bg-white/20" style={{ width: `${expectedProgress(goal) * 100}%` }} />
            <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${progressValue(goal) * 100}%` }} />
          </div>
          <p className="text-sm text-muted">{paceMessage(goal)}</p>
        </GradientPanel>

        <section className="space-y-3">
          <h3 className="text-xl font-bold">Next Action</h3>
          {nextActionForGoal(state, goal) ? (
            <ActionRow action={nextActionForGoal(state, goal)!} compact={false} updateState={updateState} state={state} />
          ) : (
            <SurfaceCard className="p-4 text-sm text-muted">No pending action yet. Add one while the goal is fresh.</SurfaceCard>
          )}
        </section>

        <section className="space-y-4">
          <h3 className="text-xl font-bold">Actions</h3>
          <ActionSection title="Doing" actions={orderedActions.filter((action) => action.status === "Doing")} state={state} updateState={updateState} />
          <ActionSection title="To Do" actions={orderedActions.filter((action) => action.status === "To Do")} state={state} updateState={updateState} />
          <ActionSection title="Done" actions={orderedActions.filter((action) => action.status === "Done")} state={state} updateState={updateState} />
          <ActionSection title="Skipped" actions={orderedActions.filter((action) => action.status === "Skipped")} state={state} updateState={updateState} />
        </section>
      </div>
    </div>
  );
}

function ActionsScreen({
  state,
  derived,
  actions,
  selectedCategory,
  selectedStatus,
  selectedEffort,
  selectedDeadline,
  selectedGoalID,
  onCategoryChange,
  onStatusChange,
  onEffortChange,
  onDeadlineChange,
  onGoalChange,
  onOpenAddAction,
  updateState
}: {
  state: StoredAppState;
  derived: ReturnType<typeof deriveState>;
  actions: LifeAction[];
  selectedCategory: string;
  selectedStatus: ActionStatus | null;
  selectedEffort: ActionEffort | null;
  selectedDeadline: DeadlineFilter;
  selectedGoalID: string | null;
  onCategoryChange: (value: string) => void;
  onStatusChange: (value: ActionStatus | null) => void;
  onEffortChange: (value: ActionEffort | null) => void;
  onDeadlineChange: (value: DeadlineFilter) => void;
  onGoalChange: (value: string | null) => void;
  onOpenAddAction: () => void;
  updateState: (updater: (value: StoredAppState) => StoredAppState) => void;
}) {
  return (
    <div className="space-y-5">
      <ScreenHeader
        title="Actions"
        detail="Filterable next moves, in motion items, and closed loops."
        trailing={<IconButton icon={<Plus className="h-4 w-4" />} onClick={onOpenAddAction} />}
      />
      <div className="flex gap-2 overflow-x-auto pb-1">
        <MenuChip
          label={selectedCategory === "All" ? "Category" : selectedCategory}
          options={["All", ...derived.allActionCategories]}
          onSelect={(value) => onCategoryChange(value)}
        />
        <MenuChip
          label={selectedStatus ?? "Status"}
          options={["Any", ...ACTION_STATUS_OPTIONS]}
          onSelect={(value) => onStatusChange(value === "Any" ? null : (value as ActionStatus))}
        />
        <MenuChip
          label={selectedEffort ?? "Effort"}
          options={["Any", ...ACTION_EFFORT_OPTIONS]}
          onSelect={(value) => onEffortChange(value === "Any" ? null : (value as ActionEffort))}
        />
        <MenuChip label={selectedDeadline} options={DEADLINE_FILTER_OPTIONS} onSelect={(value) => onDeadlineChange(value as DeadlineFilter)} />
        <MenuChip
          label={selectedGoalID ? goalFor(state, selectedGoalID)?.title ?? "Goal" : "Goal"}
          options={["All Goals", ...derived.goalChoices.map((goal) => goal.title)]}
          onSelect={(value) => {
            if (value === "All Goals") {
              onGoalChange(null);
              return;
            }
            const goal = derived.goalChoices.find((item) => item.title === value);
            onGoalChange(goal?.id ?? null);
          }}
        />
      </div>
      {actions.length === 0 ? (
        <EmptyCollectionCard
          title="No Actions Yet"
          detail="Create actions to start seeing recommendations, streaks, and review summaries."
        />
      ) : (
        <div className="space-y-5">
          <ActionSection title="In Motion" actions={actions.filter((action) => action.status === "Doing")} state={state} updateState={updateState} />
          <ActionSection title="Next Moves" actions={actions.filter((action) => action.status === "To Do")} state={state} updateState={updateState} />
          <ActionSection
            title="Closed Loop"
            actions={actions.filter((action) => action.status === "Done" || action.status === "Skipped")}
            state={state}
            updateState={updateState}
          />
        </div>
      )}
    </div>
  );
}

function ReviewScreen({
  state,
  derived,
  updateState
}: {
  state: StoredAppState;
  derived: ReturnType<typeof deriveState>;
  updateState: (updater: (value: StoredAppState) => StoredAppState) => void;
}) {
  if (state.goals.length === 0) {
    return (
      <div className="space-y-5">
        <ScreenHeader title="Review" detail="" />
        <EmptyCollectionCard
          title="Nothing To Review Yet"
          detail="Once you add goals and complete actions, weekly trends and priorities will show up here."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <ScreenHeader title="Review" detail="" />
      <GradientPanel className="space-y-4 p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">This week</p>
        <h2 className="text-xl font-bold">{derived.weeklyReviewSummary}</h2>
        <div className="grid grid-cols-3 gap-3">
          <StatCard value={`${derived.actionsCompletedThisWeek}`} label="Wins" />
          <StatCard value={`${derived.streakDays}d`} label="Streak" />
          <StatCard value={`${derived.stalledGoals.length}`} label="Stalled" />
        </div>
      </GradientPanel>

      <section className="space-y-3">
        <h3 className="text-xl font-bold">Accomplishments</h3>
        {derived.winLog.slice(0, 5).map((win) => (
          <GradientPanel key={win.id} className="space-y-1 p-4">
            <p className="font-semibold">{win.title}</p>
            <p className="text-sm text-muted">{winSubtitle(win)}</p>
          </GradientPanel>
        ))}
      </section>

      <section className="space-y-3">
        <h3 className="text-xl font-bold">What stalled</h3>
        {derived.stalledGoals.length === 0 ? (
          <SurfaceCard className="p-4 text-sm text-muted">Nothing is quietly dying right now.</SurfaceCard>
        ) : (
          derived.stalledGoals.slice(0, 3).map((goal) => (
            <GradientPanel key={goal.id} className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-4">
                <p className="font-semibold">{goal.title}</p>
                <TimelineBadge health={timelineHealth(goal)} />
              </div>
              <p className="text-sm text-muted">{daysSinceLastAction(goal)} days since movement.</p>
            </GradientPanel>
          ))
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold">Priorities for next week</h3>
          <p className="text-xs font-semibold text-primary">{state.priorityGoalIDs.length}/3</p>
        </div>
        <p className="text-sm text-muted">Choose a small set so the week stays sharp.</p>
        {derived.activeGoals.map((goal) => {
          const selected = state.priorityGoalIDs.includes(goal.id);
          return (
            <button
              key={goal.id}
              className="block w-full text-left"
              onClick={() => updateState((current) => togglePriority(current, goal.id))}
            >
              <GradientPanel className="flex items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{goal.title}</p>
                  <p className="text-sm text-muted">{goal.successDefinition}</p>
                </div>
                {selected ? <CheckCircle2 className="h-5 w-5 text-primary" /> : <Circle className="h-5 w-5 text-muted" />}
              </GradientPanel>
            </button>
          );
        })}
      </section>

      <section className="space-y-3">
        <h3 className="text-xl font-bold">Automation</h3>
        <p className="text-sm text-muted">
          The interface stays minimal because reminders, calendar blocks, recurring actions, and weekly summaries can run in the background.
        </p>
        <GradientPanel className="space-y-3 p-4">
          <AutomationLine title="Reminders" enabled={state.automationSettings.remindersEnabled} />
          <AutomationLine title="Calendar blocks" enabled={state.automationSettings.calendarBlocksEnabled} />
          <AutomationLine title="Recurring suggestions" enabled={state.automationSettings.recurringActionSuggestionsEnabled} />
          <AutomationLine title="Weekly summary" enabled={state.automationSettings.weeklySummaryEnabled} />
        </GradientPanel>
      </section>
    </div>
  );
}

function ProfileScreen({
  state,
  derived,
  uidUser,
  onOpenOverlay,
  updateState
}: {
  state: StoredAppState;
  derived: ReturnType<typeof deriveState>;
  uidUser: string | null;
  onOpenOverlay: (overlay: Overlay) => void;
  updateState: (updater: (value: StoredAppState) => StoredAppState) => void;
}) {
  return (
    <div className="space-y-5">
      <ScreenHeader title="Profile" detail="" />
      <button className="block w-full text-left" onClick={() => onOpenOverlay({ type: "account" })}>
        <GradientPanel className="flex items-center gap-4 p-5">
          <ProfileAvatar initials={derived.profileInitials} tint={state.profile.avatarTintHex} size={52} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{state.profile.displayName}</p>
            <p className="text-sm text-muted">{state.profile.email}</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted" />
        </GradientPanel>
      </button>

      <section className="space-y-3">
        <h3 className="text-xl font-bold">Preferences</h3>
        <GradientPanel className="overflow-hidden p-0">
          <SettingsLinkRow title="Notifications" value={state.profile.notificationsEnabled ? "On" : "Off"} onClick={() => onOpenOverlay({ type: "notifications" })} />
          <SettingsLinkRow title="Health Details" value={`${state.profile.dailyMoveGoal} daily wins`} onClick={() => onOpenOverlay({ type: "health" })} />
          <SettingsLinkRow title="Units of Measure" value={state.profile.measurementSystem} onClick={() => onOpenOverlay({ type: "units" })} />
          <SettingsLinkRow title="Energy Mode" value={state.preferredEnergy} onClick={() => onOpenOverlay({ type: "energy" })} />
        </GradientPanel>
      </section>

      <section className="space-y-3">
        <h3 className="text-xl font-bold">Automations</h3>
        <GradientPanel className="space-y-4 p-5">
          <ToggleRow
            title="Reminder nudges"
            checked={state.automationSettings.remindersEnabled}
            onChange={(checked) =>
              updateState((current) => ({
                ...current,
                automationSettings: { ...current.automationSettings, remindersEnabled: checked }
              }))
            }
          />
          <ToggleRow
            title="Calendar blocks"
            checked={state.automationSettings.calendarBlocksEnabled}
            onChange={(checked) =>
              updateState((current) => ({
                ...current,
                automationSettings: { ...current.automationSettings, calendarBlocksEnabled: checked }
              }))
            }
          />
          <ToggleRow
            title="Recurring suggestions"
            checked={state.automationSettings.recurringActionSuggestionsEnabled}
            onChange={(checked) =>
              updateState((current) => ({
                ...current,
                automationSettings: { ...current.automationSettings, recurringActionSuggestionsEnabled: checked }
              }))
            }
          />
          <ToggleRow
            title="Weekly summary"
            checked={state.automationSettings.weeklySummaryEnabled}
            onChange={(checked) =>
              updateState((current) => ({
                ...current,
                automationSettings: { ...current.automationSettings, weeklySummaryEnabled: checked }
              }))
            }
          />
        </GradientPanel>
      </section>

      <section className="space-y-3">
        <h3 className="text-xl font-bold">Privacy</h3>
        <GradientPanel className="space-y-3 p-5">
          <ToggleRow
            title="Share activity with friends"
            checked={state.profile.sharingEnabled}
            onChange={(checked) =>
              updateState((current) => ({
                ...current,
                profile: { ...current.profile, sharingEnabled: checked }
              }))
            }
          />
          <p className="text-xs text-muted">
            All data remains local to this test app. The dummy seed data is editable and safe to reset.
          </p>
          {firebaseEnabled ? (
            <div className="flex gap-2">
              {uidUser ? (
                <button className="secondary-button flex-1 py-2 text-sm" onClick={() => signOutGoogle()}>
                  Sign out
                </button>
              ) : (
                <button className="secondary-button flex-1 py-2 text-sm" onClick={() => signInGoogle()}>
                  Google login
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted">Firebase is optional and disabled unless the public env vars are present.</p>
          )}
        </GradientPanel>
      </section>
    </div>
  );
}

function GoalDashboardCard({
  goal,
  nextAction,
  onOpenGoal,
  updateState
}: {
  goal: Goal;
  nextAction: LifeAction | null;
  onOpenGoal: () => void;
  updateState: (updater: (value: StoredAppState) => StoredAppState) => void;
}) {
  const style = categoryStyle(goal.category);
  return (
    <GradientPanel className="space-y-4 p-4">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-base font-semibold">{goal.title}</p>
          <div className="flex flex-wrap gap-2">
            <CategoryBadge category={goal.category} />
            <TimelineBadge health={timelineHealth(goal)} />
          </div>
        </div>
        {goal.progressMode === "Momentum / Confidence" ? (
          <p className={cn("text-xs font-bold", style.tint)}>{progressBadge(goal)}</p>
        ) : (
          <ProgressRing progress={progressValue(goal)} label={progressBadge(goal)} small />
        )}
      </div>
      <p className="text-sm font-semibold text-white/85">{progressHeadline(goal)}</p>
      {goal.progressMode === "Momentum / Confidence" ? (
        <MomentumBar progress={goal.momentum} confidence={goal.confidence} />
      ) : null}
      <p className="text-xs text-muted">Last moved {daysSinceLastAction(goal)}d ago</p>
      {nextAction ? (
        <InsetCard className="space-y-3">
          <p className="text-xs font-semibold text-muted">Next</p>
          <p className="text-sm font-semibold">{nextAction.title}</p>
          <div className="flex items-center gap-2">
            {nextAction.status === "Doing" ? (
              <button className="primary-button px-4 py-2 text-sm" onClick={() => updateState((current) => completeAction(current, nextAction.id))}>
                Complete
              </button>
            ) : (
              <button className="secondary-button border-primary/30 px-4 py-2 text-sm text-primary" onClick={() => updateState((current) => startAction(current, nextAction.id))}>
                Start
              </button>
            )}
            <button className="secondary-button px-3 py-2" onClick={onOpenGoal}>
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </InsetCard>
      ) : null}
    </GradientPanel>
  );
}

function RecommendationCard({
  recommendation,
  updateState
}: {
  recommendation: ReturnType<typeof recommendedActions>[number];
  updateState: (updater: (value: StoredAppState) => StoredAppState) => void;
}) {
  return (
    <GradientPanel className="w-[292px] shrink-0 snap-start space-y-3 p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{recommendation.action.title}</p>
          <p className="text-sm text-muted">{recommendation.goal.title}</p>
        </div>
        <CategoryBadge category={recommendation.goal.category} />
      </div>
      <div className="flex flex-wrap gap-2">
        <ActionMetaPill label={recommendation.action.effort} strong />
        <ActionMetaPill label={`${recommendation.action.energyFit} Energy`} />
        {recommendation.action.deadline ? <ActionMetaPill label={formatMonthDay(recommendation.action.deadline)} warning /> : null}
      </div>
      {recommendation.reasons.length > 0 ? <p className="text-xs text-muted">{recommendation.reasons.join(" • ")}</p> : null}
      <div className="flex gap-2">
        <button
          className="primary-button px-4 py-2 text-sm"
          onClick={() =>
            updateState((current) =>
              recommendation.action.status === "Doing"
                ? completeAction(current, recommendation.action.id)
                : startAction(current, recommendation.action.id)
            )
          }
        >
          {recommendation.action.status === "Doing" ? "Complete" : "Start"}
        </button>
        {recommendation.action.status !== "Doing" ? (
          <button className="secondary-button px-4 py-2 text-sm" onClick={() => updateState((current) => completeAction(current, recommendation.action.id))}>
            Done
          </button>
        ) : null}
      </div>
    </GradientPanel>
  );
}

function NeglectedGoalCard({ goal, onRevive }: { goal: Goal; onRevive: () => void }) {
  const icon = IconForCategory(goal.category);
  return (
    <GradientPanel className="w-[292px] shrink-0 snap-start space-y-4 p-4">
      <div className="flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">{icon}</div>
        <p className="text-xs font-semibold text-white/70">Quiet</p>
      </div>
      <div className="space-y-1">
        <p className="font-semibold">{goal.title}</p>
        <p className="text-sm text-muted">{daysSinceLastAction(goal)} days since last action</p>
      </div>
      <button className="primary-button w-full py-2 text-sm" onClick={onRevive}>
        Revive Goal
      </button>
    </GradientPanel>
  );
}

function TriadSlotCard({
  slot,
  action,
  candidates,
  onClear,
  onSelect
}: {
  slot: DailyTriadSlot;
  action: LifeAction | null;
  candidates: LifeAction[];
  onClear: () => void;
  onSelect: (actionID: string) => void;
}) {
  return (
    <GradientPanel className="flex items-start gap-4 p-4">
      <div className={cn("flex h-10 w-10 items-center justify-center rounded-full bg-white/10", slot === "main" ? "text-primary" : "text-white")}>
        {slot === "main" ? <Flag className="h-4 w-4" /> : slot === "small" ? <CheckCircle2 className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className={cn("text-xs font-semibold", slot === "main" ? "text-primary" : "text-white/80")}>{DAILY_TRIAD_TITLES[slot]}</p>
        <p className="font-semibold">{action ? action.title : "Optional"}</p>
        <p className="text-sm text-muted">
          {action
            ? action.status === "Doing"
              ? "Already started"
              : "Tap the menu if today needs a different move."
            : "No action selected yet."}
        </p>
      </div>
      <details className="relative">
        <summary className="list-none cursor-pointer rounded-full p-1 text-muted">
          <Ellipsis className="h-5 w-5" />
        </summary>
        <div className="absolute right-0 z-20 mt-2 w-56 rounded-2xl border border-border bg-surface p-2 shadow-glow">
          <button className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-white/5" onClick={onClear}>
            Clear
          </button>
          {candidates.map((candidate) => (
            <button key={candidate.id} className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-white/5" onClick={() => onSelect(candidate.id)}>
              {candidate.title}
            </button>
          ))}
        </div>
      </details>
    </GradientPanel>
  );
}

function GoalSummaryCard({ goal }: { goal: Goal }) {
  return (
    <GradientPanel className="space-y-4 p-4">
      <div className="flex items-center justify-between gap-4">
        <CategoryBadge category={goal.category} />
        <TimelineBadge health={timelineHealth(goal)} />
      </div>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-semibold">{goal.title}</p>
          <p className="text-sm text-muted">{goal.details}</p>
        </div>
        {goal.progressMode === "Momentum / Confidence" ? (
          <div className="space-y-1 text-right">
            <p className="font-semibold">{progressHeadline(goal)}</p>
            <p className="text-xs text-muted">{progressDetail(goal)}</p>
          </div>
        ) : (
          <ProgressRing progress={progressValue(goal)} label={progressBadge(goal)} />
        )}
      </div>
      {goal.progressMode === "Momentum / Confidence" ? <MomentumBar progress={goal.momentum} confidence={goal.confidence} /> : null}
      <p className="text-sm text-white/85">Done means: {goal.successDefinition}</p>
      {goal.tags.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {goal.tags.map((tag) => (
            <span key={tag} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/85">
              {tag}
            </span>
          ))}
        </div>
      ) : null}
    </GradientPanel>
  );
}

function GoalHeroCard({ goal }: { goal: Goal }) {
  return (
    <GradientPanel className="space-y-4 p-5">
      <div className="flex items-center justify-between">
        <CategoryBadge category={goal.category} />
        <p className="text-xs font-semibold text-muted">{goal.status}</p>
      </div>
      <div className="flex items-center gap-4">
        {goal.progressMode === "Momentum / Confidence" ? (
          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-[1.75rem] font-bold tracking-tight">{progressHeadline(goal)}</p>
            <MomentumBar progress={goal.momentum} confidence={goal.confidence} />
          </div>
        ) : (
          <>
            <ProgressRing progress={progressValue(goal)} label={progressBadge(goal)} large />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[1.75rem] font-bold tracking-tight">{progressHeadline(goal)}</p>
              <p className="text-sm text-muted">{progressDetail(goal)}</p>
              {goal.reviewCadence ? <p className="text-xs text-muted">Review cadence: {goal.reviewCadence}</p> : null}
            </div>
          </>
        )}
      </div>
      <p className="text-sm text-white/85">{goal.successDefinition}</p>
    </GradientPanel>
  );
}

function ActionSection({
  title,
  actions,
  state,
  updateState
}: {
  title: string;
  actions: LifeAction[];
  state: StoredAppState;
  updateState: (updater: (value: StoredAppState) => StoredAppState) => void;
}) {
  if (actions.length === 0) {
    return null;
  }
  return (
    <section className="space-y-3">
      <h4 className="text-lg font-semibold">{title}</h4>
      {actions.map((action) => (
        <ActionRow key={action.id} action={action} compact={false} state={state} updateState={updateState} />
      ))}
    </section>
  );
}

function ActionRow({
  action,
  compact,
  state,
  updateState
}: {
  action: LifeAction;
  compact: boolean;
  state: StoredAppState;
  updateState: (updater: (value: StoredAppState) => StoredAppState) => void;
}) {
  const goal = goalFor(state, action.linkedGoalID);
  const deadlineDelta = actionDaysUntilDeadline(action);
  return (
    <GradientPanel className="space-y-3 p-4">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-semibold">{action.title}</p>
          <p className="text-sm text-muted">{goal?.title ?? action.category}</p>
        </div>
        {action.deadline ? (
          <p className={cn("text-xs font-semibold", deadlineDelta !== null && deadlineDelta < 0 ? "text-primary" : "text-white/70")}>
            {formatMonthDay(action.deadline)}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <ActionMetaPill label={action.effort} strong />
        <ActionMetaPill label={`${action.energyFit} Energy`} />
        <ActionMetaPill label={action.type} subtle />
      </div>
      {!compact ? <p className="text-sm text-muted">{action.notes || "No notes yet."}</p> : null}
      <div className="flex flex-wrap gap-2">
        {action.status === "Doing" ? (
          <>
            <button className="primary-button px-4 py-2 text-sm" onClick={() => updateState((current) => completeAction(current, action.id))}>
              Complete
            </button>
            <button className="secondary-button px-4 py-2 text-sm" onClick={() => updateState((current) => reopenAction(current, action.id))}>
              Pause
            </button>
          </>
        ) : null}
        {action.status === "To Do" ? (
          <>
            <button className="primary-button px-4 py-2 text-sm" onClick={() => updateState((current) => startAction(current, action.id))}>
              Start
            </button>
            <button className="secondary-button px-4 py-2 text-sm" onClick={() => updateState((current) => completeAction(current, action.id))}>
              Done
            </button>
            <button className="secondary-button px-4 py-2 text-sm" onClick={() => updateState((current) => skipAction(current, action.id))}>
              Skip
            </button>
          </>
        ) : null}
        {action.status === "Done" || action.status === "Skipped" ? (
          <button className="secondary-button px-4 py-2 text-sm" onClick={() => updateState((current) => reopenAction(current, action.id))}>
            Reopen
          </button>
        ) : null}
        <button className="secondary-button px-4 py-2 text-sm text-primary" onClick={() => updateState((current) => deleteAction(current, action.id))}>
          Delete
        </button>
      </div>
    </GradientPanel>
  );
}

function AccountModal({
  state,
  derived,
  uidUser,
  authDisplayName,
  authEmail,
  onClose
}: {
  state: StoredAppState;
  derived: ReturnType<typeof deriveState>;
  uidUser: string | null;
  authDisplayName: string | null;
  authEmail: string | null;
  onClose: () => void;
}) {
  return (
    <ModalShell title="Account" onClose={onClose}>
      <div className="space-y-5">
        <GradientPanel className="flex items-center gap-4 p-5">
          <ProfileAvatar initials={derived.profileInitials} tint={state.profile.avatarTintHex} size={64} />
          <div className="min-w-0 flex-1">
            <p className="text-xl font-bold">{uidUser ? authDisplayName ?? state.profile.displayName : state.profile.displayName}</p>
            <p className="text-sm text-muted">{uidUser ? authEmail ?? "Signed in with Google" : "Not signed in to Firebase"}</p>
          </div>
        </GradientPanel>
        <div className="space-y-3">
          <p className="text-base font-semibold">Account</p>
          <GradientPanel className="overflow-hidden p-0">
            <AccountLine title="Notifications" value={state.profile.notificationsEnabled ? "On" : "Off"} />
            <AccountLine title="Move Goal" value={`${state.profile.dailyMoveGoal} wins`} />
            <AccountLine title="Units" value={state.profile.measurementSystem} />
            <AccountLine title="Sharing" value={state.profile.sharingEnabled ? "Enabled" : "Private"} />
          </GradientPanel>
          {firebaseEnabled ? (
            <div className="flex gap-2">
              {uidUser ? (
                <button className="secondary-button flex-1 py-2 text-sm" onClick={() => signOutGoogle()}>
                  Sign out
                </button>
              ) : (
                <button className="secondary-button flex-1 py-2 text-sm" onClick={() => signInGoogle()}>
                  Google login
                </button>
              )}
            </div>
          ) : null}
          <p className="text-xs text-muted">State is persisted in local storage under `{STORAGE_KEY}`.</p>
        </div>
      </div>
    </ModalShell>
  );
}

function AddGoalModal({
  onClose,
  onSave
}: {
  onClose: () => void;
  onSave: (draft: GoalDraft) => void;
}) {
  const [draft, setDraft] = useState<GoalDraft>(() => defaultGoalDraft());

  return (
    <ModalShell title="New Goal" onClose={onClose}>
      <div className="space-y-5">
        <FormSection title="Basics">
          <TextInput label="Title" value={draft.title} onChange={(value) => setDraft((current) => ({ ...current, title: value }))} />
          <TextArea label="Description" value={draft.details} onChange={(value) => setDraft((current) => ({ ...current, details: value }))} />
          <TextInput label="Category" value={draft.category} onChange={(value) => setDraft((current) => ({ ...current, category: value }))} />
          <TextInput label="Tags" hint="comma separated" value={draft.tags} onChange={(value) => setDraft((current) => ({ ...current, tags: value }))} />
        </FormSection>

        <FormSection title="Dates">
          <DateInput label="Start" value={draft.startDate} onChange={(value) => setDraft((current) => ({ ...current, startDate: value }))} />
          <DateInput label="Target" value={draft.targetDate} onChange={(value) => setDraft((current) => ({ ...current, targetDate: value }))} />
          <ToggleRow
            title="Review cadence"
            checked={draft.usesReviewCadence}
            onChange={(checked) => setDraft((current) => ({ ...current, usesReviewCadence: checked }))}
          />
          {draft.usesReviewCadence ? (
            <SelectInput
              label="Cadence"
              value={draft.reviewCadence}
              options={REVIEW_CADENCE_OPTIONS}
              onChange={(value) => setDraft((current) => ({ ...current, reviewCadence: value as GoalDraft["reviewCadence"] }))}
            />
          ) : null}
        </FormSection>

        <FormSection title="Definition">
          <TextArea
            label="What does done mean?"
            value={draft.successDefinition}
            onChange={(value) => setDraft((current) => ({ ...current, successDefinition: value }))}
          />
          <SelectInput
            label="Progress mode"
            value={draft.progressMode}
            options={GOAL_PROGRESS_OPTIONS}
            onChange={(value) => setDraft((current) => ({ ...current, progressMode: value as GoalProgressMode }))}
          />
          <SelectInput
            label="Status"
            value={draft.status}
            options={GOAL_STATUS_OPTIONS}
            onChange={(value) => setDraft((current) => ({ ...current, status: value as Goal["status"] }))}
          />
        </FormSection>

        <FormSection title="Progress Setup">
          {draft.progressMode === "Percentage Progress" ? (
            <>
              <RangeInput
                label={`${Math.round(draft.completionPercent * 100)}% complete`}
                value={draft.completionPercent}
                min={0}
                max={1}
                step={0.01}
                onChange={(value) => setDraft((current) => ({ ...current, completionPercent: value }))}
              />
            </>
          ) : null}
          {draft.progressMode === "Metric Target" ? (
            <>
              <NumberInput label="Current metric" value={draft.metricCurrent} onChange={(value) => setDraft((current) => ({ ...current, metricCurrent: value }))} />
              <NumberInput label="Target metric" value={draft.metricTarget} onChange={(value) => setDraft((current) => ({ ...current, metricTarget: value }))} />
            </>
          ) : null}
          {draft.progressMode === "Milestone Progress" ? (
            <>
              <StepperRow
                label={`Completed milestones: ${draft.completedMilestones}`}
                value={draft.completedMilestones}
                min={0}
                max={Math.max(draft.totalMilestones, 1)}
                onChange={(value) => setDraft((current) => ({ ...current, completedMilestones: value }))}
              />
              <StepperRow
                label={`Total milestones: ${draft.totalMilestones}`}
                value={draft.totalMilestones}
                min={1}
                max={12}
                onChange={(value) => setDraft((current) => ({ ...current, totalMilestones: value }))}
              />
            </>
          ) : null}
          {draft.progressMode === "Momentum / Confidence" ? (
            <>
              <RangeInput
                label={`Momentum ${Math.round(draft.momentum * 100)}`}
                value={draft.momentum}
                min={0}
                max={1}
                step={0.01}
                onChange={(value) => setDraft((current) => ({ ...current, momentum: value }))}
              />
              <RangeInput
                label={`Confidence ${Math.round(draft.confidence * 100)}`}
                value={draft.confidence}
                min={0}
                max={1}
                step={0.01}
                onChange={(value) => setDraft((current) => ({ ...current, confidence: value }))}
              />
            </>
          ) : null}
        </FormSection>

        <div className="flex gap-3">
          <button className="secondary-button flex-1 py-3 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary-button flex-1 py-3 text-sm disabled:opacity-40"
            disabled={!draft.title.trim() || !draft.category.trim() || !draft.successDefinition.trim()}
            onClick={() => onSave(draft)}
          >
            Save
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function AddActionModal({
  state,
  goalID,
  category,
  onClose,
  onSave
}: {
  state: StoredAppState;
  goalID: string | null;
  category: string;
  onClose: () => void;
  onSave: (draft: ActionDraft) => void;
}) {
  const [draft, setDraft] = useState<ActionDraft>(() => defaultActionDraft(goalID, category));

  return (
    <ModalShell title="New Action" onClose={onClose}>
      <div className="space-y-5">
        <FormSection title="Basics">
          <TextInput label="Title" value={draft.title} onChange={(value) => setDraft((current) => ({ ...current, title: value }))} />
          <SelectInput
            label="Goal"
            value={draft.linkedGoalID ?? ""}
            options={["", ...state.goals.map((goal) => goal.id)]}
            renderOption={(value) => (value ? goalFor(state, value)?.title ?? value : "Choose a goal")}
            onChange={(value) => {
              const linkedGoalID = value || null;
              const selectedGoal = goalFor(state, linkedGoalID);
              setDraft((current) => ({
                ...current,
                linkedGoalID,
                category: current.category || selectedGoal?.category || current.category
              }));
            }}
          />
          <TextInput label="Category" value={draft.category} onChange={(value) => setDraft((current) => ({ ...current, category: value }))} />
          <TextInput label="Tags" hint="comma separated" value={draft.tags} onChange={(value) => setDraft((current) => ({ ...current, tags: value }))} />
        </FormSection>

        <FormSection title="Shape">
          <SelectInput label="Type" value={draft.type} options={ACTION_TYPE_OPTIONS} onChange={(value) => setDraft((current) => ({ ...current, type: value as LifeAction["type"] }))} />
          <SelectInput label="Effort" value={draft.effort} options={ACTION_EFFORT_OPTIONS} onChange={(value) => setDraft((current) => ({ ...current, effort: value as ActionEffort }))} />
          <SelectInput label="Energy fit" value={draft.energyFit} options={ENERGY_OPTIONS} onChange={(value) => setDraft((current) => ({ ...current, energyFit: value as EnergyFit }))} />
          <SelectInput label="Status" value={draft.status} options={ACTION_STATUS_OPTIONS} onChange={(value) => setDraft((current) => ({ ...current, status: value as ActionStatus }))} />
        </FormSection>

        <FormSection title="Timing">
          <ToggleRow
            title="Deadline"
            checked={draft.hasDeadline}
            onChange={(checked) => setDraft((current) => ({ ...current, hasDeadline: checked }))}
          />
          {draft.hasDeadline ? (
            <DateTimeInput label="Deadline" value={draft.deadline} onChange={(value) => setDraft((current) => ({ ...current, deadline: value }))} />
          ) : null}
          <TextInput label="Schedule / recurrence" value={draft.schedule} onChange={(value) => setDraft((current) => ({ ...current, schedule: value }))} />
        </FormSection>

        <FormSection title="Support">
          <StepperRow label={`Impact ${draft.impactScore}`} value={draft.impactScore} min={1} max={5} onChange={(value) => setDraft((current) => ({ ...current, impactScore: value }))} />
          <StepperRow label={`Unlocks ${draft.unlocksCount} actions`} value={draft.unlocksCount} min={0} max={5} onChange={(value) => setDraft((current) => ({ ...current, unlocksCount: value }))} />
          <ToggleRow title="Counts as life enjoyment" checked={draft.enjoyment} onChange={(checked) => setDraft((current) => ({ ...current, enjoyment: checked }))} />
          <TextArea label="Notes" value={draft.notes} onChange={(value) => setDraft((current) => ({ ...current, notes: value }))} />
          <TextArea
            label="Evidence links / journal notes / contacts"
            value={draft.evidence}
            onChange={(value) => setDraft((current) => ({ ...current, evidence: value }))}
          />
        </FormSection>

        <div className="flex gap-3">
          <button className="secondary-button flex-1 py-3 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary-button flex-1 py-3 text-sm disabled:opacity-40"
            disabled={!draft.title.trim() || !draft.linkedGoalID}
            onClick={() => onSave(draft)}
          >
            Save
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function TabBar({ currentTab, onSelect }: { currentTab: AppTab; onSelect: (tab: AppTab) => void }) {
  return (
    <nav className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 border-t border-border bg-background/95 px-2 pb-4 pt-2 backdrop-blur">
      {(["dashboard", "goals", "actions", "review", "settings"] as AppTab[]).map((tab) => (
        <button key={tab} className="flex flex-1 flex-col items-center gap-1 rounded-2xl px-2 py-2 text-center" onClick={() => onSelect(tab)}>
          <span className={cn("text-[11px] font-semibold", currentTab === tab ? "text-primary" : "text-muted")}>{APP_TAB_TITLES[tab]}</span>
          <span className={cn("h-1.5 w-8 rounded-full", currentTab === tab ? "bg-primary" : "bg-transparent")} />
        </button>
      ))}
    </nav>
  );
}

function MomentumRing({ score }: { score: number }) {
  const radius = 72;
  const circumference = radius * Math.PI * 2;
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
  return (
    <div className="relative h-[168px] w-[168px] shrink-0">
      <svg viewBox="0 0 168 168" className="h-full w-full -rotate-90">
        <circle cx="84" cy="84" r={radius} stroke="rgba(255,255,255,0.08)" strokeWidth="12" fill="none" />
        <circle
          cx="84"
          cy="84"
          r={radius}
          stroke="url(#momentumGradient)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          fill="none"
        />
        <defs>
          <linearGradient id="momentumGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(14,159,138,0.5)" />
            <stop offset="100%" stopColor="#0e9f8a" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="text-[2.35rem] font-bold leading-none">{score}</p>
        <p className="text-xs font-semibold text-muted">Momentum</p>
      </div>
    </div>
  );
}

function ProgressRing({ progress, label, small, large }: { progress: number; label: string; small?: boolean; large?: boolean }) {
  const size = large ? 140 : small ? 62 : 72;
  const stroke = large ? 14 : small ? 8 : 10;
  const radius = (size - stroke) / 2;
  const circumference = radius * Math.PI * 2;
  const offset = circumference * (1 - progress);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#0e9f8a"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          fill="none"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-xs font-bold">{label}</div>
    </div>
  );
}

function MomentumBar({ progress, confidence }: { progress: number; confidence: number }) {
  return (
    <div className="space-y-2">
      <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-primary/45 to-primary" style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="flex justify-between text-xs text-muted">
        <span>Momentum {Math.round(progress * 100)}</span>
        <span>Confidence {Math.round(confidence * 100)}</span>
      </div>
    </div>
  );
}

function ActionMetaPill({ label, strong, warning, subtle }: { label: string; strong?: boolean; warning?: boolean; subtle?: boolean }) {
  return (
    <span
      className={cn(
        "rounded-full px-3 py-1.5 text-[11px] font-semibold",
        strong ? "bg-primary/15 text-primary" : warning ? "bg-white/10 text-white/70" : subtle ? "bg-white/10 text-white/65" : "bg-white/10 text-white/75"
      )}
    >
      {label}
    </span>
  );
}

function CategoryBadge({ category }: { category: string }) {
  const style = categoryStyle(category);
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold", style.fill, style.tint)}>
      {IconForCategory(category, "h-3.5 w-3.5")}
      {category}
    </span>
  );
}

function TimelineBadge({ health }: { health: "On Track" | "Slipping" }) {
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold", health === "On Track" ? "bg-primary/15 text-primary" : "bg-white/10 text-white/80")}>
      <span className={cn("h-2 w-2 rounded-full", health === "On Track" ? "bg-primary" : "bg-white/70")} />
      {health}
    </span>
  );
}

function ProfileAvatar({ initials, tint, size = 38 }: { initials: string; tint: number; size?: number }) {
  return (
    <div
      className="flex items-center justify-center rounded-full border border-white/15 text-black/85"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at top, #${tint.toString(16).padStart(6, "0")}, rgba(244,200,79,0.72))`
      }}
    >
      <span style={{ fontSize: size * 0.34 }} className="font-bold">
        {initials}
      </span>
    </div>
  );
}

function ScreenHeader({ title, detail, trailing }: { title: string; detail: string; trailing?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 pt-1">
      <div className="space-y-2">
        <h1 className="text-[2rem] font-bold tracking-tight">{title}</h1>
        {detail ? <p className="max-w-[18rem] text-sm text-muted">{detail}</p> : null}
      </div>
      {trailing}
    </div>
  );
}

function SectionHeader({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="space-y-1">
      <h3 className="text-xl font-bold">{title}</h3>
      <p className="text-sm text-muted">{detail}</p>
    </div>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-[18px] bg-white/8 px-3 py-3 text-left">
      <p className="text-2xl font-bold leading-none">{value}</p>
      <p className="mt-1 text-[11px] font-semibold text-muted">{label}</p>
    </div>
  );
}

function EmptyCollectionCard({ title, detail }: { title: string; detail: string }) {
  return (
    <GradientPanel className="space-y-2 p-5">
      <h3 className="text-xl font-bold">{title}</h3>
      <p className="text-sm text-muted">{detail}</p>
    </GradientPanel>
  );
}

function SettingsLinkRow({ title, value, onClick }: { title: string; value: string; onClick: () => void }) {
  return (
    <button className="flex w-full items-center justify-between border-b border-border px-5 py-4 text-left last:border-b-0" onClick={onClick}>
      <span>{title}</span>
      <span className="flex items-center gap-2 text-sm text-muted">
        {value}
        <ChevronRight className="h-4 w-4" />
      </span>
    </button>
  );
}

function AccountLine({ title, value }: { title: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border px-5 py-4 last:border-b-0">
      <span>{title}</span>
      <span className="text-sm text-muted">{value}</span>
    </div>
  );
}

function AutomationLine({ title, enabled }: { title: string; enabled: boolean }) {
  return (
    <div className="flex items-center justify-between text-sm font-semibold">
      <span>{title}</span>
      <span className={enabled ? "text-primary" : "text-muted"}>{enabled ? "On" : "Off"}</span>
    </div>
  );
}

function SegmentedPicker<T extends string>({ value, options, onChange }: { value: T; options: readonly T[]; onChange: (value: T) => void }) {
  return (
    <div className="grid grid-cols-4 gap-1 rounded-full bg-white/8 p-1">
      {options.map((option) => (
        <button
          key={option}
          className={cn("rounded-full px-3 py-2 text-xs font-semibold", option === value ? "bg-primary text-black" : "text-white/70")}
          onClick={() => onChange(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function MenuChip({ label, options, onSelect }: { label: string; options: string[]; onSelect: (value: string) => void }) {
  return (
    <details className="relative shrink-0">
      <summary className="flex list-none cursor-pointer items-center gap-1 rounded-full border border-border bg-white/8 px-3 py-2 text-xs font-semibold text-white/85">
        {label}
        <ChevronDown className="h-3.5 w-3.5" />
      </summary>
      <div className="absolute left-0 z-20 mt-2 w-52 rounded-2xl border border-border bg-surface p-2 shadow-glow">
        {options.map((option) => (
          <button key={option} className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-white/5" onClick={() => onSelect(option)}>
            {option}
          </button>
        ))}
      </div>
    </details>
  );
}

function IconButton({ icon, onClick }: { icon: ReactNode; onClick: () => void }) {
  return (
    <button className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white/5" onClick={onClick}>
      {icon}
    </button>
  );
}

function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-0 md:items-center md:p-6">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-border bg-background px-5 pb-8 pt-4 md:rounded-[28px]">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold">{title}</h2>
          <button className="rounded-full border border-border p-2" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function SettingsModal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <ModalShell title={title} onClose={onClose}>{children}</ModalShell>;
}

function GradientPanel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-panel border border-border bg-panel-gradient shadow-glow", className)}>
      {children}
    </div>
  );
}

function SurfaceCard({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-panel border border-border bg-surface", className)}>{children}</div>;
}

function InsetCard({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-inset bg-elevated p-4", className)}>{children}</div>;
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="text-base font-semibold">{title}</p>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function FieldShell({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm text-white/85">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

function TextInput({ label, value, onChange, hint }: { label: string; value: string; onChange: (value: string) => void; hint?: string }) {
  return (
    <FieldShell label={label} hint={hint}>
      <input className="field-input" value={value} onChange={(event) => onChange(event.target.value)} />
    </FieldShell>
  );
}

function TextArea({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <FieldShell label={label}>
      <textarea className="field-input min-h-24 resize-y" value={value} onChange={(event) => onChange(event.target.value)} />
    </FieldShell>
  );
}

function SelectInput({
  label,
  value,
  options,
  onChange,
  renderOption
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  renderOption?: (value: string) => string;
}) {
  return (
    <FieldShell label={label}>
      <select className="field-input" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {renderOption ? renderOption(option) : option}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

function DateInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <FieldShell label={label}>
      <input className="field-input" type="date" value={value} onChange={(event) => onChange(event.target.value)} />
    </FieldShell>
  );
}

function DateTimeInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const inputValue = value.includes("T") ? toDateTimeInputValue(new Date(value)) : value;
  return (
    <FieldShell label={label}>
      <input className="field-input" type="datetime-local" value={inputValue} onChange={(event) => onChange(fromDateTimeInputValue(event.target.value))} />
    </FieldShell>
  );
}

function NumberInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <FieldShell label={label}>
      <input className="field-input" type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </FieldShell>
  );
}

function RangeInput({
  label,
  value,
  min,
  max,
  step,
  onChange
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <FieldShell label={label}>
      <input className="w-full accent-primary" type="range" value={value} min={min} max={max} step={step} onChange={(event) => onChange(Number(event.target.value))} />
    </FieldShell>
  );
}

function ToggleRow({ title, checked, onChange }: { title: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-4">
      <span className="text-sm font-medium text-white/90">{title}</span>
      <button
        type="button"
        className={cn("relative h-7 w-12 rounded-full transition", checked ? "bg-primary" : "bg-white/15")}
        onClick={() => onChange(!checked)}
      >
        <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white transition", checked ? "left-6" : "left-1")} />
      </button>
    </label>
  );
}

function StepperRow({
  label,
  value,
  min,
  max,
  onChange
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-inset bg-elevated px-4 py-3">
      <span className="text-sm text-white/85">{label}</span>
      <div className="flex items-center gap-2">
        <button className="secondary-button h-8 w-8 p-0" onClick={() => onChange(Math.max(min, value - 1))}>
          -
        </button>
        <span className="w-6 text-center text-sm font-semibold">{value}</span>
        <button className="secondary-button h-8 w-8 p-0" onClick={() => onChange(Math.min(max, value + 1))}>
          +
        </button>
      </div>
    </div>
  );
}

function IconForCategory(category: string, className = "h-4 w-4") {
  const normalized = category.toLowerCase();
  if (normalized.includes("health") || normalized.includes("fitness")) return <Activity className={className} />;
  if (normalized.includes("finance") || normalized.includes("money")) return <Banknote className={className} />;
  if (normalized.includes("learn") || normalized.includes("study")) return <BookOpen className={className} />;
  if (normalized.includes("relationship") || normalized.includes("friend") || normalized.includes("family")) return <Users className={className} />;
  const icons = [
    <Sparkles key="sparkles" className={className} />,
    <Bolt key="bolt" className={className} />,
    <ChartColumnIncreasing key="chart" className={className} />,
    <Leaf key="leaf" className={className} />,
    <Users key="users" className={className} />,
    <Brain key="brain" className={className} />,
    <Dumbbell key="dumbbell" className={className} />
  ];
  const seed = [...normalized].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return icons[seed % icons.length];
}
