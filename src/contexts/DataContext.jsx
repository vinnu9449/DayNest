import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { dataService } from '../lib/dataService';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { formatTime12h, toLocalDateString } from '../lib/dateUtils';

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const userId = user?.id || null;

  const [categories, setCategories] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [habits, setHabits] = useState([]);
  const [habitLogs, setHabitLogs] = useState([]);
  const [notes, setNotes] = useState([]);
  const [goals, setGoals] = useState([]);
  const [resolutions, setResolutions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const notifiedRemindersRef = useRef(new Set());

  const refreshAll = useCallback(async () => {
    if (!userId) {
      setCategories([]);
      setTasks([]);
      setHabits([]);
      setHabitLogs([]);
      setNotes([]);
      setGoals([]);
      setResolutions([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await dataService.loadAll(userId);
      setCategories(data.categories);
      setTasks(data.tasks);
      setHabits(data.habits);
      setHabitLogs(data.habitLogs);
      setNotes(data.notes);
      setGoals(data.goals);
      setResolutions(data.resolutions || []);
    } catch (err) {
      console.error('Failed to load planner data:', err);
      setError(err.message || 'Could not load your planner data. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    notifiedRemindersRef.current.clear();
    refreshAll();
  }, [refreshAll]);

  // In-website reminder checker (runs every 30 seconds for today's timed tasks)
  useEffect(() => {
    if (!isAuthenticated || tasks.length === 0) return undefined;

    const checkReminders = () => {
      const now = new Date();
      const today = toLocalDateString(now);
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      for (const task of tasks) {
        if (task.is_completed || task.due_date !== today || !task.due_time) continue;
        if (task.reminder_minutes === null || task.reminder_minutes === undefined) continue;
        const [h, m] = task.due_time.split(':').map(Number);
        if (Number.isNaN(h) || Number.isNaN(m)) continue;
        const taskMinutes = h * 60 + m;
        const triggerMinutes = taskMinutes - Number(task.reminder_minutes);
        const key = `${task.id}-${today}-${triggerMinutes}`;

        if (currentMinutes >= triggerMinutes && currentMinutes <= taskMinutes + 5 && !notifiedRemindersRef.current.has(key)) {
          notifiedRemindersRef.current.add(key);
          const timeLabel = formatTime12h(task.due_time);
          toast.reminder('Upcoming Reminder', `${task.title} — scheduled at ${timeLabel}`);
          if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
            try {
              new window.Notification('DayNest Reminder', { body: `${task.title} (${timeLabel})` });
            } catch {
              // ignore browser notification errors
            }
          }
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, tasks, toast]);

  // --- Categories ---
  const createCategory = useCallback(
    async (payload) => {
      const created = await dataService.createCategory(userId, payload);
      setCategories((prev) => [...prev, created]);
      return created;
    },
    [userId]
  );

  const updateCategory = useCallback(
    async (categoryId, patch) => {
      const updated = await dataService.updateCategory(userId, categoryId, patch);
      setCategories((prev) => prev.map((c) => (c.id === categoryId ? updated : c)));
      return updated;
    },
    [userId]
  );

  const deleteCategory = useCallback(
    async (categoryId) => {
      await dataService.deleteCategory(userId, categoryId);
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      setTasks((prev) => prev.map((t) => (t.category_id === categoryId ? { ...t, category_id: null } : t)));
    },
    [userId]
  );

  // --- Tasks ---
  const createTask = useCallback(
    async (payload) => {
      const created = await dataService.createTask(userId, payload);
      setTasks((prev) => [...prev, created]);
      return created;
    },
    [userId]
  );

  const updateTask = useCallback(
    async (taskId, patch) => {
      const updated = await dataService.updateTask(userId, taskId, patch);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      return updated;
    },
    [userId]
  );

  const toggleTask = useCallback(
    async (task) => {
      const next = !task.is_completed;
      const { updated, spawnedTask } = await dataService.toggleTaskCompletion(userId, task, next);
      setTasks((prev) => {
        const mapped = prev.map((t) => (t.id === task.id ? updated : t));
        return spawnedTask ? [...mapped, spawnedTask] : mapped;
      });
      if (spawnedTask) {
        toast.info(`Next ${task.recurrence} occurrence scheduled for ${spawnedTask.due_date}.`);
      }
      return updated;
    },
    [userId, toast]
  );

  const toggleSubtask = useCallback(
    async (taskId, subtaskId, nextCompleted) => {
      const updated = await dataService.toggleSubtask(userId, subtaskId, nextCompleted);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, subtasks: (t.subtasks || []).map((s) => (s.id === subtaskId ? updated : s)) }
            : t
        )
      );
      return updated;
    },
    [userId]
  );

  const deleteTask = useCallback(
    async (taskId) => {
      await dataService.deleteTask(userId, taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    },
    [userId]
  );

  // --- Habits ---
  const createHabit = useCallback(
    async (payload) => {
      const created = await dataService.createHabit(userId, payload);
      setHabits((prev) => [...prev, created]);
      return created;
    },
    [userId]
  );

  const updateHabit = useCallback(
    async (habitId, patch) => {
      const updated = await dataService.updateHabit(userId, habitId, patch);
      setHabits((prev) => prev.map((h) => (h.id === habitId ? updated : h)));
      return updated;
    },
    [userId]
  );

  const deleteHabit = useCallback(
    async (habitId) => {
      await dataService.deleteHabit(userId, habitId);
      setHabits((prev) => prev.filter((h) => h.id !== habitId));
      setHabitLogs((prev) => prev.filter((l) => l.habit_id !== habitId));
    },
    [userId]
  );

  const toggleHabitLog = useCallback(
    async (habitId, dateStr) => {
      const result = await dataService.toggleHabitLog(userId, habitId, dateStr);
      if (result.completed && result.log) {
        setHabitLogs((prev) => [...prev, result.log]);
      } else {
        setHabitLogs((prev) => prev.filter((l) => !(l.habit_id === habitId && l.completed_date === dateStr)));
      }
      return result;
    },
    [userId]
  );

  // --- Notes ---
  const createNote = useCallback(
    async (payload) => {
      const created = await dataService.createNote(userId, payload);
      setNotes((prev) =>
        [created, ...prev].sort((a, b) => {
          if (Boolean(b.is_pinned) !== Boolean(a.is_pinned)) return b.is_pinned ? 1 : -1;
          return String(b.updated_at).localeCompare(String(a.updated_at));
        })
      );
      return created;
    },
    [userId]
  );

  const updateNote = useCallback(
    async (noteId, patch) => {
      const updated = await dataService.updateNote(userId, noteId, patch);
      setNotes((prev) =>
        prev
          .map((n) => (n.id === noteId ? updated : n))
          .sort((a, b) => {
            if (Boolean(b.is_pinned) !== Boolean(a.is_pinned)) return b.is_pinned ? 1 : -1;
            return String(b.updated_at).localeCompare(String(a.updated_at));
          })
      );
      return updated;
    },
    [userId]
  );

  const deleteNote = useCallback(
    async (noteId) => {
      await dataService.deleteNote(userId, noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    },
    [userId]
  );

  // --- Goals ---
  const createGoal = useCallback(
    async (payload) => {
      const created = await dataService.createGoal(userId, payload);
      setGoals((prev) => [created, ...prev]);
      return created;
    },
    [userId]
  );

  const updateGoal = useCallback(
    async (goalId, patch) => {
      const updated = await dataService.updateGoal(userId, goalId, patch);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
      return updated;
    },
    [userId]
  );

  const deleteGoal = useCallback(
    async (goalId) => {
      await dataService.deleteGoal(userId, goalId);
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
    },
    [userId]
  );

  const recomputeGoal = (goal, nextMilestones) => {
    const progress =
      nextMilestones.length > 0
        ? Math.round((nextMilestones.filter((m) => m.is_completed).length / nextMilestones.length) * 100)
        : goal.progress;
    return { ...goal, milestones: nextMilestones, progress: goal.is_completed ? 100 : progress };
  };

  const addMilestone = useCallback(
    async (goalId, title) => {
      const created = await dataService.addMilestone(userId, goalId, title);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? recomputeGoal(g, [...(g.milestones || []), created]) : g)));
      return created;
    },
    [userId]
  );

  const toggleMilestone = useCallback(
    async (goalId, milestoneId, nextCompleted) => {
      const updated = await dataService.toggleMilestone(userId, milestoneId, nextCompleted);
      setGoals((prev) =>
        prev.map((g) =>
          g.id === goalId
            ? recomputeGoal(
                g,
                (g.milestones || []).map((m) => (m.id === milestoneId ? updated : m))
              )
            : g
        )
      );
      return updated;
    },
    [userId]
  );

  const deleteMilestone = useCallback(
    async (goalId, milestoneId) => {
      await dataService.deleteMilestone(userId, milestoneId);
      setGoals((prev) =>
        prev.map((g) =>
          g.id === goalId
            ? recomputeGoal(
                g,
                (g.milestones || []).filter((m) => m.id !== milestoneId)
              )
            : g
        )
      );
    },
    [userId]
  );

  // --- Yearly Resolutions ---
  const createResolution = useCallback(
    async (payload) => {
      const created = await dataService.createResolution(userId, payload);
      setResolutions((prev) => [...prev, created]);
      return created;
    },
    [userId]
  );

  const updateResolution = useCallback(
    async (resolutionId, patch) => {
      const updated = await dataService.updateResolution(userId, resolutionId, patch);
      setResolutions((prev) => prev.map((r) => (r.id === resolutionId ? updated : r)));
      return updated;
    },
    [userId]
  );

  const deleteResolution = useCallback(
    async (resolutionId) => {
      await dataService.deleteResolution(userId, resolutionId);
      setResolutions((prev) => prev.filter((r) => r.id !== resolutionId));
    },
    [userId]
  );

  // --- Optional Demo Data / Export / Reset ---
  const loadDemoData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await dataService.loadDemoData(userId);
      setCategories(data.categories);
      setTasks(data.tasks);
      setHabits(data.habits);
      setHabitLogs(data.habitLogs);
      setNotes(data.notes);
      setGoals(data.goals);
      setResolutions(data.resolutions || []);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const exportBackup = useCallback(async () => dataService.exportUserData(userId), [userId]);

  const clearLocalData = useCallback(async () => {
    const data = await dataService.clearLocalData(userId);
    setCategories(data.categories);
    setTasks(data.tasks);
    setHabits(data.habits);
    setHabitLogs(data.habitLogs);
    setNotes(data.notes);
    setGoals(data.goals);
    setResolutions(data.resolutions || []);
  }, [userId]);

  const value = {
    categories,
    tasks,
    habits,
    habitLogs,
    notes,
    goals,
    resolutions,
    loading,
    error,
    refreshAll,
    createCategory,
    updateCategory,
    deleteCategory,
    createTask,
    updateTask,
    toggleTask,
    toggleSubtask,
    deleteTask,
    createHabit,
    updateHabit,
    deleteHabit,
    toggleHabitLog,
    createNote,
    updateNote,
    deleteNote,
    createGoal,
    updateGoal,
    deleteGoal,
    addMilestone,
    toggleMilestone,
    deleteMilestone,
    createResolution,
    updateResolution,
    deleteResolution,
    loadDemoData,
    exportBackup,
    clearLocalData,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
