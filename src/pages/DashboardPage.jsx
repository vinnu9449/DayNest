import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  NotebookPen,
  Star,
  CalendarDays,
  Check,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Clock,
  Sparkles,
  Target,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { HabitIcon, ProgressRing } from '../components/ui';
import { TaskModal } from '../components/planner/TaskModal';
import { CozyCloudSticker, CozySparkleSticker } from '../components/layout/CozyStickers';
import { MOTIVATIONAL_QUOTES } from '../lib/constants';
import { stripFormatting } from '../lib/safeMarkdown';
import {
  addDays,
  formatDisplayDate,
  formatShortDate,
  formatTime12h,
  getGreeting,
  isOverdue,
  toLocalDateString,
} from '../lib/dateUtils';

export function DashboardPage() {
  const { profile, dashboardWidgets, colorMode } = useAuth();
  const { categories, tasks, habits, habitLogs, notes, goals, loading, error, refreshAll, toggleTask, toggleHabitLog, createNote } =
    useData();
  const toast = useToast();

  const today = toLocalDateString();
  const [quoteIdx, setQuoteIdx] = useState(() => new Date().getDate() % MOTIVATIONAL_QUOTES.length);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [quickNoteText, setQuickNoteText] = useState('');
  const [quickNoteTitle, setQuickNoteTitle] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [justCompletedId, setJustCompletedId] = useState(null);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const todayTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.due_date === today)
        .sort((a, b) => {
          if (a.is_completed !== b.is_completed) return a.is_completed ? 1 : -1;
          return (a.due_time || '99:99').localeCompare(b.due_time || '99:99');
        }),
    [tasks, today]
  );

  const topPriorities = useMemo(() => {
    const flagged = tasks.filter((t) => t.due_date === today && t.is_top_priority);
    if (flagged.length >= 3) return flagged.slice(0, 3);
    const others = tasks.filter((t) => t.due_date === today && !t.is_top_priority && !t.is_completed);
    return [...flagged, ...others].slice(0, 3);
  }, [tasks, today]);

  const overdueCount = useMemo(() => tasks.filter((t) => isOverdue(t.due_date, t.is_completed, today)).length, [tasks, today]);

  const upcomingEvents = useMemo(() => {
    const horizon = addDays(today, 7);
    return tasks
      .filter((t) => !t.is_completed && t.due_date > today && t.due_date <= horizon)
      .sort((a, b) => `${a.due_date}${a.due_time || '99'}`.localeCompare(`${b.due_date}${b.due_time || '99'}`))
      .slice(0, 5);
  }, [tasks, today]);

  const activeHabits = useMemo(() => habits.filter((h) => !h.is_archived), [habits]);
  const todayHabitSet = useMemo(
    () => new Set(habitLogs.filter((l) => l.completed_date === today).map((l) => l.habit_id)),
    [habitLogs, today]
  );

  const tasksDoneToday = todayTasks.filter((t) => t.is_completed).length;
  const taskPercent = todayTasks.length > 0 ? Math.round((tasksDoneToday / todayTasks.length) * 100) : 0;
  const habitsDoneToday = activeHabits.filter((h) => todayHabitSet.has(h.id)).length;
  const habitPercent = activeHabits.length > 0 ? Math.round((habitsDoneToday / activeHabits.length) * 100) : 0;
  const activeGoals = goals.filter((g) => !g.is_completed);
  const goalAvgPercent =
    activeGoals.length > 0 ? Math.round(activeGoals.reduce((acc, g) => acc + (g.progress || 0), 0) / activeGoals.length) : 0;

  const recentNotes = useMemo(() => notes.slice(0, 3), [notes]);
  const quote = MOTIVATIONAL_QUOTES[quoteIdx % MOTIVATIONAL_QUOTES.length];

  const handleToggleHabit = async (habit) => {
    try {
      const res = await toggleHabitLog(habit.id, today);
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
        color: 'butter',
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
              <Link to="/planner?view=upcoming" className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger mt-2 hover:underline">
                <AlertCircle className="h-3.5 w-3.5" />
                {overdueCount} overdue {overdueCount === 1 ? 'task' : 'tasks'} waiting in your planner
              </Link>
            ) : (
              <p className="text-sm text-ink-muted mt-1">Here is a calm overview of your day.</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={() => setTaskModalOpen(true)} className="dn-btn-primary">
              <Plus className="h-4 w-4" />
              Add task
            </button>
            <Link to="/notes?new=1" className="dn-btn-secondary">
              <NotebookPen className="h-4 w-4" />
              Quick note
            </Link>
          </div>
        </div>
      </section>

      {/* Completion Indicators */}
      {dashboardWidgets.completionIndicators && (
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link to="/planner" className="dn-card p-4 flex items-center gap-3.5 hover:border-line-strong">
            <ProgressRing value={taskPercent} size={50} stroke={5} color="var(--accent)" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-muted">Today’s Tasks</p>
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

          <Link to="/goals" className="dn-card p-4 flex items-center gap-3.5 hover:border-line-strong">
            <ProgressRing value={goalAvgPercent} size={50} stroke={5} color="var(--warning)" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-muted">Active Goals</p>
              <p className="text-lg font-display font-bold text-ink leading-tight">{activeGoals.length}</p>
              <p className="text-[11px] text-ink-muted">
                {activeGoals.length === 0 ? 'Set a goal anytime' : `${goalAvgPercent}% average progress`}
              </p>
            </div>
          </Link>
        </section>
      )}

      {/* Main Responsive Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* Today's Top 3 Priorities */}
          {dashboardWidgets.topPriorities && (
            <section className="dn-card p-5">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-control bg-warning-soft text-warning flex items-center justify-center">
                    <Star className="h-4 w-4 fill-current" />
                  </div>
                  <h2 className="text-base font-display font-bold text-ink">Today’s Top 3 Priorities</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(true)}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  + Add
                </button>
              </div>

              {loading && tasks.length === 0 ? (
                <p className="text-sm text-ink-muted py-3">Loading priorities…</p>
              ) : topPriorities.length === 0 ? (
                <p className="text-sm text-ink-muted py-3">
                  Star up to three tasks today to keep what matters most front and center.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {topPriorities.map((task, idx) => (
                    <div
                      key={task.id}
                      className={`flex items-center gap-3 p-3 rounded-control border transition-colors ${
                        task.is_completed ? 'bg-surface-alt/50 border-line opacity-70' : 'bg-surface-alt border-line'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleTask(task)}
                        aria-label={`Mark ${task.title} complete`}
                        className={`h-6 w-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                          task.is_completed
                            ? 'bg-success border-success text-white animate-dn-pop'
                            : 'border-line-strong hover:border-accent'
                        }`}
                      >
                        {task.is_completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </button>
                      <span className="h-5 w-5 rounded-full bg-accent-soft text-accent text-[11px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className={`text-sm font-semibold flex-1 min-w-0 truncate ${task.is_completed ? 'line-through text-ink-muted' : 'text-ink'}`}>
                        {task.title}
                      </span>
                      {task.due_time && (
                        <span className="text-[11px] text-ink-muted shrink-0">{formatTime12h(task.due_time)}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Today's Task Checklist */}
          {dashboardWidgets.todayTasks && (
            <section className="dn-card p-5">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-control bg-accent-soft text-accent flex items-center justify-center">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <h2 className="text-base font-display font-bold text-ink">Today’s Tasks</h2>
                </div>
                <Link to="/planner" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                  Open planner <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {todayTasks.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-sm text-ink-muted">Your list for today is clear.</p>
                  <button type="button" onClick={() => setTaskModalOpen(true)} className="dn-btn-secondary mt-3 text-xs">
                    <Plus className="h-3.5 w-3.5" /> Add your first task
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {todayTasks.map((task) => {
                    const cat = catMap.get(task.category_id);
                    return (
                      <li key={task.id} className="py-2.5 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleTask(task)}
                          aria-label={`Toggle ${task.title}`}
                          className={`h-5 w-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${
                            task.is_completed
                              ? 'bg-accent border-accent text-accent-ink'
                              : 'border-line-strong hover:border-accent'
                          }`}
                        >
                          {task.is_completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className={`text-sm font-medium truncate ${task.is_completed ? 'line-through text-ink-muted' : 'text-ink'}`}>
                            {task.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-ink-muted">
                            {task.due_time && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" /> {formatTime12h(task.due_time)}
                              </span>
                            )}
                            {cat && (
                              <span className="inline-flex items-center gap-1">
                                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                                {cat.name}
                              </span>
                            )}
                            {task.subtasks?.length > 0 && (
                              <span>
                                {task.subtasks.filter((s) => s.is_completed).length}/{task.subtasks.length} steps
                              </span>
                            )}
                          </div>
                        </div>
                        {task.priority === 'high' && !task.is_completed && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-badge shrink-0"
                            style={{
                              color: colorMode === 'dark' ? '#F8718A' : '#C93855',
                              backgroundColor: colorMode === 'dark' ? 'rgba(248,113,138,0.16)' : '#FDECEF',
                            }}
                          >
                            High
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {/* Upcoming Events */}
          {dashboardWidgets.upcomingEvents && (
            <section className="dn-card p-5">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-control bg-secondary-tint text-accent flex items-center justify-center">
                    <CalendarDays className="h-4 w-4" />
                  </div>
                  <h2 className="text-base font-display font-bold text-ink">Upcoming (Next 7 Days)</h2>
                </div>
                <Link to="/planner?view=week" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                  Week view <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {upcomingEvents.length === 0 ? (
                <p className="text-sm text-ink-muted py-3">No upcoming events in the next 7 days.</p>
              ) : (
                <div className="space-y-2">
                  {upcomingEvents.map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between gap-3 p-2.5 rounded-control bg-surface-alt/80">
                      <div className="min-w-0 flex items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: catMap.get(ev.category_id)?.color || 'var(--accent)' }}
                        />
                        <p className="text-sm font-medium text-ink truncate">{ev.title}</p>
                      </div>
                      <span className="text-xs font-semibold text-ink-muted shrink-0">
                        {formatShortDate(ev.due_date)}
                        {ev.due_time ? ` · ${formatTime12h(ev.due_time)}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-5">
          {/* Daily Habit Checklist */}
          {dashboardWidgets.dailyHabits && (
            <section className="dn-card p-5">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-control bg-success-soft text-success flex items-center justify-center">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <h2 className="text-base font-display font-bold text-ink">Daily Habits</h2>
                </div>
                <Link to="/habits" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                  Manage <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {activeHabits.length === 0 ? (
                <div className="py-4 text-center">
                  <p className="text-sm text-ink-muted">Build tiny routines you enjoy.</p>
                  <Link to="/habits" className="dn-btn-secondary mt-3 text-xs">
                    Add your first habit
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {activeHabits.slice(0, 6).map((habit) => {
                    const done = todayHabitSet.has(habit.id);
                    const popping = justCompletedId === habit.id;
                    return (
                      <button
                        key={habit.id}
                        type="button"
                        onClick={() => handleToggleHabit(habit)}
                        className={`w-full flex items-center gap-3 p-2.5 rounded-control border text-left transition-all ${
                          done ? 'bg-success-soft/60 border-success/25' : 'bg-surface-alt border-line hover:border-line-strong'
                        } ${popping ? 'animate-dn-pop' : ''}`}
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
                        <span
                          className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors ${
                            done ? 'bg-success border-success text-white' : 'border-line-strong'
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Quick Notes */}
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

              <form onSubmit={handleQuickNoteSave} className="space-y-2 mb-3">
                <input
                  type="text"
                  className="dn-input text-sm py-2"
                  placeholder="Title (optional)"
                  value={quickNoteTitle}
                  onChange={(e) => setQuickNoteTitle(e.target.value)}
                />
                <textarea
                  rows={2}
                  className="dn-input text-sm resize-none"
                  placeholder="Jot down a thought, reminder, or list..."
                  value={quickNoteText}
                  onChange={(e) => setQuickNoteText(e.target.value)}
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingNote || (!quickNoteText.trim() && !quickNoteTitle.trim())}
                    className="dn-btn-primary text-xs min-h-[36px] px-3.5"
                  >
                    {savingNote ? 'Saving…' : 'Save note'}
                  </button>
                </div>
              </form>

              {recentNotes.length > 0 && (
                <div className="space-y-1.5 pt-3 border-t border-line">
                  {recentNotes.map((n) => (
                    <Link
                      key={n.id}
                      to="/notes"
                      className="block p-2 rounded-control hover:bg-surface-alt transition-colors"
                    >
                      <p className="text-xs font-bold text-ink truncate">{n.title || 'Untitled note'}</p>
                      <p className="text-[11px] text-ink-muted truncate">{stripFormatting(n.content) || 'Empty note'}</p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Rotating Motivational Quote */}
          {dashboardWidgets.quote && (
            <section className="dn-card p-5 bg-surface-alt/80">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-accent mb-2">Daily Whisper</p>
                  <blockquote className="text-sm font-medium text-ink leading-relaxed italic">
                    “{quote.text}”
                  </blockquote>
                  <p className="text-xs text-ink-muted mt-2">— {quote.author}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setQuoteIdx((i) => (i + 1) % MOTIVATIONAL_QUOTES.length)}
                  aria-label="Show another quote"
                  title="Next quote"
                  className="p-2 rounded-control text-ink-muted hover:text-accent hover:bg-surface transition-colors shrink-0"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {/* Active goal peek if any */}
          {activeGoals.length > 0 && (
            <Link to="/goals" className="dn-card p-4 block hover:border-line-strong">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-secondary">
                  <Target className="h-3.5 w-3.5 text-accent" /> Focus Goal
                </span>
                <span className="text-xs font-bold text-accent">{activeGoals[0].progress}%</span>
              </div>
              <p className="text-sm font-semibold text-ink truncate">{activeGoals[0].title}</p>
              <div className="h-2 rounded-full bg-surface-alt overflow-hidden mt-2">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${activeGoals[0].progress}%`, backgroundColor: activeGoals[0].color || 'var(--accent)' }}
                />
              </div>
            </Link>
          )}
        </div>
      </div>

      <TaskModal open={taskModalOpen} onClose={() => setTaskModalOpen(false)} defaultDate={today} />
    </div>
  );
}
