import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  NotebookPen,
  Check,
  ArrowRight,
  AlertCircle,
  Sparkles,
  Trash2,
  Pencil,
  X,
  Flag,
  Clock,
  GripVertical,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { HabitIcon, ProgressRing } from '../components/ui';
import { YearSelect } from '../components/ui/YearSelect';
import { TaskModal } from '../components/planner/TaskModal';
import { HabitModal } from '../components/habits/HabitModal';
import { CozyCloudSticker, CozySparkleSticker } from '../components/layout/CozyStickers';
import { STICKY_COLORS } from '../lib/constants';
import {
  addDays,
  formatDisplayDate,
  getDefaultResolutionYear,
  getGreeting,
  getResolutionYears,
  getWeekDates,
  isOverdue,
  isYesterdayGraceActive,
  toLocalDateString,
} from '../lib/dateUtils';
import { stripFormatting } from '../lib/safeMarkdown';
import { applySavedOrder, useListReorder } from '../hooks/useReorder';

function getStickyStyle(colorId, colorMode) {
  const c = STICKY_COLORS.find((s) => s.id === colorId) || STICKY_COLORS[0];
  return {
    backgroundColor: colorMode === 'dark' ? c.dark : c.light,
    borderColor: colorMode === 'dark' ? c.borderDark : c.borderLight,
  };
}

