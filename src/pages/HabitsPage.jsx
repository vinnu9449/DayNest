import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Flame,
  Trophy,
  Check,
  Pencil,
  Archive,
  ArchiveRestore,
  Trash2,
  Sparkles,
  Lock,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { ConfirmDialog, EmptyState, HabitIcon } from '../components/ui';
import { YearSelect } from '../components/ui/YearSelect';
import { HabitModal } from '../components/habits/HabitModal';
import {
  calculateHabitStreaks,
  formatDisplayDate,
  getHabitChartYears,
  getMonthWeekRanges,
  getYearlyHeatmapWeeks,
  toLocalDateString,
} from '../lib/dateUtils';

const DAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];

function YearlyHabitHeatmap({ habit, completedSet, year, today }) {
  const { weeks, monthLabels } = useMemo(() => getYearlyHeatmapWeeks(year), [year]);
  const yearPrefix = `${year}-`;
  const completedInYear = useMemo(() => {
    let count = 0;
    for (const d of completedSet) {
      if (d.startsWith(yearPrefix)) count += 1;
    }
    return count;
  }, [completedSet, yearPrefix]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] text-ink-muted">
        <span>
          <strong className="text-ink">{completedInYear}</strong> {completedInYear === 1 ? 'day' : 'days'} completed in {year}
        </span>
        <div className="flex items-center gap-1.5">
          <span>Missed</span>
          <span
            className="h-2.5 w-2.5 rounded-[3px] border border-line"
            style={{ backgroundColor: 'var(--bg-surface-alt)' }}
          />
          <span
            className="h-2.5 w-2.5 rounded-[3px]"
            style={{ backgroundColor: habit.color }}
          />
          <span>Done</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex flex-col min-w-max">
          {/* Month labels (exact 12px column + 3px gap stride matching grid below) */}
          <div className="flex gap-[3px] mb-1 h-4">
            <div className="w-7 pr-1.5 shrink-0" />
            {weeks.map((_, wIdx) => {
              const found = monthLabels.find((m) => m.weekIndex === wIdx);
              return (
                <div key={wIdx} className="w-[12px] shrink-0 text-[10px] font-semibold text-ink-muted whitespace-nowrap overflow-visible">
                  {found ? found.label : ''}
                </div>
              );
            })}
          </div>

          {/* Grid rows: Sun (0) through Sat (6) */}
          <div className="flex gap-[3px]">
            <div className="flex flex-col gap-[3px] pr-1.5 w-7 shrink-0">
              {DAY_LABELS.map((lbl, idx) => (
                <div key={idx} className="h-[12px] text-[9px] leading-[12px] text-ink-muted font-medium">
                  {lbl}
                </div>
              ))}
            </div>

            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[3px]">
                {week.map((dateStr, rIdx) => {
                  if (!dateStr) {
                    return <div key={rIdx} className="h-[12px] w-[12px]" />;
                  }
                  const checked = completedSet.has(dateStr);
                  const isToday = dateStr === today;
                  const isFuture = dateStr > today;
                  const label = formatDisplayDate(dateStr, { month: 'short', day: 'numeric', year: 'numeric' });
                  return (
                    <div
                      key={dateStr}
                      role="img"
                      aria-label={`${label}: ${checked ? 'completed' : isFuture ? 'upcoming' : 'not completed'}`}
                      title={`${label} — ${checked ? 'Completed' : isFuture ? 'Upcoming' : 'Not completed'}`}
                      className={`h-[12px] w-[12px] rounded-[3px] transition-colors ${
                        isFuture ? 'opacity-35' : ''
                      } ${isToday ? 'ring-1 ring-ink/50 ring-offset-1 ring-offset-surface' : ''}`}
                      style={{
                        backgroundColor: checked ? habit.color : 'var(--bg-surface-alt)',
                        border: checked ? 'none' : '1px solid var(--border-color)',
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function WeeklyHabitMonthChart({ habit, completedSet, year, monthIndex, today }) {
  const weekRanges = useMemo(() => getMonthWeekRanges(year, monthIndex), [year, monthIndex]);
  const target = Math.max(1, Number(habit.target_per_week) || 1);

  return (
    <div className="space-y-2">
      {weekRanges.map((wk) => {
        const doneCount = wk.dates.filter((d) => completedSet.has(d)).length;
        const isFutureWeek = wk.startDate > today;
        const metGoal = doneCount >= target;
        const partial = doneCount > 0 && doneCount < target;

        let badgeClass;
        let badgeStyle;

        if (metGoal) {
          badgeClass = 'text-white';
          badgeStyle = { backgroundColor: habit.color };
        } else if (partial) {
          badgeClass = 'text-ink bg-surface border border-line-strong';
        } else if (isFutureWeek) {
          badgeClass = 'bg-surface-alt text-ink-muted border border-line';
        } else {
          badgeClass = 'bg-danger-soft text-danger';
        }

        return (
          <div
            key={wk.weekNumber}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-control bg-surface-alt/70 border border-line"
          >
            <div className="min-w-0 flex items-center gap-2.5">
              <span className="text-xs font-bold text-ink shrink-0">{wk.label}</span>
              <span className="text-[11px] text-ink-muted truncate">{wk.rangeLabel}</span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {/* Always show target dots (1 dot for 1 day/week, n dots for n days/week) */}
              <div className="flex items-center gap-1" aria-hidden="true">
                {Array.from({ length: target }).map((_, idx) => {
                  const filled = idx < doneCount;
                  return (
                    <span
                      key={idx}
                      className="h-2.5 w-2.5 rounded-full transition-colors"
                      style={{
                        backgroundColor: filled ? habit.color : 'transparent',
                        border: filled ? 'none' : '1.5px solid var(--border-strong)',
                      }}
                    />
                  );
                })}
              </div>

              {/* Clean fraction-only indicator (no extra words like "done" / "not done" / "upcoming") */}
              <span
                className={`inline-flex items-center justify-center min-w-[40px] px-2.5 py-0.5 rounded-badge text-[11px] font-bold tabular-nums ${badgeClass}`}
                style={badgeStyle}
                aria-label={`${doneCount} of ${target}`}
              >
                {doneCount}/{target}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function HabitsPage() {
  const { habits, habitLogs, updateHabit, deleteHabit } = useData();
  const toast = useToast();

  const today = toLocalDateString();
  const availableYears = useMemo(() => getHabitChartYears(), []);
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [weeklyMonth, setWeeklyMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [habitToDelete, setHabitToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const logsByHabit = useMemo(() => {
    const map = new Map();
    for (const log of habitLogs) {
      if (!map.has(log.habit_id)) map.set(log.habit_id, new Set());
      map.get(log.habit_id).add(log.completed_date);
    }
    return map;
  }, [habitLogs]);

  const visibleHabits = useMemo(
    () => habits.filter((h) => (showArchived ? h.is_archived : !h.is_archived)),
    [habits, showArchived]
  );

  const dailyHabits = useMemo(() => visibleHabits.filter((h) => h.frequency !== 'weekly'), [visibleHabits]);
  const weeklyHabits = useMemo(() => visibleHabits.filter((h) => h.frequency === 'weekly'), [visibleHabits]);

  const openNew = () => {
    setEditingHabit(null);
    setModalOpen(true);
  };

  const openEdit = (h) => {
    setEditingHabit(h);
    setModalOpen(true);
  };

  const shiftWeeklyMonth = (delta) => {
    setWeeklyMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const handleArchiveToggle = async (habit) => {
    try {
      await updateHabit(habit.id, { is_archived: !habit.is_archived });
      toast.info(habit.is_archived ? `Restored “${habit.name}”.` : `Archived “${habit.name}”.`);
    } catch (err) {
      toast.error(err.message || 'Could not update habit.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!habitToDelete) return;
    setDeleting(true);
    try {
      await deleteHabit(habitToDelete.id);
      toast.info('Habit deleted.');
      setHabitToDelete(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete habit.');
    } finally {
      setDeleting(false);
    }
  };

  const renderHabitHeader = (habit, streaks, doneToday, target) => (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="h-11 w-11 rounded-control flex items-center justify-center shrink-0"
          style={{
            backgroundColor: `${habit.color}20`,
            color: habit.color,
          }}
        >
          <HabitIcon name={habit.icon} className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-display font-bold text-ink">{habit.name}</h3>
            {doneToday && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-badge bg-success-soft text-success text-[10px] font-bold">
                <Check className="h-3 w-3 stroke-[3]" /> Done today
              </span>
            )}
          </div>
          <p className="text-xs text-ink-muted">
            {habit.frequency === 'daily' ? 'Daily habit' : `${target} ${target === 1 ? 'day' : 'days'} per week`}
            {habit.description ? ` · ${habit.description}` : ''}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 ml-auto">
        {habit.frequency !== 'weekly' && (
          <div className="hidden sm:flex items-center gap-4 text-xs pr-2 border-r border-line">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <Flame className="h-4 w-4 text-warning" />
              {streaks.current}d streak
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink-secondary">
              <Trophy className="h-4 w-4 text-accent" />
              Best: {streaks.longest}d
            </span>
          </div>
        )}

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => openEdit(habit)}
            aria-label={`Edit ${habit.name}`}
            className="p-1.5 rounded-md text-ink-muted hover:text-accent hover:bg-accent-soft"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleArchiveToggle(habit)}
            aria-label={habit.is_archived ? `Restore ${habit.name}` : `Archive ${habit.name}`}
            className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-surface-alt"
          >
            {habit.is_archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setHabitToDelete(habit)}
            aria-label={`Delete ${habit.name}`}
            className="p-1.5 rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 animate-dn-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink">Habits</h1>
          <p className="text-sm text-ink-muted">Read-only consistency charts that update automatically from your Dashboard.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="dn-btn-secondary"
          >
            {showArchived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            {showArchived ? 'Active habits' : 'Archived'}
          </button>
          <button type="button" onClick={openNew} className="dn-btn-primary">
            <Plus className="h-4 w-4" />
            New habit
          </button>
        </div>
      </div>

      {/* Info Bar + Year Dropdown for Daily Yearly Heatmaps */}
      <div className="dn-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-ink-secondary">
          <Lock className="h-4 w-4 text-accent shrink-0" />
          <span>
            Charts are <strong className="text-ink">read-only</strong>. Tick today’s habits on your Dashboard — yesterday locks permanently at <strong className="text-ink">12:30 AM</strong>.
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {dailyHabits.length > 0 && (
            <YearSelect
              ariaLabel="Select daily habits year"
              value={selectedYear}
              options={availableYears}
              onChange={setSelectedYear}
            />
          )}
          <Link to="/" className="inline-flex items-center gap-1 text-xs font-bold text-accent hover:underline whitespace-nowrap">
            Daily checklist <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {visibleHabits.length === 0 ? (
        <div className="dn-card">
          <EmptyState
            icon={Sparkles}
            title={showArchived ? 'No archived habits' : 'No habits yet'}
            description={
              showArchived
                ? 'Habits you archive will wait quietly here until you restore them.'
                : 'Add a habit here, then check it off daily from your Dashboard to grow its chart.'
            }
            actionLabel={showArchived ? undefined : 'Create your first habit'}
            onAction={showArchived ? undefined : openNew}
          />
        </div>
      ) : (
        <>
          {/* Daily Habits — Read-Only LeetCode-Style Yearly Heatmaps */}
          {dailyHabits.length > 0 && (
            <section className="space-y-4">
              {dailyHabits.map((habit) => {
                const set = logsByHabit.get(habit.id) || new Set();
                const streaks = calculateHabitStreaks([...set], today);
                const doneToday = set.has(today);

                return (
                  <div key={habit.id} className="dn-card p-4 sm:p-5 space-y-4">
                    {renderHabitHeader(habit, streaks, doneToday, 7)}

                    {/* Mobile Streak Row */}
                    <div className="flex sm:hidden items-center gap-4 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                        <Flame className="h-4 w-4 text-warning" />
                        {streaks.current} day streak
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-ink-secondary">
                        <Trophy className="h-4 w-4 text-accent" />
                        Best: {streaks.longest}
                      </span>
                      <span className="inline-flex items-center gap-1 text-ink-muted ml-auto">
                        <CalendarDays className="h-3.5 w-3.5" /> {selectedYear}
                      </span>
                    </div>

                    <div className="pt-3 border-t border-line">
                      <YearlyHabitHeatmap habit={habit} completedSet={set} year={selectedYear} today={today} />
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* Weekly Habits — Placed at the Bottom with Year Dropdown & Month Arrow Controls */}
          {weeklyHabits.length > 0 && (
            <section className="space-y-4 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-display font-bold text-ink">Weekly Habits</h2>
                  <p className="text-xs text-ink-muted">Week-by-week progress for habits tracked by days per week.</p>
                </div>

                {/* Year dropdown + Month arrow selector */}
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <YearSelect
                    ariaLabel="Select weekly habits year"
                    value={weeklyMonth.year}
                    options={availableYears}
                    onChange={(yr) => setWeeklyMonth((prev) => ({ ...prev, year: yr }))}
                  />

                  <div className="inline-flex items-center gap-0.5 bg-surface border border-line rounded-control px-1 py-0.5">
                    <button
                      type="button"
                      onClick={() => shiftWeeklyMonth(-1)}
                      aria-label="Previous month"
                      className="h-7 w-7 rounded-md flex items-center justify-center text-ink-secondary hover:bg-surface-alt hover:text-ink"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="text-xs font-bold text-ink px-2 min-w-[92px] text-center">
                      {new Date(weeklyMonth.year, weeklyMonth.month, 1).toLocaleDateString(undefined, { month: 'long' })}
                    </span>
                    <button
                      type="button"
                      onClick={() => shiftWeeklyMonth(1)}
                      aria-label="Next month"
                      className="h-7 w-7 rounded-md flex items-center justify-center text-ink-secondary hover:bg-surface-alt hover:text-ink"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {weeklyHabits.map((habit) => {
                  const set = logsByHabit.get(habit.id) || new Set();
                  const streaks = calculateHabitStreaks([...set], today);
                  const doneToday = set.has(today);
                  const target = Math.max(1, Number(habit.target_per_week) || 1);

                  return (
                    <div key={habit.id} className="dn-card p-4 sm:p-5 space-y-4">
                      {renderHabitHeader(habit, streaks, doneToday, target)}
                      <div className="pt-3 border-t border-line">
                        <WeeklyHabitMonthChart
                          habit={habit}
                          completedSet={set}
                          year={weeklyMonth.year}
                          monthIndex={weeklyMonth.month}
                          today={today}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      <HabitModal open={modalOpen} onClose={() => setModalOpen(false)} initialHabit={editingHabit} />

      <ConfirmDialog
        open={Boolean(habitToDelete)}
        onClose={() => setHabitToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete habit?"
        message={`Delete “${habitToDelete?.name}” and its tracking history? Consider archiving if you might return to it later.`}
        busy={deleting}
      />
    </div>
  );
}
