import { describe, it, expect } from 'vitest';
import { authService, dataService } from '../lib/dataService';
import { addDays, toLocalDateString } from '../lib/dateUtils';

describe('Authentication & Session Persistence', () => {
  it('registers a user, persists session across reload, logs out, and logs back in', async () => {
    const reg = await authService.register({
      email: 'alice@daynest.test',
      password: 'password123',
      displayName: 'Alice',
    });
    expect(reg.profile.display_name).toBe('Alice');
    expect(reg.user.email).toBe('alice@daynest.test');

    // Simulates page refresh session hydration
    const session = await authService.getSession();
    expect(session.user.id).toBe(reg.user.id);
    expect(session.profile.display_name).toBe('Alice');

    // Duplicate email rejected
    await expect(
      authService.register({
        email: 'ALICE@daynest.test',
        password: 'password123',
        displayName: 'Alice 2',
      })
    ).rejects.toThrow(/already exists/i);

    await authService.logout();
    expect(await authService.getSession()).toBeNull();

    // Wrong password rejected
    await expect(
      authService.login({ email: 'alice@daynest.test', password: 'wrongpassword' })
    ).rejects.toThrow(/incorrect/i);

    // Valid login succeeds
    const loggedIn = await authService.login({ email: 'alice@daynest.test', password: 'password123' });
    expect(loggedIn.user.id).toBe(reg.user.id);
  });

  it('supports password reset token flow', async () => {
    await authService.register({
      email: 'reset@daynest.test',
      password: 'oldpassword',
      displayName: 'Rhea',
    });
    await authService.logout();

    const resetReq = await authService.sendPasswordReset('reset@daynest.test');
    expect(resetReq.previewResetToken).toBeTruthy();

    await authService.resetPasswordWithToken({
      token: resetReq.previewResetToken,
      newPassword: 'newpassword123',
    });

    await expect(
      authService.login({ email: 'reset@daynest.test', password: 'oldpassword' })
    ).rejects.toThrow();

    const ok = await authService.login({ email: 'reset@daynest.test', password: 'newpassword123' });
    expect(ok.profile.display_name).toBe('Rhea');
  });

  it('persists color mode, accent, and display name preferences', async () => {
    const reg = await authService.register({
      email: 'theme@daynest.test',
      password: 'password123',
      displayName: 'Noah',
    });
    const updated = await authService.updateProfile(reg.user.id, {
      display_name: 'Noah K.',
      accent_color: '#D45A88',
      color_mode: 'dark',
    });
    expect(updated.theme).toBe('cozy');
    expect(updated.accent_color).toBe('#D45A88');
    expect(updated.color_mode).toBe('dark');
    expect(updated.display_name).toBe('Noah K.');

    const hydrated = await authService.getSession();
    expect(hydrated.profile.theme).toBe('cozy');
    expect(hydrated.profile.color_mode).toBe('dark');
  });
});

