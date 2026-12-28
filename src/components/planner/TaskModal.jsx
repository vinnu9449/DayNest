import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Star, Loader2, Bell, Calendar, CheckSquare } from 'lucide-react';
import { Modal, FieldLabel } from '../ui';
import { RECURRENCE_OPTIONS, REMINDER_OPTIONS } from '../../lib/constants';
import { toLocalDateString } from '../../lib/dateUtils';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';

export function TaskModal({ open, onClose, initialTask = null, defaultDate = null }) {
  const { categories, createTask, updateTask } = useData();
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(toLocalDateString());
  const [dueTime, setDueTime] = useState('');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [priority, setPriority] = useState('medium');
  const [categoryId, setCategoryId] = useState('');
  const [recurrence, setRecurrence] = useState('none');
  const [reminderMinutes, setReminderMinutes] = useState('');
  const [isTopPriority, setIsTopPriority] = useState(false);
  const [isEvent, setIsEvent] = useState(false);
  const [subtasks, setSubtasks] = useState([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialTask) {
      setTitle(initialTask.title || '');
      setDescription(initialTask.description || '');
      setDueDate(initialTask.due_date || toLocalDateString());
      setDueTime(initialTask.due_time || '');
      setDeadlineDate(initialTask.deadline_date || '');
      setPriority(initialTask.priority || 'medium');
      setCategoryId(initialTask.category_id || '');
      setRecurrence(initialTask.recurrence || 'none');
      setReminderMinutes(
        initialTask.reminder_minutes !== null && initialTask.reminder_minutes !== undefined
          ? String(initialTask.reminder_minutes)
          : ''
      );
      setIsTopPriority(Boolean(initialTask.is_top_priority));
      setIsEvent(Boolean(initialTask.is_event));
      setSubtasks((initialTask.subtasks || []).map((s) => ({ ...s })));
    } else {
      setTitle('');
      setDescription('');
      setDueDate(defaultDate || toLocalDateString());
      setDueTime('');
      setDeadlineDate('');
      setPriority('medium');
      setCategoryId(categories[0]?.id || '');
      setRecurrence('none');
      setReminderMinutes('');
      setIsTopPriority(false);
      setIsEvent(false);
      setSubtasks([]);
    }
    setNewSubtask('');
    setError('');
  }, [open, initialTask, defaultDate, categories]);

  const addSubtaskItem = () => {
    const clean = newSubtask.trim();
    if (!clean) return;
    setSubtasks((prev) => [...prev, { title: clean, is_completed: false }]);
    setNewSubtask('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('Please enter a title for your task or event.');
      return;
    }
    if (!dueDate) {
      setError('Please choose a date.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        title: title.trim(),
        description,
        due_date: dueDate,
        due_time: dueTime || null,
        deadline_date: deadlineDate || null,
        priority,
        category_id: categoryId || null,
        recurrence,
        reminder_minutes: dueTime && reminderMinutes !== '' ? Number(reminderMinutes) : null,
        is_top_priority: isTopPriority,
        is_event: isEvent,
        subtasks,
      };
      if (initialTask) {
        await updateTask(initialTask.id, payload);
        toast.success('Task updated!');
      } else {
        await createTask(payload);
        toast.success(isEvent ? 'Event added to your planner!' : 'Task added to your planner!');
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save task.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialTask ? 'Edit task' : 'New task or event'}
      subtitle="All dates and times use your local timezone."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-control bg-danger-soft text-danger text-sm" role="alert">
            {error}
          </div>
        )}

        <div>
          <FieldLabel htmlFor="task-title">Title</FieldLabel>
          <input
            id="task-title"
            className="dn-input"
            placeholder="e.g. Finish study notes"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setIsTopPriority((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-badge text-xs font-semibold border transition-colors ${
              isTopPriority
                ? 'bg-warning-soft text-warning border-warning/30'
                : 'bg-surface-alt text-ink-secondary border-line hover:border-line-strong'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${isTopPriority ? 'fill-current' : ''}`} />
            Top priority
          </button>

          <button
            type="button"
            onClick={() => setIsEvent((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-badge text-xs font-semibold border transition-colors ${
              isEvent
                ? 'bg-accent-soft text-accent border-accent/30'
                : 'bg-surface-alt text-ink-secondary border-line hover:border-line-strong'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Mark as event
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="task-date">Start date</FieldLabel>
            <input
              id="task-date"
              type="date"
              className="dn-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="task-time" optional>
              Time
            </FieldLabel>
            <input
              id="task-time"
              type="time"
              className="dn-input"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="task-priority">Priority</FieldLabel>
            <select
              id="task-priority"
              className="dn-input"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="task-category" optional>
              Category
            </FieldLabel>
            <select
              id="task-category"
              className="dn-input"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="task-deadline" optional>
              End date
            </FieldLabel>
            <input
              id="task-deadline"
              type="date"
              min={dueDate || undefined}
              className="dn-input"
              value={deadlineDate}
              onChange={(e) => setDeadlineDate(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="task-recurrence">Repeat</FieldLabel>
            <select
              id="task-recurrence"
              className="dn-input"
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value)}
            >
              {RECURRENCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="task-reminder" optional>
            <span className="inline-flex items-center gap-1">
              <Bell className="h-3.5 w-3.5" /> In-website reminder
            </span>
          </FieldLabel>
          <select
            id="task-reminder"
            className="dn-input"
            value={reminderMinutes}
            onChange={(e) => setReminderMinutes(e.target.value)}
            disabled={!dueTime}
          >
            {REMINDER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {!dueTime && (
            <p className="text-[11px] text-ink-muted mt-1">Set a time above to enable an in-website reminder.</p>
          )}
        </div>

        <div>
          <FieldLabel htmlFor="task-desc" optional>
            Description
          </FieldLabel>
          <textarea
            id="task-desc"
            rows={2}
            className="dn-input resize-none"
            placeholder="Add extra context or details..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* Subtasks */}
        <div className="pt-1 border-t border-line">
          <FieldLabel optional>
            <span className="inline-flex items-center gap-1">
              <CheckSquare className="h-3.5 w-3.5" /> Subtasks
            </span>
          </FieldLabel>
          <div className="space-y-1.5 mb-2">
            {subtasks.map((sub, idx) => (
              <div key={sub.id || idx} className="flex items-center gap-2 bg-surface-alt px-2.5 py-1.5 rounded-control">
                <input
                  type="checkbox"
                  checked={Boolean(sub.is_completed)}
                  onChange={(e) =>
                    setSubtasks((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, is_completed: e.target.checked } : item))
                    )
                  }
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <input
                  type="text"
                  value={sub.title}
                  onChange={(e) =>
                    setSubtasks((prev) => prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item)))
                  }
                  className="flex-1 bg-transparent text-sm text-ink focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setSubtasks((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove subtask"
                  className="p-1 text-ink-muted hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              className="dn-input flex-1"
              placeholder="Add a smaller step..."
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSubtaskItem();
                }
              }}
            />
            <button type="button" onClick={addSubtaskItem} className="dn-btn-secondary shrink-0 px-3">
              <Plus className="h-4 w-4" /> Add
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-line">
          <button type="button" onClick={onClose} className="dn-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="dn-btn-primary">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {initialTask ? 'Save changes' : 'Add to planner'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
