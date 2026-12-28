import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Check,
  Clock,
  Pencil,
  Trash2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { ConfirmDialog, EmptyState } from '../components/ui';
import { TaskModal } from '../components/planner/TaskModal';
import {
  formatDisplayDate,
  formatMonthYear,
  formatShortDate,
  formatTime12h,
  getMonthCalendarGrid,
  isPlanDone,
  parseLocalDate,
  toLocalDateString,
  addDays,
} from '../lib/dateUtils';

export function PlannerPage() {
  const { categories, tasks, createTask, toggleTask, deleteTask } = useData();
  const toast = useToast();

  const today = toLocalDateString();
  const tomorrow = addDays(today, 1);

  const [view, setView] = useState('list'); // 'list' | 'calendar'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'done'
  const [search, setSearch] = useState('');

  // Quick inline add state (start date, optional end date, optional time & description)
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDesc, setQuickDesc] = useState('');
  const [quickDate, setQuickDate] = useState(today);
  const [quickEndDate, setQuickEndDate] = useState('');
  const [quickTime, setQuickTime] = useState('');
  const [adding, setAdding] = useState(false);

  // Calendar month state
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedCalDate, setSelectedCalDate] = useState(today);

  // Edit / Delete modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const activeCount = useMemo(() => tasks.filter((t) => !isPlanDone(t, today)).length, [tasks, today]);
  const doneCount = useMemo(() => tasks.filter((t) => isPlanDone(t, today)).length, [tasks, today]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const done = isPlanDone(t, today);
      if (statusFilter === 'active' && done) return false;
      if (statusFilter === 'done' && !done) return false;
      if (q) {
        const hay = `${t.title} ${t.description || ''} ${catMap.get(t.category_id)?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, statusFilter, search, catMap, today]);

  // Chronological date groups (earliest -> latest)
  const groupedByDate = useMemo(() => {
    const map = new Map();
    for (const t of filteredTasks) {
      const key = t.due_date || today;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(t);
    }
    const sortedDates = [...map.keys()].sort((a, b) => a.localeCompare(b));
    return sortedDates.map((dateStr) => ({
      dateStr,
      items: map.get(dateStr).sort((a, b) => {
        const da = isPlanDone(a, today);
        const db = isPlanDone(b, today);
        if (da !== db) return da ? 1 : -1;
        return (a.due_time || '99:99').localeCompare(b.due_time || '99:99');
      }),
    }));
  }, [filteredTasks, today]);

  const monthGrid = useMemo(() => getMonthCalendarGrid(monthCursor.year, monthCursor.month), [monthCursor]);
  const tasksCountByDate = useMemo(() => {
    const m = new Map();
    for (const t of tasks) {
      if (!t.due_date) continue;
      if (!m.has(t.due_date)) m.set(t.due_date, []);
      m.get(t.due_date).push(t);
    }
    return m;
  }, [tasks]);

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean) return;
    if (quickEndDate && quickDate && quickEndDate < quickDate) {
      toast.error('End date cannot be before start date.');
      return;
    }
    setAdding(true);
    try {
      await createTask({
        title: clean,
        description: quickDesc.trim(),
        due_date: quickDate || today,
        deadline_date: quickEndDate || null,
        due_time: quickTime || null,
        priority: 'medium',
      });
      setQuickTitle('');
      setQuickDesc('');
      setQuickEndDate('');
      setQuickTime('');
      toast.success('Plan added!');
    } catch (err) {
      toast.error(err.message || 'Could not add plan.');
    } finally {
      setAdding(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!taskToDelete) return;
    setDeleting(true);
    try {
      await deleteTask(taskToDelete.id);
      toast.info('Plan deleted.');
      setTaskToDelete(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete plan.');
    } finally {
      setDeleting(false);
    }
  };

  const formatDateHeader = (dateStr) => {
    if (dateStr === today) return `Today · ${formatDisplayDate(dateStr, { weekday: 'short', month: 'short', day: 'numeric' })}`;
    if (dateStr === tomorrow) return `Tomorrow · ${formatDisplayDate(dateStr, { weekday: 'short', month: 'short', day: 'numeric' })}`;
    return formatDisplayDate(dateStr, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: dateStr.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined,
    });
  };

  const renderPlanRow = (task) => {
    const cat = catMap.get(task.category_id);
    const done = isPlanDone(task, today);
    const autoDone = !task.is_completed && done;

    return (
      <div
        key={task.id}
        className={`group flex items-start gap-3 px-3.5 py-3 rounded-control border transition-all ${
          done
            ? 'bg-surface-alt/40 border-line opacity-70'
            : 'bg-surface border-line hover:border-line-strong'
        }`}
      >
        <button
          type="button"
          onClick={() => toggleTask(task)}
          aria-label={`Mark ${task.title} ${done ? 'incomplete' : 'done'}`}
          className={`mt-0.5 h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
            done ? 'bg-success border-success text-white animate-dn-pop' : 'border-line-strong hover:border-accent'
          }`}
        >
          {done && <Check className="h-3 w-3 stroke-[3]" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className={`text-sm font-semibold break-words ${done ? 'line-through text-ink-muted' : 'text-ink'}`}>
              {task.title}
            </span>
            {task.deadline_date && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                <span>{formatShortDate(task.due_date)}</span>
                <ArrowRight className="h-2.5 w-2.5" />
                <span>{formatShortDate(task.deadline_date)}</span>
              </span>
            )}
            {task.due_time && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                <Clock className="h-3 w-3" /> {formatTime12h(task.due_time)}
              </span>
            )}
            {cat && (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-badge"
                style={{ backgroundColor: `${cat.color}1E`, color: cat.color }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cat.color }} />
                {cat.name}
              </span>
            )}
            {autoDone && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-badge bg-success-soft text-success">
                Date passed
              </span>
            )}
          </div>
          {task.description && (
            <p className={`text-xs mt-1 leading-relaxed break-words ${done ? 'text-ink-muted/80' : 'text-ink-secondary'}`}>
              {task.description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => {
              setEditingTask(task);
              setModalOpen(true);
            }}
            aria-label={`Edit ${task.title}`}
            className="p-1.5 rounded-md text-ink-muted hover:text-accent hover:bg-accent-soft"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTaskToDelete(task)}
            aria-label={`Delete ${task.title}`}
            className="p-1.5 rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const selectedDayPlans = (tasksCountByDate.get(selectedCalDate) || []).sort((a, b) =>
    (a.due_time || '99:99').localeCompare(b.due_time || '99:99')
  );

  return (
    <div className="space-y-5 animate-dn-fade-in">
      {/* Minimal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink">Planner</h1>
          <p className="text-sm text-ink-muted">Every plan lined up by date. Past plans move to Done automatically.</p>
        </div>

        <div className="inline-flex bg-surface border border-line rounded-control p-0.5">
          <button
            type="button"
            onClick={() => setView('list')}
            className={`px-3 py-1.5 rounded-[calc(var(--radius-control)-2px)] text-xs font-semibold transition-colors ${
              view === 'list' ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Timeline
          </button>
          <button
            type="button"
            onClick={() => setView('calendar')}
            className={`px-3 py-1.5 rounded-[calc(var(--radius-control)-2px)] text-xs font-semibold transition-colors ${
              view === 'calendar' ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Calendar
          </button>
        </div>
      </div>

      {/* Minimal Inline Quick Add Bar (Title, Description, Start date, End date, Time) */}
      <form onSubmit={handleQuickAdd} className="dn-card p-3.5 space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            className="dn-input flex-1 text-sm py-2"
            placeholder="Plan title..."
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
          />
          <button type="submit" disabled={adding || !quickTitle.trim()} className="dn-btn-primary px-4 shrink-0 text-xs sm:min-h-[40px]">
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Add plan
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            className="dn-input text-xs py-2 sm:col-span-5"
            placeholder="Description (optional)..."
            value={quickDesc}
            onChange={(e) => setQuickDesc(e.target.value)}
          />
          <div className="sm:col-span-3 flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase text-ink-muted shrink-0">Start</span>
            <input
              type="date"
              aria-label="Start date"
              className="dn-input text-xs py-1.5 flex-1 min-w-0"
              value={quickDate}
              onChange={(e) => setQuickDate(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase text-ink-muted shrink-0">End</span>
            <input
              type="date"
              aria-label="End date"
              min={quickDate || undefined}
              className="dn-input text-xs py-1.5 flex-1 min-w-0"
              value={quickEndDate}
              onChange={(e) => setQuickEndDate(e.target.value)}
            />
          </div>
          <input
            type="time"
            aria-label="Plan time"
            className="dn-input text-xs py-1.5 sm:col-span-2"
            value={quickTime}
            onChange={(e) => setQuickTime(e.target.value)}
          />
        </div>
      </form>

      {view === 'list' ? (
        <>
          {/* Minimal Search + 3 Filter Pills */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="inline-flex gap-1.5">
              {[
                { id: 'all', label: `All (${tasks.length})` },
                { id: 'active', label: `Active (${activeCount})` },
                { id: 'done', label: `Done (${doneCount})` },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-badge text-xs font-semibold transition-colors ${
                    statusFilter === pill.id
                      ? 'bg-accent text-accent-ink'
                      : 'bg-surface border border-line text-ink-secondary hover:text-ink'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="relative sm:w-64">
              <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                placeholder="Search plans..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="dn-input pl-9 py-1.5 text-sm"
              />
            </div>
          </div>

          {/* Chronological Date-Sequenced List of ALL Plans */}
          {groupedByDate.length === 0 ? (
            <div className="dn-card">
              <EmptyState
                icon={CalendarDays}
                title={statusFilter === 'done' ? 'No finished plans yet' : 'No plans here'}
                description="Add a plan above with a start date (and optional end date & description)."
              />
            </div>
          ) : (
            <div className="space-y-5">
              {groupedByDate.map(({ dateStr, items }) => {
                const isTodayGroup = dateStr === today;
                const groupDone = items.filter((i) => isPlanDone(i, today)).length;
                return (
                  <section key={dateStr} className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <h2
                        className={`text-xs font-bold uppercase tracking-wider ${
                          isTodayGroup ? 'text-accent' : 'text-ink-muted'
                        }`}
                      >
                        {formatDateHeader(dateStr)}
                      </h2>
                      <span className="text-[11px] font-semibold text-ink-muted">
                        {groupDone}/{items.length}
                      </span>
                    </div>
                    <div className="space-y-2">{items.map(renderPlanRow)}</div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Compact Month Calendar */}
          <section className="lg:col-span-7 dn-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-ink">
                {formatMonthYear(monthCursor.year, monthCursor.month)}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setMonthCursor((p) => {
                      const d = new Date(p.year, p.month - 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })
                  }
                  aria-label="Previous month"
                  className="h-8 w-8 rounded-control flex items-center justify-center hover:bg-surface-alt text-ink-secondary"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMonthCursor((p) => {
                      const d = new Date(p.year, p.month + 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })
                  }
                  aria-label="Next month"
                  className="h-8 w-8 rounded-control flex items-center justify-center hover:bg-surface-alt text-ink-secondary"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-ink-muted">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {monthGrid.map((cell) => {
                const count = (tasksCountByDate.get(cell.dateStr) || []).length;
                const isSelected = cell.dateStr === selectedCalDate;
                const isToday = cell.dateStr === today;
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => {
                      setSelectedCalDate(cell.dateStr);
                      setQuickDate(cell.dateStr);
                    }}
                    className={`aspect-square rounded-control flex flex-col items-center justify-center gap-0.5 text-xs font-bold border transition-colors ${
                      isSelected
                        ? 'bg-accent text-accent-ink border-accent'
                        : isToday
                        ? 'bg-accent-soft text-accent border-accent/40'
                        : cell.inMonth
                        ? 'bg-surface border-line hover:bg-surface-alt text-ink'
                        : 'opacity-40 border-transparent text-ink-muted'
                    }`}
                  >
                    <span>{parseLocalDate(cell.dateStr).getDate()}</span>
                    {count > 0 && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-accent'}`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Selected Day Preview */}
          <section className="lg:col-span-5 dn-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-ink">{formatDateHeader(selectedCalDate)}</h3>
              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setQuickDate(selectedCalDate);
                  setModalOpen(true);
                }}
                className="text-xs font-semibold text-accent hover:underline"
              >
                + Add
              </button>
            </div>
            {selectedDayPlans.length === 0 ? (
              <p className="text-sm text-ink-muted py-6 text-center">No plans on this day.</p>
            ) : (
              <div className="space-y-2">{selectedDayPlans.map(renderPlanRow)}</div>
            )}
          </section>
        </div>
      )}

      <TaskModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTask={editingTask}
        defaultDate={selectedCalDate}
      />

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete plan?"
        message={`Are you sure you want to delete “${taskToDelete?.title}”?`}
        busy={deleting}
      />
    </div>
  );
}
