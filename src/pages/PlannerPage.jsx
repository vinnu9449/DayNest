import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Search,
  Check,
  Star,
  Repeat,
  Clock,
  Pencil,
  Trash2,
  Tags,
  Bell,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CalendarDays,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { ConfirmDialog, EmptyState, PriorityBadge } from '../components/ui';
import { TaskModal } from '../components/planner/TaskModal';
import { CategoryManagerModal } from '../components/planner/CategoryManagerModal';
import {
  addDays,
  formatDisplayDate,
  formatMonthYear,
  formatShortDate,
  formatTime12h,
  getMonthCalendarGrid,
  getWeekDates,
  isOverdue,
  parseLocalDate,
  toLocalDateString,
} from '../lib/dateUtils';

const VIEWS = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'upcoming', label: 'Upcoming' },
];

export function PlannerPage() {
  const [params, setParams] = useSearchParams();
  const initialView = VIEWS.some((v) => v.id === params.get('view')) ? params.get('view') : 'day';
  const { colorMode } = useAuth();
  const { categories, tasks, toggleTask, toggleSubtask, deleteTask, updateTask } = useData();
  const toast = useToast();

  const today = toLocalDateString();
  const [view, setView] = useState(initialView);
  const [anchorDate, setAnchorDate] = useState(today);
  const [search, setSearch] = useState('');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [expandedTaskId, setExpandedTaskId] = useState(null);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [modalDefaultDate, setModalDefaultDate] = useState(today);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const changeView = (next) => {
    setView(next);
    setParams(next === 'day' ? {} : { view: next }, { replace: true });
  };

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
      if (filterCategory !== 'all' && t.category_id !== filterCategory) return false;
      if (filterStatus === 'active' && t.is_completed) return false;
      if (filterStatus === 'completed' && !t.is_completed) return false;
      if (filterStatus === 'overdue' && !isOverdue(t.due_date, t.is_completed, today)) return false;
      if (q) {
        const hay = `${t.title} ${t.description || ''} ${catMap.get(t.category_id)?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, search, filterPriority, filterCategory, filterStatus, catMap, today]);

  const tasksByDate = useMemo(() => {
    const map = new Map();
    for (const t of filteredTasks) {
      if (!map.has(t.due_date)) map.set(t.due_date, []);
      map.get(t.due_date).push(t);
    }
    for (const [, list] of map) {
      list.sort((a, b) => {
        if (a.is_completed !== b.is_completed) return a.is_completed ? 1 : -1;
        return (a.due_time || '99:99').localeCompare(b.due_time || '99:99');
      });
    }
    return map;
  }, [filteredTasks]);

  const anchorObj = parseLocalDate(anchorDate);
  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const monthGrid = useMemo(() => getMonthCalendarGrid(anchorObj.getFullYear(), anchorObj.getMonth()), [anchorObj]);

  const shiftDate = (direction) => {
    if (view === 'week') setAnchorDate((d) => addDays(d, direction * 7));
    else if (view === 'month') {
      const next = new Date(anchorObj.getFullYear(), anchorObj.getMonth() + direction, 1);
      setAnchorDate(toLocalDateString(next));
    } else setAnchorDate((d) => addDays(d, direction));
  };

  const openNewTask = (dateStr = anchorDate) => {
    setEditingTask(null);
    setModalDefaultDate(dateStr);
    setTaskModalOpen(true);
  };

  const openEditTask = (task) => {
    setEditingTask(task);
    setModalDefaultDate(task.due_date);
    setTaskModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!taskToDelete) return;
    setDeleting(true);
    try {
      await deleteTask(taskToDelete.id);
      toast.info('Task deleted.');
      setTaskToDelete(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete task.');
    } finally {
      setDeleting(false);
    }
  };

  const renderTaskRow = (task, showDateBadge = false) => {
    const cat = catMap.get(task.category_id);
    const overdue = isOverdue(task.due_date, task.is_completed, today);
    const subs = task.subtasks || [];
    const isExpanded = expandedTaskId === task.id;

    return (
      <div
        key={task.id}
        className={`rounded-control border p-3.5 transition-all ${
          task.is_completed
            ? 'bg-surface-alt/40 border-line opacity-75'
            : overdue
            ? 'bg-danger-soft/35 border-danger/30'
            : 'bg-surface border-line hover:border-line-strong'
        }`}
      >
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => toggleTask(task)}
            aria-label={`Mark ${task.title} as ${task.is_completed ? 'incomplete' : 'complete'}`}
            className={`mt-0.5 h-5 w-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${
              task.is_completed
                ? 'bg-success border-success text-white animate-dn-pop'
                : 'border-line-strong hover:border-accent'
            }`}
          >
            {task.is_completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className={`text-sm font-semibold break-words ${task.is_completed ? 'line-through text-ink-muted' : 'text-ink'}`}>
                {task.title}
              </p>
              {task.is_event && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-badge bg-accent-soft text-accent text-[10px] font-bold">
                  <Calendar className="h-2.5 w-2.5" /> Event
                </span>
              )}
              <PriorityBadge priority={task.priority} colorMode={colorMode} />
              {cat && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-badge text-[11px] font-semibold"
                  style={{ backgroundColor: `${cat.color}1F`, color: cat.color }}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cat.color }} />
                  {cat.name}
                </span>
              )}
            </div>

            {task.description && <p className="text-xs text-ink-muted mt-1 leading-relaxed">{task.description}</p>}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px] text-ink-muted">
              {(showDateBadge || overdue) && (
                <span className={`inline-flex items-center gap-1 font-semibold ${overdue ? 'text-danger' : ''}`}>
                  {overdue && <AlertCircle className="h-3 w-3" />}
                  {formatShortDate(task.due_date)}
                </span>
              )}
              {task.due_time && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {formatTime12h(task.due_time)}
                </span>
              )}
              {task.deadline_date && (
                <span className="inline-flex items-center gap-1 text-warning font-medium">
                  Due by {formatShortDate(task.deadline_date)}
                </span>
              )}
              {task.recurrence && task.recurrence !== 'none' && (
                <span className="inline-flex items-center gap-1 capitalize">
                  <Repeat className="h-3 w-3" /> {task.recurrence}
                </span>
              )}
              {task.reminder_minutes !== null && task.reminder_minutes !== undefined && task.due_time && (
                <span className="inline-flex items-center gap-1 text-accent">
                  <Bell className="h-3 w-3" /> Reminder
                </span>
              )}
              {subs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                  className="inline-flex items-center gap-0.5 font-semibold text-ink-secondary hover:text-accent"
                >
                  {subs.filter((s) => s.is_completed).length}/{subs.length} subtasks
                  {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </button>
              )}
            </div>

            {isExpanded && subs.length > 0 && (
              <div className="mt-2.5 pl-1 space-y-1.5 border-l-2 border-line">
                {subs.map((sub) => (
                  <label key={sub.id} className="flex items-center gap-2 pl-2.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(sub.is_completed)}
                      onChange={(e) => toggleSubtask(task.id, sub.id, e.target.checked)}
                      className="h-3.5 w-3.5 accent-[var(--accent)]"
                    />
                    <span className={sub.is_completed ? 'line-through text-ink-muted' : 'text-ink-secondary'}>
                      {sub.title}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => updateTask(task.id, { is_top_priority: !task.is_top_priority })}
              aria-label={task.is_top_priority ? 'Remove top priority' : 'Mark as top priority'}
              title="Top priority"
              className={`p-1.5 rounded-md transition-colors ${
                task.is_top_priority ? 'text-warning' : 'text-ink-muted hover:text-warning'
              }`}
            >
              <Star className={`h-4 w-4 ${task.is_top_priority ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => openEditTask(task)}
              aria-label={`Edit ${task.title}`}
              className="p-1.5 rounded-md text-ink-muted hover:text-accent hover:bg-accent-soft transition-colors"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setTaskToDelete(task)}
              aria-label={`Delete ${task.title}`}
              className="p-1.5 rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const overdueList = useMemo(
    () => filteredTasks.filter((t) => isOverdue(t.due_date, t.is_completed, today)).sort((a, b) => a.due_date.localeCompare(b.due_date)),
    [filteredTasks, today]
  );

  const upcomingList = useMemo(
    () =>
      filteredTasks
        .filter((t) => !t.is_completed && t.due_date >= today)
        .sort((a, b) => `${a.due_date}${a.due_time || '99'}`.localeCompare(`${b.due_date}${b.due_time || '99'}`)),
    [filteredTasks, today]
  );

  const dayList = tasksByDate.get(anchorDate) || [];

  return (
    <div className="space-y-5 animate-dn-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink">Planner</h1>
          <p className="text-sm text-ink-muted">Organize tasks, events, deadlines & reminders in your local time.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setCategoryModalOpen(true)} className="dn-btn-secondary">
            <Tags className="h-4 w-4" />
            Categories
          </button>
          <button type="button" onClick={() => openNewTask(anchorDate)} className="dn-btn-primary">
            <Plus className="h-4 w-4" />
            New task
          </button>
        </div>
      </div>

      {/* View Switcher & Date Navigation */}
      <div className="dn-card p-3.5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex bg-surface-alt p-1 rounded-control border border-line overflow-x-auto max-w-full">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => changeView(v.id)}
                className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-[calc(var(--radius-control)-3px)] transition-colors whitespace-nowrap ${
                  view === v.id ? 'bg-surface text-accent shadow-soft' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          {view !== 'upcoming' && (
            <div className="flex items-center justify-between sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => setAnchorDate(today)}
                className="px-3 py-1.5 text-xs font-semibold rounded-control bg-surface-alt border border-line text-ink-secondary hover:text-ink"
              >
                Today
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftDate(-1)}
                  aria-label="Previous"
                  className="h-9 w-9 rounded-control flex items-center justify-center hover:bg-surface-alt text-ink-secondary"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-sm font-bold text-ink min-w-[140px] text-center">
                  {view === 'month'
                    ? formatMonthYear(anchorObj.getFullYear(), anchorObj.getMonth())
                    : view === 'week'
                    ? `${formatShortDate(weekDates[0])} – ${formatShortDate(weekDates[6])}`
                    : formatDisplayDate(anchorDate, { weekday: 'short', month: 'short', day: 'numeric' })}
                </span>
                <button
                  type="button"
                  onClick={() => shiftDate(1)}
                  aria-label="Next"
                  className="h-9 w-9 rounded-control flex items-center justify-center hover:bg-surface-alt text-ink-secondary"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-line">
          <div className="relative">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              className="dn-input pl-9 py-2 text-sm"
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter by status"
            className="dn-input py-2 text-sm"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="overdue">Overdue</option>
          </select>
          <select
            aria-label="Filter by priority"
            className="dn-input py-2 text-sm"
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
          >
            <option value="all">All priorities</option>
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>
          <select
            aria-label="Filter by category"
            className="dn-input py-2 text-sm"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* View Content */}
      {view === 'day' && (
        <section className="dn-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-display font-bold text-ink">
              {anchorDate === today ? 'Today · ' : ''}
              {formatDisplayDate(anchorDate, { weekday: 'long', month: 'long', day: 'numeric' })}
            </h2>
            <span className="text-xs font-semibold text-ink-muted">{dayList.length} items</span>
          </div>

          {dayList.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Nothing scheduled for this day"
              description="Enjoy the breathing room, or add a task or event to plan ahead."
              actionLabel="Add task"
              onAction={() => openNewTask(anchorDate)}
            />
          ) : (
            <div className="space-y-2.5">{dayList.map((t) => renderTaskRow(t, false))}</div>
          )}
        </section>
      )}

      {view === 'week' && (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDates.map((dStr) => {
            const list = tasksByDate.get(dStr) || [];
            const isToday = dStr === today;
            const dt = parseLocalDate(dStr);
            return (
              <div
                key={dStr}
                className={`dn-card p-3 flex flex-col min-h-[160px] ${isToday ? 'ring-2 ring-accent/50' : ''}`}
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-line">
                  <button
                    type="button"
                    onClick={() => {
                      setAnchorDate(dStr);
                      changeView('day');
                    }}
                    className="text-left group"
                  >
                    <p className={`text-[11px] font-bold uppercase ${isToday ? 'text-accent' : 'text-ink-muted'}`}>
                      {dt.toLocaleDateString(undefined, { weekday: 'short' })}
                    </p>
                    <p className="text-lg font-display font-bold text-ink leading-tight group-hover:text-accent">
                      {dt.getDate()}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewTask(dStr)}
                    aria-label={`Add task on ${dStr}`}
                    className="h-7 w-7 rounded-full flex items-center justify-center text-ink-muted hover:text-accent hover:bg-accent-soft transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-1.5 flex-1">
                  {list.length === 0 ? (
                    <p className="text-[11px] text-ink-muted italic pt-1">Free</p>
                  ) : (
                    list.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => openEditTask(t)}
                        className={`w-full text-left p-1.5 rounded-md border text-[11px] transition-colors ${
                          t.is_completed
                            ? 'bg-surface-alt/50 border-line line-through text-ink-muted'
                            : 'bg-surface-alt border-line hover:border-accent/50 text-ink'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: catMap.get(t.category_id)?.color || 'var(--accent)' }}
                          />
                          <span className="font-semibold truncate">{t.title}</span>
                        </div>
                        {t.due_time && <p className="text-[10px] text-ink-muted pl-3.5">{formatTime12h(t.due_time)}</p>}
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {view === 'month' && (
        <section className="dn-card p-3 sm:p-4 overflow-x-auto">
          <div className="min-w-[300px]">
            <div className="grid grid-cols-7 gap-1 mb-1.5">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d} className="text-center text-[11px] font-bold uppercase text-ink-muted py-1">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {monthGrid.map((cell) => {
                const list = tasksByDate.get(cell.dateStr) || [];
                const isToday = cell.dateStr === today;
                const dayNum = parseLocalDate(cell.dateStr).getDate();
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => {
                      setAnchorDate(cell.dateStr);
                      changeView('day');
                    }}
                    className={`min-h-[68px] sm:min-h-[86px] p-1.5 rounded-control border text-left flex flex-col transition-colors ${
                      isToday
                        ? 'bg-accent-soft/70 border-accent'
                        : cell.inMonth
                        ? 'bg-surface border-line hover:bg-surface-alt'
                        : 'bg-surface-alt/40 border-transparent opacity-50'
                    }`}
                  >
                    <span className={`text-xs font-bold mb-1 ${isToday ? 'text-accent' : 'text-ink'}`}>{dayNum}</span>
                    <div className="space-y-0.5 w-full overflow-hidden">
                      {list.slice(0, 2).map((t) => (
                        <div
                          key={t.id}
                          className={`text-[10px] px-1 py-0.5 rounded truncate hidden sm:block ${
                            t.is_completed ? 'line-through opacity-60 bg-surface-alt' : 'font-medium bg-surface-alt text-ink'
                          }`}
                        >
                          {t.title}
                        </div>
                      ))}
                      {list.length > 0 && (
                        <div className="flex flex-wrap gap-0.5 sm:hidden pt-0.5">
                          {list.slice(0, 4).map((t) => (
                            <span
                              key={t.id}
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: catMap.get(t.category_id)?.color || 'var(--accent)' }}
                            />
                          ))}
                        </div>
                      )}
                      {list.length > 2 && (
                        <span className="text-[10px] text-ink-muted font-semibold hidden sm:block">
                          +{list.length - 2} more
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {view === 'upcoming' && (
        <div className="space-y-5">
          {overdueList.length > 0 && (
            <section className="dn-card p-4 sm:p-5 border-danger/30 space-y-3">
              <div className="flex items-center gap-2 text-danger">
                <AlertCircle className="h-5 w-5" />
                <h2 className="text-base font-display font-bold">Overdue ({overdueList.length})</h2>
              </div>
              <div className="space-y-2.5">{overdueList.map((t) => renderTaskRow(t, true))}</div>
            </section>
          )}

          <section className="dn-card p-4 sm:p-5 space-y-3">
            <h2 className="text-base font-display font-bold text-ink">Upcoming ({upcomingList.length})</h2>
            {upcomingList.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No upcoming tasks"
                description="Everything ahead looks clear. Plan a task or event whenever you’re ready."
                actionLabel="Add task"
                onAction={() => openNewTask(today)}
              />
            ) : (
              <div className="space-y-2.5">{upcomingList.map((t) => renderTaskRow(t, true))}</div>
            )}
          </section>
        </div>
      )}

      <TaskModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        initialTask={editingTask}
        defaultDate={modalDefaultDate}
      />
      <CategoryManagerModal open={categoryModalOpen} onClose={() => setCategoryModalOpen(false)} />
      <ConfirmDialog
        open={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete task?"
        message={`Are you sure you want to delete “${taskToDelete?.title}”? This cannot be undone.`}
        busy={deleting}
      />
    </div>
  );
}
