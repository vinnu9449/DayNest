import React, { useMemo, useState } from 'react';
import {
  Plus,
  Flame,
  Trophy,
  Check,
  Pencil,
  Archive,
  ArchiveRestore,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { ConfirmDialog, EmptyState, FieldLabel, HabitIcon, Modal } from '../components/ui';
import { COLOR_OPTIONS, HABIT_ICON_OPTIONS } from '../lib/constants';
import {
  calculateHabitStreaks,
  formatMonthYear,
  getMonthDays,
  getWeekDates,
  parseLocalDate,
  toLocalDateString,
} from '../lib/dateUtils';

export function HabitsPage() {
  const { habits, habitLogs, createHabit, updateHabit, deleteHabit, toggleHabitLog } = useData();
  const toast = useToast();

  const today = toLocalDateString();
  const [showArchived, setShowArchived] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [habitToDelete, setHabitToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [popKey, setPopKey] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState('daily');
  const [targetPerWeek, setTargetPerWeek] = useState(7);
  const [icon, setIcon] = useState('droplets');
  const [color, setColor] = useState(COLOR_OPTIONS[0]);
  const [saving, setSaving] = useState(false);

  const weekDates = useMemo(() => getWeekDates(today), [today]);
  const monthDays = useMemo(() => getMonthDays(viewMonth.year, viewMonth.month), [viewMonth]);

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

  const openNew = () => {
    setEditingHabit(null);
    setName('');
    setDescription('');
    setFrequency('daily');
    setTargetPerWeek(7);
    setIcon('droplets');
    setColor(COLOR_OPTIONS[0]);
    setModalOpen(true);
  };

  const openEdit = (h) => {
    setEditingHabit(h);
    setName(h.name);
    setDescription(h.description || '');
    setFrequency(h.frequency || 'daily');
    setTargetPerWeek(h.target_per_week || 7);
    setIcon(h.icon || 'sparkles');
    setColor(h.color || COLOR_OPTIONS[0]);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description,
        frequency,
        target_per_week: frequency === 'daily' ? 7 : Number(targetPerWeek) || 3,
        icon,
        color,
      };
      if (editingHabit) {
        await updateHabit(editingHabit.id, payload);
        toast.success('Habit updated!');
      } else {
        await createHabit(payload);
        toast.success('Habit created!');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err.message || 'Could not save habit.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (habitId, dateStr) => {
    if (dateStr > today) return;
    try {
      const res = await toggleHabitLog(habitId, dateStr);
      if (res.completed) {
        const key = `${habitId}-${dateStr}`;
        setPopKey(key);
        setTimeout(() => setPopKey(''), 320);
      }
    } catch (err) {
      toast.error(err.message || 'Could not update habit.');
    }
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

  const shiftMonth = (delta) => {
    setViewMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  // Weekly completion summary across all active habits
  const activeHabits = habits.filter((h) => !h.is_archived);
  const weeklySummary = useMemo(
    () =>
      weekDates.map((dStr) => {
        const completed = activeHabits.filter((h) => logsByHabit.get(h.id)?.has(dStr)).length;
        const pct = activeHabits.length > 0 ? Math.round((completed / activeHabits.length) * 100) : 0;
        return { dateStr: dStr, completed, total: activeHabits.length, pct };
      }),
    [weekDates, activeHabits, logsByHabit]
  );

  return (
    <div className="space-y-5 animate-dn-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink">Habits</h1>
          <p className="text-sm text-ink-muted">Build gentle consistency with daily and weekly streaks.</p>
        </div>
        <div className="flex items-center gap-2">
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

      {/* Weekly Completion Summary */}
      {!showArchived && activeHabits.length > 0 && (
        <section className="dn-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-display font-bold text-ink">This Week’s Summary</h2>
            <span className="text-xs font-semibold text-ink-muted">
              {weeklySummary.reduce((a, b) => a + b.completed, 0)} check-ins completed
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-28">
            {weeklySummary.map((day) => {
              const dt = parseLocalDate(day.dateStr);
              const isToday = day.dateStr === today;
              return (
                <div key={day.dateStr} className="flex flex-col items-center gap-1.5 h-full">
                  <div className="flex-1 w-full max-w-[36px] rounded-control bg-surface-alt overflow-hidden flex items-end">
                    <div
                      className="w-full rounded-control transition-all duration-500"
                      style={{
                        height: `${day.pct}%`,
                        backgroundColor: isToday ? 'var(--accent)' : 'var(--success)',
                        minHeight: day.completed > 0 ? '8px' : '0px',
                      }}
                    />
                  </div>
                  <span className={`text-[11px] font-bold ${isToday ? 'text-accent' : 'text-ink-muted'}`}>
                    {dt.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Habit Cards */}
      {visibleHabits.length === 0 ? (
        <div className="dn-card">
          <EmptyState
            icon={Sparkles}
            title={showArchived ? 'No archived habits' : 'No habits yet'}
            description={
              showArchived
                ? 'Habits you archive will wait quietly here until you restore them.'
                : 'Start small — drinking water, reading 15 minutes, skincare, coding, or walking.'
            }
            actionLabel={showArchived ? undefined : 'Create your first habit'}
            onAction={showArchived ? undefined : openNew}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {visibleHabits.map((habit) => {
            const set = logsByHabit.get(habit.id) || new Set();
            const streaks = calculateHabitStreaks([...set], today);
            const doneToday = set.has(today);
            const doneThisWeek = weekDates.filter((d) => set.has(d)).length;
            const target = habit.frequency === 'weekly' ? habit.target_per_week : 7;

            return (
              <div key={habit.id} className="dn-card p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggle(habit.id, today)}
                      aria-label={`Check off ${habit.name} today`}
                      className={`h-11 w-11 rounded-control flex items-center justify-center shrink-0 transition-all ${
                        doneToday ? 'text-white shadow-soft' : ''
                      } ${popKey === `${habit.id}-${today}` ? 'animate-dn-pop' : ''}`}
                      style={{
                        backgroundColor: doneToday ? habit.color : `${habit.color}1E`,
                        color: doneToday ? '#FFFFFF' : habit.color,
                      }}
                    >
                      {doneToday ? <Check className="h-5 w-5 stroke-[3]" /> : <HabitIcon name={habit.icon} className="h-5 w-5" />}
                    </button>
                    <div className="min-w-0">
                      <h3 className="text-base font-display font-bold text-ink truncate">{habit.name}</h3>
                      <p className="text-xs text-ink-muted truncate">
                        {habit.frequency === 'daily' ? 'Daily habit' : `${target}× per week`}
                        {habit.description ? ` · ${habit.description}` : ''}
                      </p>
                    </div>
                  </div>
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

                {/* Streak Metrics */}
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                    <Flame className="h-4 w-4 text-warning" />
                    {streaks.current} day streak
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-ink-secondary">
                    <Trophy className="h-4 w-4 text-accent" />
                    Best: {streaks.longest}
                  </span>
                  <span className="ml-auto text-ink-muted font-semibold">
                    {doneThisWeek}/{target} this week
                  </span>
                </div>

                {/* Interactive Week Strip */}
                <div className="grid grid-cols-7 gap-1.5">
                  {weekDates.map((dStr) => {
                    const checked = set.has(dStr);
                    const future = dStr > today;
                    const dt = parseLocalDate(dStr);
                    return (
                      <button
                        key={dStr}
                        type="button"
                        disabled={future}
                        onClick={() => handleToggle(habit.id, dStr)}
                        aria-label={`${habit.name} on ${dStr}`}
                        className={`flex flex-col items-center justify-center py-2 rounded-control border text-[11px] font-semibold transition-all ${
                          future
                            ? 'opacity-35 cursor-not-allowed border-line bg-surface-alt/50 text-ink-muted'
                            : checked
                            ? 'text-white border-transparent'
                            : 'border-line bg-surface-alt text-ink-secondary hover:border-line-strong'
                        } ${popKey === `${habit.id}-${dStr}` ? 'animate-dn-pop' : ''}`}
                        style={checked && !future ? { backgroundColor: habit.color } : undefined}
                      >
                        <span className="text-[10px] opacity-80">
                          {dt.toLocaleDateString(undefined, { weekday: 'narrow' })}
                        </span>
                        <span>{dt.getDate()}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Monthly Habit Tracking Grid */}
      {!showArchived && activeHabits.length > 0 && (
        <section className="dn-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-display font-bold text-ink">Monthly Tracking Grid</h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="h-8 w-8 rounded-control flex items-center justify-center hover:bg-surface-alt text-ink-secondary"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-bold text-ink min-w-[130px] text-center">
                {formatMonthYear(viewMonth.year, viewMonth.month)}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="h-8 w-8 rounded-control flex items-center justify-center hover:bg-surface-alt text-ink-secondary"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <table className="w-full border-collapse min-w-[680px]">
              <thead>
                <tr>
                  <th className="text-left text-xs font-semibold text-ink-muted py-1.5 pr-3 sticky left-0 bg-surface z-10 min-w-[150px]">
                    Habit
                  </th>
                  {monthDays.map((dStr) => {
                    const day = Number(dStr.slice(8, 10));
                    const isToday = dStr === today;
                    return (
                      <th
                        key={dStr}
                        className={`text-center text-[10px] font-bold pb-1.5 px-0.5 ${isToday ? 'text-accent' : 'text-ink-muted'}`}
                      >
                        {day}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {activeHabits.map((habit) => {
                  const set = logsByHabit.get(habit.id) || new Set();
                  return (
                    <tr key={habit.id} className="border-t border-line">
                      <td className="py-2 pr-3 sticky left-0 bg-surface z-10">
                        <div className="flex items-center gap-2 max-w-[170px]">
                          <HabitIcon name={habit.icon} className="h-3.5 w-3.5 shrink-0" style={{ color: habit.color }} />
                          <span className="text-xs font-semibold text-ink truncate">{habit.name}</span>
                        </div>
                      </td>
                      {monthDays.map((dStr) => {
                        const checked = set.has(dStr);
                        const future = dStr > today;
                        return (
                          <td key={dStr} className="p-0.5 text-center">
                            <button
                              type="button"
                              disabled={future}
                              onClick={() => handleToggle(habit.id, dStr)}
                              aria-label={`Toggle ${habit.name} on ${dStr}`}
                              className={`h-5 w-5 rounded-[5px] mx-auto block transition-transform ${
                                future ? 'opacity-25 cursor-not-allowed bg-surface-alt' : 'hover:scale-110'
                              }`}
                              style={{
                                backgroundColor: checked ? habit.color : 'var(--bg-surface-alt)',
                                border: checked ? 'none' : '1px solid var(--border-color)',
                              }}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Create / Edit Habit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabit ? 'Edit habit' : 'New habit'}
        subtitle="Keep it small, kind, and easy to repeat."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="habit-name">Habit name</FieldLabel>
            <input
              id="habit-name"
              className="dn-input"
              placeholder="e.g. Drink 8 glasses of water"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="habit-desc" optional>
              Tiny note
            </FieldLabel>
            <input
              id="habit-desc"
              className="dn-input"
              placeholder="e.g. Right after waking up"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="habit-freq">Frequency</FieldLabel>
              <select
                id="habit-freq"
                className="dn-input"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            {frequency === 'weekly' && (
              <div>
                <FieldLabel htmlFor="habit-target">Days per week</FieldLabel>
                <input
                  id="habit-target"
                  type="number"
                  min={1}
                  max={7}
                  className="dn-input"
                  value={targetPerWeek}
                  onChange={(e) => setTargetPerWeek(e.target.value)}
                />
              </div>
            )}
          </div>

          <div>
            <FieldLabel>Choose an icon</FieldLabel>
            <div className="grid grid-cols-7 gap-2">
              {HABIT_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.label}
                  onClick={() => setIcon(opt.id)}
                  className={`h-10 rounded-control flex items-center justify-center border transition-colors ${
                    icon === opt.id
                      ? 'bg-accent-soft border-accent text-accent'
                      : 'bg-surface-alt border-line text-ink-secondary hover:text-ink'
                  }`}
                >
                  <HabitIcon name={opt.id} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <FieldLabel>Choose a color</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Color ${c}`}
                  className="h-8 w-8 rounded-full flex items-center justify-center hover:scale-110 transition-transform"
                  style={{ backgroundColor: c }}
                >
                  {color === c && <Check className="h-4 w-4 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-line">
            <button type="button" onClick={() => setModalOpen(false)} className="dn-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving || !name.trim()} className="dn-btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingHabit ? 'Save changes' : 'Create habit'}
            </button>
          </div>
        </form>
      </Modal>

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