describe('Data Persistence & Strict Account Isolation', () => {
  it('persists tasks, subtasks, recurring occurrences, habits, notes, and goals', async () => {
    const user = (
      await authService.register({
        email: 'maya@daynest.test',
        password: 'password123',
        displayName: 'Maya',
      })
    ).user;

    // Task with subtasks & recurrence
    const task = await dataService.createTask(user.id, {
      title: 'Water plants',
      due_date: '2026-12-27',
      priority: 'high',
      recurrence: 'weekly',
      subtasks: [{ title: 'Balcony pots', is_completed: false }],
    });
    expect(task.subtasks).toHaveLength(1);

    // Completing recurring task spawns next week's occurrence
    const { spawnedTask } = await dataService.toggleTaskCompletion(user.id, task, true);
    expect(spawnedTask).not.toBeNull();
    expect(spawnedTask.due_date).toBe('2027-01-03');

    // Habit & log (today allowed, locked past date rejected)
    const today = toLocalDateString();
    const habit = await dataService.createHabit(user.id, { name: 'Read 20 pages', frequency: 'daily' });
    await dataService.toggleHabitLog(user.id, habit.id, today);
    await expect(dataService.toggleHabitLog(user.id, habit.id, addDays(today, -3))).rejects.toThrow(/12:30 AM/i);

    // Note
    await dataService.createNote(user.id, {
      title: 'Private journal',
      content: 'Calm evening walk.',
      note_type: 'journal',
      is_pinned: true,
    });

    // Goal & milestones progress math
    const goal = await dataService.createGoal(user.id, {
      title: 'Learn SQL',
      horizon: 'short',
      milestones: [
        { title: 'Tables', is_completed: true },
        { title: 'RLS Policies', is_completed: false },
      ],
    });
    expect(goal.progress).toBe(50);

    // Resolution
    const res = await dataService.createResolution(user.id, { year: 2026, title: 'Read 12 books' });
    await dataService.updateResolution(user.id, res.id, { is_completed: true });

    // Full reload returns all persisted records
    const loaded = await dataService.loadAll(user.id);
    expect(loaded.tasks).toHaveLength(2);
    expect(loaded.habits).toHaveLength(1);
    expect(loaded.habitLogs).toHaveLength(1);
    expect(loaded.notes).toHaveLength(1);
    expect(loaded.goals).toHaveLength(1);
    expect(loaded.goals[0].progress).toBe(50);
    expect(loaded.resolutions).toHaveLength(1);
    expect(loaded.resolutions[0].is_completed).toBe(true);
  });

  it('strictly isolates User A and User B data across all operations', async () => {
    const userA = (
      await authService.register({ email: 'usera@daynest.test', password: 'password123', displayName: 'User A' })
    ).user;
    const taskA = await dataService.createTask(userA.id, { title: 'A secret task', due_date: '2026-12-27' });
    const noteA = await dataService.createNote(userA.id, { title: 'A secret diary', content: 'Top secret' });
    const habitA = await dataService.createHabit(userA.id, { name: 'A secret habit' });
    const goalA = await dataService.createGoal(userA.id, { title: 'A secret goal' });
    const resA = await dataService.createResolution(userA.id, { year: 2026, title: 'A secret resolution' });

    const userB = (
      await authService.register({ email: 'userb@daynest.test', password: 'password123', displayName: 'User B' })
    ).user;
    const dataB = await dataService.loadAll(userB.id);

    // User B sees zero of User A's records
    expect(dataB.tasks).toHaveLength(0);
    expect(dataB.notes).toHaveLength(0);
    expect(dataB.habits).toHaveLength(0);
    expect(dataB.goals).toHaveLength(0);
    expect(dataB.resolutions).toHaveLength(0);

    // User B cannot modify or delete User A's records
    await expect(dataService.updateTask(userB.id, taskA.id, { title: 'Hacked' })).rejects.toThrow();
    await expect(dataService.deleteTask(userB.id, taskA.id)).rejects.toThrow();
    await expect(dataService.updateNote(userB.id, noteA.id, { title: 'Hacked' })).rejects.toThrow();
    await expect(dataService.deleteNote(userB.id, noteA.id)).rejects.toThrow();
    await expect(dataService.deleteHabit(userB.id, habitA.id)).rejects.toThrow();
    await expect(dataService.toggleHabitLog(userB.id, habitA.id, toLocalDateString())).rejects.toThrow();
    await expect(dataService.deleteGoal(userB.id, goalA.id)).rejects.toThrow();
    await expect(dataService.deleteResolution(userB.id, resA.id)).rejects.toThrow();

    // User A's records remain completely untouched
    const dataA = await dataService.loadAll(userA.id);
    expect(dataA.tasks).toHaveLength(1);
    expect(dataA.tasks[0].title).toBe('A secret task');
    expect(dataA.notes[0].title).toBe('A secret diary');
  });
});
