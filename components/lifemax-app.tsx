"use client";

import { useEffect, useMemo, useState } from "react";
import type { AppState, AppTab, Goal, LifeAction } from "@/lib/types";
import { defaultActionDraft, defaultGoalDraft, seedState } from "@/lib/sample-data";
import { clamp, daysBetween, formatDate, formatLongDate, initials, parseTags, uid } from "@/lib/utils";
import { firebaseEnabled, loadCloudState, onUserChange, saveCloudState, signInGoogle, signOutGoogle } from "@/lib/firebase";

const KEY = "lifemax-state-v1";

function progressValue(goal: Goal) {
  if (goal.progressMode === "Percentage Progress") return clamp(goal.completionPercent);
  if (goal.progressMode === "Metric Target") return goal.metricTarget > 0 ? clamp(goal.metricCurrent / goal.metricTarget) : 0;
  if (goal.progressMode === "Milestone Progress") return goal.totalMilestones > 0 ? clamp(goal.completedMilestones / goal.totalMilestones) : 0;
  return clamp(goal.momentum * 0.65 + goal.confidence * 0.35);
}

export function LifeMaxingApp() {
  const [state, setState] = useState<AppState>(seedState());
  const [uidUser, setUidUser] = useState<string | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem(KEY);
    if (raw) setState(JSON.parse(raw) as AppState);
  }, []);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
    if (uidUser) saveCloudState(uidUser, state).catch(() => {});
  }, [state, uidUser]);

  useEffect(() => onUserChange(async (u) => {
    setUidUser(u?.uid ?? null);
    if (u?.uid) {
      const cloud = await loadCloudState(u.uid);
      if (cloud) setState(cloud);
    }
  }), []);

  const goalsMap = useMemo(() => Object.fromEntries(state.goals.map((g) => [g.id, g])), [state.goals]);
  const completedThisWeek = useMemo(() => state.actions.reduce((acc, a) => acc + a.completionHistory.filter((d) => daysBetween(d, new Date().toISOString()) <= 7).length, 0), [state.actions]);

  function updateTab(tab: AppTab) { setState((s) => ({ ...s, selectedTab: tab })); }
  function mutateAction(actionId: string, mode: "start" | "done" | "skip" | "reopen") {
    setState((s) => {
      const now = new Date().toISOString();
      const actions: LifeAction[] = s.actions.map((a): LifeAction => {
        if (a.id !== actionId) return a;
        if (mode === "start") return { ...a, status: "Doing", lastStartedAt: now };
        if (mode === "skip") return { ...a, status: "Skipped" };
        if (mode === "reopen") return { ...a, status: "To Do" };
        return { ...a, status: a.type === "Repeating" ? "To Do" : "Done", lastCompletedAt: now, completionHistory: [...a.completionHistory, now] };
      });

      const changed = actions.find((a) => a.id === actionId);
      if (!changed) return s;
      const goals = s.goals.map((g) => {
        if (g.id !== changed.linkedGoalID || mode !== "done") return g;
        const next = { ...g, lastActionDate: now };
        if (g.progressMode === "Percentage Progress") next.completionPercent = clamp(g.completionPercent + (changed.progressContribution || 0.05));
        if (g.progressMode === "Metric Target") next.metricCurrent = Math.min(g.metricTarget, g.metricCurrent + (changed.metricContribution || 2.5));
        if (g.progressMode === "Milestone Progress") next.completedMilestones = Math.min(g.totalMilestones, g.completedMilestones + Math.max(1, changed.milestoneContribution || 1));
        if (g.progressMode === "Momentum / Confidence") {
          next.momentum = clamp(g.momentum + (changed.momentumContribution || 0.05));
          next.confidence = clamp(g.confidence + 0.06);
        }
        if (progressValue(next) > 0.99) next.status = "Completed";
        return next;
      });

      return { ...s, actions, goals };
    });
  }

  function addGoal() {
    const d = defaultGoalDraft();
    setState((s) => ({ ...s, goals: [...s.goals, { id: uid(), title: "New Goal", details: d.details, category: "General", tags: [], startDate: d.startDate, targetDate: d.targetDate, reviewCadence: d.reviewCadence, status: d.status, successDefinition: "Define done", progressMode: d.progressMode, completionPercent: d.completionPercent, metricCurrent: d.metricCurrent, metricTarget: d.metricTarget, completedMilestones: d.completedMilestones, totalMilestones: d.totalMilestones, momentum: d.momentum, confidence: d.confidence, lastActionDate: null }] }));
  }

  function addAction() {
    const g = state.goals[0];
    if (!g) return;
    const d = defaultActionDraft(g.id);
    setState((s) => ({ ...s, actions: [...s.actions, { id: uid(), title: "New Action", category: g.category, tags: parseTags(d.tags), linkedGoalID: g.id, type: d.type, effort: d.effort, energyFit: d.energyFit, deadline: d.deadline, schedule: d.schedule || null, status: d.status, notes: d.notes, evidence: [], unlocksCount: d.unlocksCount, impactScore: d.impactScore, enjoyment: d.enjoyment, lastStartedAt: null, lastCompletedAt: null, completionHistory: [], progressContribution: 0.05, metricContribution: 2.5, milestoneContribution: 1, momentumContribution: 0.05 }] }));
  }

  const tabs: AppTab[] = ["dashboard", "goals", "actions", "review", "settings"];

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-black/30 p-4 pb-24 text-white">
      <header className="mb-4 rounded-panel border border-border bg-panel-gradient p-4">
        <h1 className="text-2xl font-bold">Summary</h1>
        <p className="text-sm text-muted">{formatLongDate(new Date().toISOString())}</p>
        <div className="mt-3 flex gap-2">
          <button className="rounded-lg bg-primary px-3 py-2 text-sm" onClick={addGoal}>+ Goal</button>
          <button className="rounded-lg bg-white/10 px-3 py-2 text-sm" onClick={addAction}>+ Action</button>
          {firebaseEnabled ? (
            uidUser ? <button className="rounded-lg bg-white/10 px-3 py-2 text-sm" onClick={() => signOutGoogle()}>Sign out</button> : <button className="rounded-lg bg-white/10 px-3 py-2 text-sm" onClick={() => signInGoogle()}>Google login</button>
          ) : <span className="text-xs text-muted">Local mode</span>}
        </div>
      </header>

      {state.selectedTab === "dashboard" && (
        <section className="space-y-3">
          <Panel title="Momentum">
            <p className="text-sm text-muted">Completed this week: {completedThisWeek}</p>
          </Panel>
          <Panel title="Focus Goals">
            {state.goals.slice(0, 3).map((g) => <GoalRow key={g.id} goal={g} />)}
          </Panel>
          <Panel title="Today Triad">
            <p className="text-sm text-muted">Main: {state.actions.find((a) => a.id === state.dailyTriad.mainActionID)?.title ?? "Optional"}</p>
          </Panel>
        </section>
      )}

      {state.selectedTab === "goals" && (
        <section className="space-y-3">{state.goals.map((g) => <GoalRow key={g.id} goal={g} />)}</section>
      )}

      {state.selectedTab === "actions" && (
        <section className="space-y-3">
          {state.actions.map((a) => (
            <div key={a.id} className="rounded-panel border border-border bg-panel-gradient p-4">
              <p className="font-semibold">{a.title}</p>
              <p className="text-xs text-muted">{goalsMap[a.linkedGoalID]?.title} • {formatDate(a.deadline)}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button className="rounded bg-primary px-2 py-1 text-xs" onClick={() => mutateAction(a.id, "start")}>Start</button>
                <button className="rounded bg-white/10 px-2 py-1 text-xs" onClick={() => mutateAction(a.id, "done")}>Done</button>
                <button className="rounded bg-white/10 px-2 py-1 text-xs" onClick={() => mutateAction(a.id, "skip")}>Skip</button>
                <button className="rounded bg-white/10 px-2 py-1 text-xs" onClick={() => mutateAction(a.id, "reopen")}>Reopen</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {state.selectedTab === "review" && (
        <section className="space-y-3">
          <Panel title="Weekly Review">Wins this week: {completedThisWeek}</Panel>
          <Panel title="Priorities">{state.weeklyPriorityGoalIDs.map((id) => goalsMap[id]?.title).filter(Boolean).join(", ")}</Panel>
        </section>
      )}

      {state.selectedTab === "settings" && (
        <section className="space-y-3">
          <Panel title="Profile">
            <p>{state.profile.displayName} ({initials(state.profile.displayName)})</p>
            <p className="text-sm text-muted">{state.profile.email}</p>
          </Panel>
          <Panel title="Automation">
            <p className="text-sm text-muted">Reminders: {String(state.automationSettings.remindersEnabled)}</p>
          </Panel>
        </section>
      )}

      <nav className="fixed bottom-0 left-0 right-0 mx-auto flex w-full max-w-md justify-between border-t border-border bg-[#0b0b0b] p-2">
        {tabs.map((t) => <button key={t} className={`rounded px-3 py-2 text-xs ${state.selectedTab === t ? "bg-primary text-black" : "text-white"}`} onClick={() => updateTab(t)}>{t === "settings" ? "Profile" : t === "dashboard" ? "Summary" : t[0].toUpperCase() + t.slice(1)}</button>)}
      </nav>
    </main>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-panel border border-border bg-panel-gradient p-4"><h3 className="mb-1 font-semibold">{title}</h3><div className="text-sm">{children}</div></div>;
}

function GoalRow({ goal }: { goal: Goal }) {
  const pct = Math.round(progressValue(goal) * 100);
  return (
    <div className="rounded-panel border border-border bg-panel-gradient p-4">
      <p className="font-semibold">{goal.title}</p>
      <p className="text-xs text-muted">{goal.category} • {goal.status}</p>
      <div className="mt-2 h-2 w-full overflow-hidden rounded bg-white/10"><div className="h-2 bg-primary" style={{ width: `${pct}%` }} /></div>
      <p className="mt-1 text-xs text-muted">{pct}%</p>
    </div>
  );
}