export function DashboardPage() {
  const { profile, dashboardWidgets, colorMode, updateProfile } = useAuth();
  const {
    tasks,
    habits,
    habitLogs,
    notes,
    resolutions,
    error,
    refreshAll,
    toggleHabitLog,
    createNote,
    createResolution,
    updateResolution,
    deleteResolution,
  } = useData();
  const toast = useToast();

  // Live clock (ticks every 30s so the 12:30 AM yesterday grace window closes automatically)
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const today = toLocalDateString(now);
  const yesterday = addDays(today, -1);
  const graceOpen = isYesterdayGraceActive(now);

  // Switch between today and yesterday (ONLY visible during the 12:00–12:29 AM grace window)
  const [selectedHabitDay, setSelectedHabitDay] = useState('today');
  useEffect(() => {
    if (!graceOpen && selectedHabitDay === 'yesterday') {
      setSelectedHabitDay('today');
    }
  }, [graceOpen, selectedHabitDay]);
  const activeHabitDate = graceOpen && selectedHabitDay === 'yesterday' ? yesterday : today;
  const activeWeekDateSet = useMemo(() => new Set(getWeekDates(activeHabitDate)), [activeHabitDate]);
  const todayWeekDateSet = useMemo(() => new Set(getWeekDates(today)), [today]);

  // Resolutions: customizable for at most 2 years (current & upcoming, e.g. 2026 & 2027)
  const resolutionYears = useMemo(() => getResolutionYears(now), [now]);
  const [selectedResYear, setSelectedResYear] = useState(() => getDefaultResolutionYear());

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [quickNoteText, setQuickNoteText] = useState('');
  const [quickNoteTitle, setQuickNoteTitle] = useState('');
  const [quickNoteColor, setQuickNoteColor] = useState('butter');
  const [savingNote, setSavingNote] = useState(false);
  const [justCompletedId, setJustCompletedId] = useState(null);

  // Resolutions form state
  const [newResolution, setNewResolution] = useState('');
  const [addingResolution, setAddingResolution] = useState(false);
  const [editingResId, setEditingResId] = useState(null);
  const [editingResTitle, setEditingResTitle] = useState('');

  // Saved custom orders persisted in user's profile (no DB migration required)
  const savedHabitOrder = dashboardWidgets.habitOrder || [];
  const savedNoteOrder = dashboardWidgets.noteOrder || [];
  const savedResOrderMap = dashboardWidgets.resolutionOrder || {};
  const savedResOrder = savedResOrderMap[selectedResYear] || [];

  const todayTasks = useMemo(() => tasks.filter((t) => t.due_date === today), [tasks, today]);
  const overdueCount = useMemo(() => tasks.filter((t) => isOverdue(t.due_date, t.is_completed, today)).length, [tasks, today]);

  const activeHabits = useMemo(
    () => applySavedOrder(habits.filter((h) => !h.is_archived), savedHabitOrder),
    [habits, savedHabitOrder]
  );

  const logsByHabit = useMemo(() => {
    const map = new Map();
    for (const log of habitLogs) {
      if (!map.has(log.habit_id)) map.set(log.habit_id, new Set());
      map.get(log.habit_id).add(log.completed_date);
    }
    return map;
  }, [habitLogs]);

  const getWeekCount = (habitId, weekSet) => {
    const set = logsByHabit.get(habitId);
    if (!set) return 0;
    let count = 0;
    for (const d of weekSet) {
      if (set.has(d)) count += 1;
    }
    return count;
  };

  const isHabitVisuallyDone = (habit, dateStr, weekSet) => {
    const checkedOnDate = Boolean(logsByHabit.get(habit.id)?.has(dateStr));
    if (checkedOnDate) return true;
    if (habit.frequency === 'weekly') {
      const target = Math.max(1, Number(habit.target_per_week) || 1);
      return getWeekCount(habit.id, weekSet) >= target;
    }
    return false;
  };

  const yearResolutions = useMemo(
    () => applySavedOrder(resolutions.filter((r) => Number(r.year) === selectedResYear), savedResOrder),
    [resolutions, selectedResYear, savedResOrder]
  );
  const resDoneCount = yearResolutions.filter((r) => r.is_completed).length;
  const resPercent = yearResolutions.length > 0 ? Math.round((resDoneCount / yearResolutions.length) * 100) : 0;

  const recentNotes = useMemo(
    () => applySavedOrder(notes, savedNoteOrder).slice(0, 6),
    [notes, savedNoteOrder]
  );

  const tasksDoneToday = todayTasks.filter((t) => t.is_completed).length;
  const taskPercent = todayTasks.length > 0 ? Math.round((tasksDoneToday / todayTasks.length) * 100) : 0;
  const habitsDoneToday = activeHabits.filter((h) => isHabitVisuallyDone(h, today, todayWeekDateSet)).length;
  const habitPercent = activeHabits.length > 0 ? Math.round((habitsDoneToday / activeHabits.length) * 100) : 0;

  // Persist custom ordering helpers
  const persistOrder = async (patch) => {
    try {
      await updateProfile({
        dashboard_widgets: { ...dashboardWidgets, ...patch },
      });
    } catch (err) {
      toast.error(err.message || 'Could not save order.');
    }
  };

  const habitReorder = useListReorder(activeHabits, (ids) => persistOrder({ habitOrder: ids }));
  const noteReorder = useListReorder(recentNotes, (ids) => persistOrder({ noteOrder: ids }));
  const resReorder = useListReorder(yearResolutions, (ids) =>
    persistOrder({ resolutionOrder: { ...savedResOrderMap, [selectedResYear]: ids } })
  );

  const handleToggleHabit = async (habit) => {
    const checkedOnDate = Boolean(logsByHabit.get(habit.id)?.has(activeHabitDate));
    if (habit.frequency === 'weekly' && !checkedOnDate) {
      const target = Math.max(1, Number(habit.target_per_week) || 1);
      const weekCount = getWeekCount(habit.id, activeWeekDateSet);
      if (weekCount >= target) {
        toast.info(
          `Already marked ${weekCount}/${target} this week. Edit this habit to increase to ${target + 1} days/week if you want to log more.`
        );
        return;
      }
    }

    try {
      const res = await toggleHabitLog(habit.id, activeHabitDate);
      if (res.completed) {
        setJustCompletedId(habit.id);
        setTimeout(() => setJustCompletedId(null), 350);
      }
    } catch (err) {
      toast.error(err.message || 'Could not update habit.');
    }
  };

  const handleQuickNoteSave = async (e) => {
    e.preventDefault();
    if (!quickNoteText.trim() && !quickNoteTitle.trim()) return;
    setSavingNote(true);
    try {
      await createNote({
        title: quickNoteTitle.trim() || 'Quick note',
        content: quickNoteText.trim(),
        note_type: 'sticky',
        color: quickNoteColor || 'butter',
        category: 'General',
        entry_date: today,
      });
      setQuickNoteTitle('');
      setQuickNoteText('');
      toast.success('Saved to your Notes!');
    } catch (err) {
      toast.error(err.message || 'Could not save quick note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleAddResolution = async (e) => {
    e.preventDefault();
    const text = newResolution.trim();
    if (!text) return;
    setAddingResolution(true);
    try {
      await createResolution({ year: selectedResYear, title: text });
      setNewResolution('');
    } catch (err) {
      toast.error(err.message || 'Could not add resolution.');
    } finally {
      setAddingResolution(false);
    }
  };

  const handleToggleResolution = async (res) => {
    try {
      const next = !res.is_completed;
      await updateResolution(res.id, { is_completed: next });
      if (next) {
        setJustCompletedId(res.id);
        setTimeout(() => setJustCompletedId(null), 350);
      }
    } catch (err) {
      toast.error(err.message || 'Could not update resolution.');
    }
  };

  const handleSaveResEdit = async (e) => {
    e.preventDefault();
    const clean = editingResTitle.trim();
    if (!clean || !editingResId) return;
    try {
      await updateResolution(editingResId, { title: clean });
      setEditingResId(null);
      setEditingResTitle('');
    } catch (err) {
      toast.error(err.message || 'Could not update resolution.');
    }
  };

  const handleDeleteResolution = async (res) => {
    try {
      await deleteResolution(res.id);
    } catch (err) {
      toast.error(err.message || 'Could not delete resolution.');
    }
  };

  if (error) {
    return (
      <div className="dn-card p-6 text-center space-y-3">
        <AlertCircle className="h-8 w-8 text-danger mx-auto" />
        <p className="text-sm text-ink-secondary">{error}</p>
        <button type="button" onClick={refreshAll} className="dn-btn-primary">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-dn-fade-in">
      {/* Greeting Header */}
      <section className="dn-card p-5 sm:p-6 relative overflow-hidden">
        <CozySparkleSticker className="h-12 w-12 absolute top-4 right-5 opacity-80 hidden sm:block" />
        <CozyCloudSticker className="h-10 w-20 absolute bottom-2 right-20 opacity-65 hidden lg:block" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              {formatDisplayDate(today, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink mt-1">
              {getGreeting()}, {profile?.display_name || 'Friend'}
            </h1>
            {overdueCount > 0 ? (
              <Link to="/planner" className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger mt-2 hover:underline">
                <AlertCircle className="h-3.5 w-3.5" />
                {overdueCount} overdue {overdueCount === 1 ? 'plan' : 'plans'} waiting in your planner
              </Link>
            ) : (
              <p className="text-sm text-ink-muted mt-1">Here is a calm overview of your day.</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={() => setTaskModalOpen(true)} className="dn-btn-primary">
              <Plus className="h-4 w-4" />
              Add plan
            </button>
            <Link to="/notes?new=1" className="dn-btn-secondary">
              <NotebookPen className="h-4 w-4" />
              Quick note
            </Link>
          </div>
        </div>
      </section>

      {/* Completion Indicators (Tasks, Daily Habits, Resolutions) */}
      {dashboardWidgets.completionIndicators && (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link to="/planner" className="dn-card p-4 flex items-center gap-3.5 hover:border-line-strong">
            <ProgressRing value={taskPercent} size={50} stroke={5} color="var(--accent)" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-muted">Today’s Plans</p>
              <p className="text-lg font-display font-bold text-ink leading-tight">
                {tasksDoneToday} / {todayTasks.length}
              </p>
              <p className="text-[11px] text-ink-muted">
                {todayTasks.length === 0 ? 'Nothing scheduled yet' : `${todayTasks.length - tasksDoneToday} remaining`}
              </p>
            </div>
          </Link>

          <Link to="/habits" className="dn-card p-4 flex items-center gap-3.5 hover:border-line-strong">
            <ProgressRing value={habitPercent} size={50} stroke={5} color="var(--success)" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-muted">Daily Habits</p>
              <p className="text-lg font-display font-bold text-ink leading-tight">
                {habitsDoneToday} / {activeHabits.length}
              </p>
              <p className="text-[11px] text-ink-muted">
                {activeHabits.length === 0 ? 'Add a habit to track' : `${habitsDoneToday} checked off today`}
              </p>
            </div>
          </Link>

          <Link to="/resolutions" className="dn-card p-4 flex items-center gap-3.5 hover:border-line-strong">
            <ProgressRing value={resPercent} size={50} stroke={5} color="var(--warning)" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-muted">{selectedResYear} Resolutions</p>
              <p className="text-lg font-display font-bold text-ink leading-tight">
                {resDoneCount} / {yearResolutions.length}
              </p>
              <p className="text-[11px] text-ink-muted">
                {yearResolutions.length === 0 ? 'Add a resolution below' : `${resPercent}% achieved`}
              </p>
            </div>
          </Link>
        </section>
      )}

      {/* Top Row: Daily Habits & Quick Notes Side by Side */}
      {(dashboardWidgets.dailyHabits || dashboardWidgets.quickNotes) && (
        <div
          className={`grid grid-cols-1 gap-5 items-start ${
            dashboardWidgets.dailyHabits && dashboardWidgets.quickNotes ? 'md:grid-cols-2' : ''
          }`}
        >
          {/* Daily Habit Checklist (THE single place to tick habits off, drag/double-click & pull to reorder) */}
          {dashboardWidgets.dailyHabits && (
            <section className="dn-card p-5">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-control bg-success-soft text-success flex items-center justify-center">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <h2 className="text-base font-display font-bold text-ink">Daily Habits</h2>
                </div>
                <Link to="/habits" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                  View charts <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* 12:00–12:29 AM grace window switcher for finishing yesterday */}
              {graceOpen && (
                <div className="mb-3 p-2.5 rounded-control bg-warning-soft border border-warning/25 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-warning">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    Yesterday locks at 12:30 AM
                  </span>
                  <div className="inline-flex bg-surface rounded-badge p-0.5 border border-line">
                    <button
                      type="button"
                      onClick={() => setSelectedHabitDay('yesterday')}
                      className={`px-2.5 py-0.5 rounded-badge text-[11px] font-semibold transition-colors ${
                        selectedHabitDay === 'yesterday' ? 'bg-accent text-accent-ink' : 'text-ink-secondary'
                      }`}
                    >
                      Yesterday
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedHabitDay('today')}
                      className={`px-2.5 py-0.5 rounded-badge text-[11px] font-semibold transition-colors ${
                        selectedHabitDay === 'today' ? 'bg-accent text-accent-ink' : 'text-ink-secondary'
                      }`}
                    >
                      Today
                    </button>
                  </div>
                </div>
              )}

              {activeHabits.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-sm text-ink-muted">Build tiny routines you enjoy.</p>
                  <Link to="/habits" className="dn-btn-secondary mt-3 text-xs">
                    Add your first habit
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {activeHabits.map((habit) => {
                    const isWeekly = habit.frequency === 'weekly';
                    const target = isWeekly ? Math.max(1, Number(habit.target_per_week) || 1) : 7;
                    const weekCount = isWeekly ? getWeekCount(habit.id, activeWeekDateSet) : 0;
                    const checkedOnDate = Boolean(logsByHabit.get(habit.id)?.has(activeHabitDate));
                    const weeklyMet = isWeekly && weekCount >= target;
                    const done = checkedOnDate || weeklyMet;
                    const popping = justCompletedId === habit.id;
                    const isDragging = habitReorder.draggingId === habit.id;
                    const isOver = habitReorder.overId === habit.id && habitReorder.draggingId && habitReorder.draggingId !== habit.id;

                    return (
                      <div
                        key={habit.id}
                        {...habitReorder.getItemProps(habit.id)}
                        className={`group w-full flex items-center gap-2 p-2.5 rounded-control border transition-all select-none ${
                          done ? 'bg-success-soft/60 border-success/25' : 'bg-surface-alt border-line hover:border-line-strong'
                        } ${isDragging ? 'opacity-65 scale-[1.01] ring-2 ring-accent shadow-float cursor-grabbing' : ''} ${
                          isOver ? 'ring-2 ring-accent/70 bg-accent-soft/40' : ''
                        } ${popping ? 'animate-dn-pop' : ''}`}
                      >
                        <GripVertical className="h-3.5 w-3.5 text-ink-muted/40 group-hover:text-ink-muted shrink-0 cursor-grab hidden sm:block" />

                        <button
                          type="button"
                          onClick={() => handleToggleHabit(habit)}
                          className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
                        >
                          <div
                            className="h-9 w-9 rounded-control flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${habit.color}20`, color: habit.color }}
                          >
                            <HabitIcon name={habit.icon} className="h-4 w-4" />
                          </div>
                          <span className={`text-sm font-semibold flex-1 truncate ${done ? 'text-success line-through' : 'text-ink'}`}>
                            {habit.name}
                          </span>
                        </button>

                        {/* Hover pencil button placed BEFORE the k/n pill so zero gap appears between k/n and check mark */}
                        <button
                          type="button"
                          data-no-drag="true"
                          onClick={() => setEditingHabit(habit)}
                          aria-label={`Edit ${habit.name}`}
                          title="Edit habit"
                          className="p-1.5 rounded-md text-ink-muted hover:text-accent hover:bg-accent-soft transition-all sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 shrink-0"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>

                        {isWeekly && (
                          <button
                            type="button"
                            data-no-drag="true"
                            onClick={() => handleToggleHabit(habit)}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-badge shrink-0 ${
                              weeklyMet ? 'bg-success-soft text-success' : 'bg-surface text-ink-muted border border-line'
                            }`}
                          >
                            {weekCount}/{target}
                          </button>
                        )}

                        <button
                          type="button"
                          data-no-drag="true"
                          onClick={() => handleToggleHabit(habit)}
                          aria-label={`Mark ${habit.name} ${done ? 'incomplete' : 'done'}`}
                          className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors ${
                            done ? 'bg-success border-success text-white' : 'border-line-strong hover:border-accent'
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="text-[11px] text-ink-muted mt-3 pt-2.5 border-t border-line">
                Drag or double-click & pull to reorder. Past days lock at 12:30 AM.
              </p>
            </section>
          )}

          {/* Quick Notes (Added colorful notes ABOVE, add form BELOW, drag/double-click & pull to reorder) */}
          {dashboardWidgets.quickNotes && (
            <section className="dn-card p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-control bg-peach-tint text-accent flex items-center justify-center">
                    <NotebookPen className="h-4 w-4" />
                  </div>
                  <h2 className="text-base font-display font-bold text-ink">Quick Notes</h2>
                </div>
                <Link to="/notes" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                  All notes <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Added Notes ABOVE in their actual sticky colors */}
              {recentNotes.length > 0 && (
                <div className="space-y-2 mb-3.5 pb-3.5 border-b border-line">
                  {recentNotes.map((n) => {
                    const isDragging = noteReorder.draggingId === n.id;
                    const isOver = noteReorder.overId === n.id && noteReorder.draggingId && noteReorder.draggingId !== n.id;
                    return (
                      <div
                        key={n.id}
                        {...noteReorder.getItemProps(n.id)}
                        className={`group flex items-start gap-2 p-3 rounded-control border transition-all select-none cursor-grab ${
                          isDragging ? 'opacity-65 scale-[1.01] ring-2 ring-accent shadow-float cursor-grabbing' : 'hover:-translate-y-0.5 hover:shadow-soft'
                        } ${isOver ? 'ring-2 ring-accent/70' : ''}`}
                        style={getStickyStyle(n.color, colorMode)}
                      >
                        <GripVertical className="h-3.5 w-3.5 text-ink-muted/45 group-hover:text-ink-muted shrink-0 mt-0.5 hidden sm:block" />
                        <Link to="/notes" data-no-drag="true" className="block min-w-0 flex-1">
                          <p className="text-xs font-bold text-ink truncate">{n.title || 'Untitled note'}</p>
                          <p className="text-[11px] text-ink-secondary truncate mt-0.5">{stripFormatting(n.content) || 'Empty note'}</p>
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Add New Note BELOW existing notes */}
              <form onSubmit={handleQuickNoteSave} className="space-y-2">
                <input
                  type="text"
                  className="dn-input text-sm py-2"
                  placeholder="Title (optional)"
                  value={quickNoteTitle}
                  onChange={(e) => setQuickNoteTitle(e.target.value)}
                />
                <textarea
                  rows={3}
                  className="dn-input text-sm resize-none"
                  placeholder="Jot down a thought, reminder, or list..."
                  value={quickNoteText}
                  onChange={(e) => setQuickNoteText(e.target.value)}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Note color">
                    {STICKY_COLORS.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        role="radio"
                        aria-checked={quickNoteColor === sc.id}
                        title={sc.label}
                        onClick={() => setQuickNoteColor(sc.id)}
                        className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 ${
                          quickNoteColor === sc.id ? 'ring-2 ring-accent ring-offset-1' : ''
                        }`}
                        style={{
                          backgroundColor: colorMode === 'dark' ? sc.dark : sc.light,
                          borderColor: colorMode === 'dark' ? sc.borderDark : sc.borderLight,
                        }}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={savingNote || (!quickNoteText.trim() && !quickNoteTitle.trim())}
                    className="dn-btn-primary text-xs min-h-[36px] px-3.5"
                  >
                    {savingNote ? 'Saving…' : 'Save note'}
                  </button>
                </div>
              </form>

              {recentNotes.length > 1 && (
                <p className="text-[11px] text-ink-muted mt-3 pt-2.5 border-t border-line">
                  Drag or double-click & pull notes to reorder.
                </p>
              )}
            </section>
          )}
        </div>
      )}

      {/* Bottom Row: Full-Width Horizontal Resolutions (Added ABOVE, add form BELOW, drag/double-click & pull to reorder) */}
      {dashboardWidgets.resolutions && (
        <section className="dn-card p-5 space-y-4 w-full">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-control bg-secondary-tint text-accent flex items-center justify-center shrink-0">
                <Flag className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-display font-bold text-ink leading-tight">
                  Resolutions for {selectedResYear}
                </h2>
                <p className="text-[11px] text-ink-muted">
                  {yearResolutions.length === 0
                    ? 'Write down the intentions you want to carry through the year.'
                    : `${resDoneCount} of ${yearResolutions.length} achieved (${resPercent}%)`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <YearSelect
                ariaLabel="Select resolution year"
                value={selectedResYear}
                options={resolutionYears}
                variant="alt"
                onChange={(yr) => {
                  setSelectedResYear(yr);
                  setEditingResId(null);
                }}
              />
              <Link to="/resolutions" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline whitespace-nowrap">
                Manage <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {yearResolutions.length > 0 && (
            <div className="h-2 rounded-full bg-surface-alt overflow-hidden">
              <div
                className="h-full rounded-full bg-accent transition-all duration-500"
                style={{ width: `${resPercent}%` }}
              />
            </div>
          )}

          {/* Added Resolutions ABOVE */}
          {yearResolutions.length === 0 ? (
            <p className="text-sm text-ink-muted py-2 text-center">
              No resolutions for {selectedResYear} yet — start with one small promise to yourself.
            </p>
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {yearResolutions.map((res) => {
                const isEditing = editingResId === res.id;
                const popping = justCompletedId === res.id;
                const isDragging = resReorder.draggingId === res.id;
                const isOver = resReorder.overId === res.id && resReorder.draggingId && resReorder.draggingId !== res.id;

                return (
                  <li
                    key={res.id}
                    {...(!isEditing ? resReorder.getItemProps(res.id) : {})}
                    className={`group flex items-center gap-2.5 p-3 rounded-control border transition-all select-none ${
                      res.is_completed
                        ? 'bg-success-soft/50 border-success/25'
                        : 'bg-surface-alt border-line hover:border-line-strong'
                    } ${isDragging ? 'opacity-65 scale-[1.01] ring-2 ring-accent shadow-float cursor-grabbing' : ''} ${
                      isOver ? 'ring-2 ring-accent/70 bg-accent-soft/40' : ''
                    } ${popping ? 'animate-dn-pop' : ''}`}
                  >
                    {!isEditing && (
                      <GripVertical className="h-3.5 w-3.5 text-ink-muted/40 group-hover:text-ink-muted shrink-0 cursor-grab hidden sm:block" />
                    )}

                    <button
                      type="button"
                      data-no-drag="true"
                      onClick={() => handleToggleResolution(res)}
                      aria-label={`Toggle resolution ${res.title}`}
                      className={`h-6 w-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                        res.is_completed
                          ? 'bg-success border-success text-white'
                          : 'border-line-strong hover:border-accent'
                      }`}
                    >
                      {res.is_completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </button>

                    {isEditing ? (
                      <form onSubmit={handleSaveResEdit} className="flex-1 flex items-center gap-1.5 min-w-0">
                        <input
                          type="text"
                          autoFocus
                          value={editingResTitle}
                          onChange={(e) => setEditingResTitle(e.target.value)}
                          className="dn-input py-1 px-2 text-sm flex-1 min-w-0"
                        />
                        <button
                          type="submit"
                          aria-label="Save resolution"
                          className="p-1.5 rounded-md text-success hover:bg-success-soft"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel edit"
                          onClick={() => {
                            setEditingResId(null);
                            setEditingResTitle('');
                          }}
                          className="p-1.5 rounded-md text-ink-muted hover:bg-surface"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </form>
                    ) : (
                      <>
                        <span
                          className={`text-sm font-medium flex-1 min-w-0 break-words ${
                            res.is_completed ? 'line-through text-ink-muted' : 'text-ink'
                          }`}
                        >
                          {res.title}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0" data-no-drag="true">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingResId(res.id);
                              setEditingResTitle(res.title);
                            }}
                            aria-label={`Edit ${res.title}`}
                            className="p-1.5 rounded-md text-ink-muted hover:text-accent hover:bg-accent-soft transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteResolution(res)}
                            aria-label={`Delete ${res.title}`}
                            className="p-1.5 rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {/* Add New Resolution Form at the BOTTOM */}
          <form onSubmit={handleAddResolution} className="flex gap-2 pt-1">
            <input
              type="text"
              className="dn-input text-sm py-2 flex-1"
              placeholder={`Add a resolution for ${selectedResYear}...`}
              value={newResolution}
              onChange={(e) => setNewResolution(e.target.value)}
            />
            <button
              type="submit"
              disabled={addingResolution || !newResolution.trim()}
              className="dn-btn-primary text-xs min-h-[40px] px-4 shrink-0"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </form>

          {yearResolutions.length > 1 && (
            <p className="text-[11px] text-ink-muted">Drag or double-click & pull resolutions to reorder.</p>
          )}
        </section>
      )}

      <TaskModal open={taskModalOpen} onClose={() => setTaskModalOpen(false)} defaultDate={today} />
      <HabitModal open={Boolean(editingHabit)} onClose={() => setEditingHabit(null)} initialHabit={editingHabit} />
    </div>
  );
}
