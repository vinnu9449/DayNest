import { supabase, isSupabaseConfigured } from './supabase';
import { DEFAULT_CATEGORIES, DEFAULT_WIDGETS } from './constants';
import { buildDemoData } from './demoData';
import { getNextRecurrenceDate, isHabitDateEditable, toLocalDateString } from './dateUtils';

// ============================================================================
// DayNest Unified Data Service
// - Uses real Supabase Auth + PostgreSQL (with RLS) when VITE_SUPABASE_URL
//   and VITE_SUPABASE_ANON_KEY are set.
// - Falls back cleanly to isolated per-account Local Preview Mode stored in
//   localStorage so every feature works immediately without paid services or
//   external setup. Every user account is strictly partitioned by user_id.
// ============================================================================

const USERS_KEY = 'daynest_local_users_v1';
const SESSION_KEY = 'daynest_local_session_v1';
const RESET_KEY = 'daynest_local_resets_v1';
const DATA_PREFIX = 'daynest_local_data_v1_';

function uid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

async function hashPassword(password, salt) {
  const input = `${salt}::${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(input);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // fall through to deterministic fallback
    }
  }
  // Simple non-plain fallback only if SubtleCrypto is unavailable in test env
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fb-${(hash >>> 0).toString(16)}`;
}

function readJson(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage, key, value) {
  storage.setItem(key, JSON.stringify(value));
}

function getLocalUsers() {
  return readJson(window.localStorage, USERS_KEY, []);
}

function saveLocalUsers(users) {
  writeJson(window.localStorage, USERS_KEY, users);
}

function getLocalSession() {
  return (
    readJson(window.localStorage, SESSION_KEY, null) ||
    readJson(window.sessionStorage, SESSION_KEY, null)
  );
}

function saveLocalSession(session, rememberMe = true) {
  window.localStorage.removeItem(SESSION_KEY);
  window.sessionStorage.removeItem(SESSION_KEY);
  if (!session) return;
  writeJson(rememberMe ? window.localStorage : window.sessionStorage, SESSION_KEY, session);
}

function emptyUserData(userId) {
  return {
    ownerId: userId,
    categories: DEFAULT_CATEGORIES.map((c) => ({
      id: uid(),
      user_id: userId,
      ...c,
      created_at: new Date().toISOString(),
    })),
    tasks: [],
    subtasks: [],
    habits: [],
    habit_logs: [],
    notes: [],
    goals: [],
    goal_milestones: [],
    resolutions: [],
  };
}

function getUserData(userId) {
  if (!userId) throw new Error('Unauthorized: missing user id.');
  const key = `${DATA_PREFIX}${userId}`;
  const existing = readJson(window.localStorage, key, null);
  if (!existing) {
    const fresh = emptyUserData(userId);
    writeJson(window.localStorage, key, fresh);
    return fresh;
  }
  if (existing.ownerId && existing.ownerId !== userId) {
    throw new Error('Access denied: account isolation violation.');
  }
  return existing;
}

function saveUserData(userId, data) {
  if (!userId) throw new Error('Unauthorized: missing user id.');
  writeJson(window.localStorage, `${DATA_PREFIX}${userId}`, { ...data, ownerId: userId });
}

function assertOwned(item, userId, entityName) {
  if (!item || item.user_id !== userId) {
    throw new Error(`${entityName} not found or access denied.`);
  }
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export function validatePassword(password) {
  if (!password || password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  return null;
}

function sanitizeProfile(userRow) {
  return {
    id: userRow.id,
    email: userRow.email,
    display_name: userRow.display_name || 'Friend',
    theme: 'cozy',
    color_mode: userRow.color_mode || 'light',
    accent_color: userRow.accent_color || null,
    show_stickers: userRow.show_stickers !== false,
    dashboard_widgets: { ...DEFAULT_WIDGETS, ...(userRow.dashboard_widgets || {}) },
    email_verified: Boolean(userRow.email_verified),
    created_at: userRow.created_at,
  };
}

function attachTaskSubtasks(tasks, subtasks) {
  const byTask = new Map();
  for (const s of subtasks) {
    if (!byTask.has(s.task_id)) byTask.set(s.task_id, []);
    byTask.get(s.task_id).push(s);
  }
  return tasks.map((t) => ({
    ...t,
    subtasks: (byTask.get(t.id) || []).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
  }));
}

function attachGoalMilestones(goals, milestones) {
  const byGoal = new Map();
  for (const m of milestones) {
    if (!byGoal.has(m.goal_id)) byGoal.set(m.goal_id, []);
    byGoal.get(m.goal_id).push(m);
  }
  return goals.map((g) => {
    const list = (byGoal.get(g.id) || []).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    const computedProgress =
      list.length > 0
        ? Math.round((list.filter((m) => m.is_completed).length / list.length) * 100)
        : g.progress ?? 0;
    return { ...g, milestones: list, progress: g.is_completed ? 100 : computedProgress };
  });
}

// ============================================================================
// AUTH API
// ============================================================================

export const authService = {
  mode: isSupabaseConfigured ? 'supabase' : 'local',

  async getSession() {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!data.session) return null;
      const profile = await this.fetchOrCreateSupabaseProfile(data.session.user);
      return { user: data.session.user, profile };
    }

    const session = getLocalSession();
    if (!session?.userId) return null;
    const users = getLocalUsers();
    const found = users.find((u) => u.id === session.userId);
    if (!found) {
      saveLocalSession(null);
      return null;
    }
    return {
      user: { id: found.id, email: found.email, email_confirmed_at: found.email_verified ? found.created_at : null },
      profile: sanitizeProfile(found),
    };
  },

  async fetchOrCreateSupabaseProfile(user) {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (error) throw error;
    if (data) {
      return sanitizeProfile({ ...data, email_verified: Boolean(user.email_confirmed_at) });
    }
    const fallbackName =
      user.user_metadata?.display_name ||
      user.user_metadata?.full_name ||
      (user.email ? user.email.split('@')[0] : 'Friend');
    const { data: created, error: insertError } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        email: user.email,
        display_name: fallbackName,
        dashboard_widgets: DEFAULT_WIDGETS,
      })
      .select('*')
      .single();
    if (insertError) throw insertError;
    return sanitizeProfile({ ...created, email_verified: Boolean(user.email_confirmed_at) });
  },

  async register({ email, password, displayName }) {
    const cleanEmail = normalizeEmail(email);
    const cleanName = String(displayName || '').trim() || cleanEmail.split('@')[0] || 'Friend';
    if (!validateEmail(cleanEmail)) throw new Error('Please enter a valid email address.');
    const pwErr = validatePassword(password);
    if (pwErr) throw new Error(pwErr);

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { display_name: cleanName },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });
      if (error) throw error;
      const needsEmailVerification = !data.session;
      if (needsEmailVerification) {
        return {
          needsEmailVerification: true,
          user: data.user,
          profile: null,
          message: 'Account created! Please check your email to verify your address before signing in.',
        };
      }
      const profile = await this.fetchOrCreateSupabaseProfile(data.user);
      return { needsEmailVerification: false, user: data.user, profile };
    }

    // Local preview mode
    const users = getLocalUsers();
    if (users.some((u) => u.email === cleanEmail)) {
      throw new Error('An account with this email already exists.');
    }
    const id = uid();
    const salt = uid();
    const passwordHash = await hashPassword(password, salt);
    const now = new Date().toISOString();
    const newUser = {
      id,
      email: cleanEmail,
      display_name: cleanName,
      passwordHash,
      salt,
      theme: 'cozy',
      color_mode: 'light',
      accent_color: null,
      show_stickers: true,
      dashboard_widgets: { ...DEFAULT_WIDGETS },
      email_verified: false,
      created_at: now,
    };
    saveLocalUsers([...users, newUser]);
    // Provision an empty, completely isolated private workspace
    saveUserData(id, emptyUserData(id));
    saveLocalSession({ userId: id, createdAt: now }, true);

    return {
      needsEmailVerification: false,
      localVerificationNotice: true,
      user: { id, email: cleanEmail, email_confirmed_at: null },
      profile: sanitizeProfile(newUser),
    };
  },

  async login({ email, password, rememberMe = true }) {
    const cleanEmail = normalizeEmail(email);
    if (!validateEmail(cleanEmail)) throw new Error('Please enter a valid email address.');
    if (!password) throw new Error('Please enter your password.');

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) throw error;
      const profile = await this.fetchOrCreateSupabaseProfile(data.user);
      return { user: data.user, profile };
    }

    const users = getLocalUsers();
    const found = users.find((u) => u.email === cleanEmail);
    if (!found) throw new Error('Incorrect email or password.');
    const candidateHash = await hashPassword(password, found.salt);
    if (candidateHash !== found.passwordHash) {
      throw new Error('Incorrect email or password.');
    }
    saveLocalSession({ userId: found.id, createdAt: new Date().toISOString() }, rememberMe);
    return {
      user: { id: found.id, email: found.email, email_confirmed_at: found.email_verified ? found.created_at : null },
      profile: sanitizeProfile(found),
    };
  },

  async loginWithGoogle() {
    if (!isSupabaseConfigured) {
      throw new Error('Google login requires Supabase configuration (see README.md).');
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` },
    });
    if (error) throw error;
  },

  async logout() {
    if (isSupabaseConfigured) {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      return;
    }
    saveLocalSession(null);
  },

  async sendPasswordReset(email) {
    const cleanEmail = normalizeEmail(email);
    if (!validateEmail(cleanEmail)) throw new Error('Please enter a valid email address.');

    if (isSupabaseConfigured) {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      return {
        message: 'If an account matches that email, a password reset link has been sent.',
      };
    }

    const users = getLocalUsers();
    const found = users.find((u) => u.email === cleanEmail);
    if (found) {
      const token = uid();
      const resets = readJson(window.localStorage, RESET_KEY, {});
      resets[token] = { userId: found.id, email: cleanEmail, expiresAt: Date.now() + 30 * 60 * 1000 };
      writeJson(window.localStorage, RESET_KEY, resets);
      return {
        message: 'Preview Mode: No real email was sent. Use the reset link below to test resetting your password.',
        previewResetToken: token,
      };
    }
    return {
      message: 'If an account matches that email, a password reset link has been sent.',
    };
  },

  async resetPasswordWithToken({ token, newPassword }) {
    const pwErr = validatePassword(newPassword);
    if (pwErr) throw new Error(pwErr);

    if (isSupabaseConfigured) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      return true;
    }

    const resets = readJson(window.localStorage, RESET_KEY, {});
    const record = resets[token];
    if (!record || record.expiresAt < Date.now()) {
      throw new Error('This password reset link is invalid or has expired.');
    }
    const users = getLocalUsers();
    const idx = users.findIndex((u) => u.id === record.userId);
    if (idx === -1) throw new Error('Account not found.');
    const salt = uid();
    users[idx] = {
      ...users[idx],
      salt,
      passwordHash: await hashPassword(newPassword, salt),
    };
    saveLocalUsers(users);
    delete resets[token];
    writeJson(window.localStorage, RESET_KEY, resets);
    return true;
  },

  async changePassword({ currentPassword, newPassword, userId }) {
    const pwErr = validatePassword(newPassword);
    if (pwErr) throw new Error(pwErr);

    if (isSupabaseConfigured) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      return true;
    }

    const users = getLocalUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('Account not found.');
    if (currentPassword !== undefined) {
      const checkHash = await hashPassword(currentPassword, users[idx].salt);
      if (checkHash !== users[idx].passwordHash) {
        throw new Error('Current password is incorrect.');
      }
    }
    const salt = uid();
    users[idx] = {
      ...users[idx],
      salt,
      passwordHash: await hashPassword(newPassword, salt),
    };
    saveLocalUsers(users);
    return true;
  },

  async resendVerificationEmail(email, userId) {
    if (isSupabaseConfigured) {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: normalizeEmail(email),
        options: { emailRedirectTo: `${window.location.origin}/login` },
      });
      if (error) throw error;
      return { message: 'Verification email resent! Please check your inbox and spam folder.' };
    }

    // Local preview mode: mark verified immediately on explicit click
    const users = getLocalUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx !== -1) {
      users[idx] = { ...users[idx], email_verified: true };
      saveLocalUsers(users);
      return {
        verifiedLocally: true,
        profile: sanitizeProfile(users[idx]),
        message: 'Email marked as verified in Local Preview Mode.',
      };
    }
    return { message: 'Account not found.' };
  },

  async updateProfile(userId, patch) {
    const allowed = {};
    if (patch.display_name !== undefined) {
      const clean = String(patch.display_name).trim();
      if (!clean) throw new Error('Display name cannot be empty.');
      allowed.display_name = clean.slice(0, 60);
    }
    if (patch.theme !== undefined) {
      allowed.theme = 'cozy';
    }
    if (patch.color_mode !== undefined && ['light', 'dark'].includes(patch.color_mode)) {
      allowed.color_mode = patch.color_mode;
    }
    if (patch.accent_color !== undefined) {
      allowed.accent_color = patch.accent_color || null;
    }
    if (patch.show_stickers !== undefined) {
      allowed.show_stickers = Boolean(patch.show_stickers);
    }
    if (patch.dashboard_widgets !== undefined) {
      allowed.dashboard_widgets = { ...DEFAULT_WIDGETS, ...patch.dashboard_widgets };
    }

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('profiles')
        .update(allowed)
        .eq('id', userId)
        .select('*')
        .single();
      if (error) throw error;
      const { data: userRes } = await supabase.auth.getUser();
      return sanitizeProfile({ ...data, email_verified: Boolean(userRes?.user?.email_confirmed_at) });
    }

    const users = getLocalUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('Account not found.');
    users[idx] = { ...users[idx], ...allowed };
    saveLocalUsers(users);
    return sanitizeProfile(users[idx]);
  },
};

// ============================================================================
// DATA API (Categories, Tasks, Subtasks, Habits, Habit Logs, Notes, Goals)
// ============================================================================

export const dataService = {
  // Helper to paginate past Supabase PostgREST's default 1,000-row response cap
  // so multi-year habit heatmaps never silently truncate older check-ins.
  async fetchAllHabitLogs(userId) {
    const pageSize = 1000;
    let from = 0;
    const all = [];
    while (true) {
      const { data, error } = await supabase
        .from('habit_logs')
        .select('*')
        .eq('user_id', userId)
        .order('completed_date', { ascending: true })
        .range(from, from + pageSize - 1);
      if (error) throw error;
      const chunk = data || [];
      all.push(...chunk);
      if (chunk.length < pageSize) break;
      from += pageSize;
    }
    return all;
  },

  async loadAll(userId) {
    if (!userId) throw new Error('Unauthorized.');

    if (isSupabaseConfigured) {
      const [cats, tasks, subtasks, habits, logs, notes, goals, milestones, resolutions] = await Promise.all([
        supabase.from('categories').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
        supabase.from('tasks').select('*').eq('user_id', userId).order('due_date', { ascending: true }),
        supabase.from('subtasks').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
        supabase.from('habits').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
        this.fetchAllHabitLogs(userId),
        supabase.from('notes').select('*').eq('user_id', userId).order('is_pinned', { ascending: false }).order('updated_at', { ascending: false }),
        supabase.from('goals').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
        supabase.from('goal_milestones').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
        supabase.from('resolutions').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
      ]);

      for (const r of [cats, tasks, subtasks, habits, notes, goals, milestones, resolutions]) {
        if (r.error) throw r.error;
      }

      // Ensure starter categories exist even if trigger didn't run on an older account
      let categories = cats.data || [];
      if (categories.length === 0) {
        const { data: seeded } = await supabase
          .from('categories')
          .insert(DEFAULT_CATEGORIES.map((c) => ({ user_id: userId, ...c })))
          .select('*');
        if (seeded) categories = seeded;
      }

      return {
        categories,
        tasks: attachTaskSubtasks(tasks.data || [], subtasks.data || []),
        habits: habits.data || [],
        habitLogs: logs,
        notes: notes.data || [],
        goals: attachGoalMilestones(goals.data || [], milestones.data || []),
        resolutions: resolutions.data || [],
      };
    }

    const db = getUserData(userId);
    return {
      categories: db.categories,
      tasks: attachTaskSubtasks(db.tasks, db.subtasks),
      habits: db.habits,
      habitLogs: db.habit_logs,
      notes: [...db.notes].sort((a, b) => {
        if (Boolean(b.is_pinned) !== Boolean(a.is_pinned)) return b.is_pinned ? 1 : -1;
        return String(b.updated_at).localeCompare(String(a.updated_at));
      }),
      goals: attachGoalMilestones(db.goals, db.goal_milestones),
      resolutions: db.resolutions || [],
    };
  },

  // --- Categories ---
  async createCategory(userId, payload) {
    const name = String(payload.name || '').trim();
    if (!name) throw new Error('Category name is required.');
    const row = {
      user_id: userId,
      name: name.slice(0, 40),
      color: payload.color || '#8262D9',
      icon: payload.icon || 'tag',
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('categories').insert(row).select('*').single();
      if (error) throw error;
      return data;
    }

    const db = getUserData(userId);
    if (db.categories.some((c) => c.name.toLowerCase() === row.name.toLowerCase())) {
      throw new Error('You already have a category with that name.');
    }
    const created = { id: uid(), ...row, created_at: new Date().toISOString() };
    db.categories.push(created);
    saveUserData(userId, db);
    return created;
  },

  async updateCategory(userId, categoryId, patch) {
    const updates = {};
    if (patch.name !== undefined) {
      const name = String(patch.name).trim();
      if (!name) throw new Error('Category name cannot be empty.');
      updates.name = name.slice(0, 40);
    }
    if (patch.color !== undefined) updates.color = patch.color;
    if (patch.icon !== undefined) updates.icon = patch.icon;

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('categories')
        .update(updates)
        .eq('id', categoryId)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }

    const db = getUserData(userId);
    const idx = db.categories.findIndex((c) => c.id === categoryId);
    if (idx === -1) throw new Error('Category not found.');
    assertOwned(db.categories[idx], userId, 'Category');
    db.categories[idx] = { ...db.categories[idx], ...updates };
    saveUserData(userId, db);
    return db.categories[idx];
  },

  async deleteCategory(userId, categoryId) {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('categories').delete().eq('id', categoryId).eq('user_id', userId);
      if (error) throw error;
      return true;
    }
    const db = getUserData(userId);
    const item = db.categories.find((c) => c.id === categoryId);
    assertOwned(item, userId, 'Category');
    db.categories = db.categories.filter((c) => c.id !== categoryId);
    db.tasks = db.tasks.map((t) => (t.category_id === categoryId ? { ...t, category_id: null } : t));
    saveUserData(userId, db);
    return true;
  },

  // --- Tasks & Subtasks ---
  async createTask(userId, payload) {
    const title = String(payload.title || '').trim();
    if (!title) throw new Error('Task title is required.');
    const taskRow = {
      user_id: userId,
      category_id: payload.category_id || null,
      title: title.slice(0, 180),
      description: String(payload.description || '').trim(),
      due_date: payload.due_date || toLocalDateString(),
      due_time: payload.due_time || null,
      deadline_date: payload.deadline_date || null,
      priority: ['low', 'medium', 'high'].includes(payload.priority) ? payload.priority : 'medium',
      is_top_priority: Boolean(payload.is_top_priority),
      is_event: Boolean(payload.is_event),
      is_completed: Boolean(payload.is_completed),
      completed_at: payload.is_completed ? new Date().toISOString() : null,
      recurrence: ['none', 'daily', 'weekly', 'monthly'].includes(payload.recurrence) ? payload.recurrence : 'none',
      reminder_minutes:
        payload.reminder_minutes !== '' && payload.reminder_minutes !== null && payload.reminder_minutes !== undefined
          ? Number(payload.reminder_minutes)
          : null,
    };

    const incomingSubtasks = (payload.subtasks || [])
      .map((s) => ({ title: String(s.title || '').trim(), is_completed: Boolean(s.is_completed) }))
      .filter((s) => s.title.length > 0);

    if (isSupabaseConfigured) {
      const { data: createdTask, error } = await supabase.from('tasks').insert(taskRow).select('*').single();
      if (error) throw error;
      let createdSubtasks = [];
      if (incomingSubtasks.length > 0) {
        const { data: subData, error: subErr } = await supabase
          .from('subtasks')
          .insert(
            incomingSubtasks.map((s, idx) => ({
              user_id: userId,
              task_id: createdTask.id,
              title: s.title,
              is_completed: s.is_completed,
              sort_order: idx,
            }))
          )
          .select('*');
        if (subErr) throw subErr;
        createdSubtasks = subData || [];
      }
      return { ...createdTask, subtasks: createdSubtasks };
    }

    const db = getUserData(userId);
    const now = new Date().toISOString();
    const createdTask = { id: uid(), ...taskRow, created_at: now, updated_at: now };
    db.tasks.push(createdTask);
    const createdSubtasks = incomingSubtasks.map((s, idx) => {
      const sub = {
        id: uid(),
        user_id: userId,
        task_id: createdTask.id,
        title: s.title,
        is_completed: s.is_completed,
        sort_order: idx,
        created_at: now,
      };
      db.subtasks.push(sub);
      return sub;
    });
    saveUserData(userId, db);
    return { ...createdTask, subtasks: createdSubtasks };
  },

  async updateTask(userId, taskId, patch) {
    const allowed = {};
    if (patch.title !== undefined) {
      const clean = String(patch.title).trim();
      if (!clean) throw new Error('Task title cannot be empty.');
      allowed.title = clean.slice(0, 180);
    }
    for (const key of [
      'category_id',
      'description',
      'due_date',
      'due_time',
      'deadline_date',
      'priority',
      'is_top_priority',
      'is_event',
      'is_completed',
      'completed_at',
      'recurrence',
    ]) {
      if (patch[key] !== undefined) allowed[key] = patch[key] === '' ? null : patch[key];
    }
    if (allowed.description === null) allowed.description = '';
    if (patch.reminder_minutes !== undefined) {
      allowed.reminder_minutes =
        patch.reminder_minutes === '' || patch.reminder_minutes === null ? null : Number(patch.reminder_minutes);
    }
    if (patch.is_completed !== undefined) {
      allowed.completed_at = patch.is_completed ? new Date().toISOString() : null;
    }

    if (isSupabaseConfigured) {
      const { data: updated, error } = await supabase
        .from('tasks')
        .update(allowed)
        .eq('id', taskId)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw error;

      let nextSubtasks = null;
      if (Array.isArray(patch.subtasks)) {
        await supabase.from('subtasks').delete().eq('task_id', taskId).eq('user_id', userId);
        const cleanSubs = patch.subtasks
          .map((s) => ({ title: String(s.title || '').trim(), is_completed: Boolean(s.is_completed) }))
          .filter((s) => s.title.length > 0);
        if (cleanSubs.length > 0) {
          const { data: inserted, error: subErr } = await supabase
            .from('subtasks')
            .insert(
              cleanSubs.map((s, idx) => ({
                user_id: userId,
                task_id: taskId,
                title: s.title,
                is_completed: s.is_completed,
                sort_order: idx,
              }))
            )
            .select('*');
          if (subErr) throw subErr;
          nextSubtasks = inserted || [];
        } else {
          nextSubtasks = [];
        }
      } else {
        const { data: existingSubs } = await supabase
          .from('subtasks')
          .select('*')
          .eq('task_id', taskId)
          .eq('user_id', userId)
          .order('sort_order', { ascending: true });
        nextSubtasks = existingSubs || [];
      }
      return { ...updated, subtasks: nextSubtasks };
    }

    const db = getUserData(userId);
    const idx = db.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) throw new Error('Task not found.');
    assertOwned(db.tasks[idx], userId, 'Task');
    const updated = { ...db.tasks[idx], ...allowed, updated_at: new Date().toISOString() };
    db.tasks[idx] = updated;

    if (Array.isArray(patch.subtasks)) {
      db.subtasks = db.subtasks.filter((s) => s.task_id !== taskId);
      const cleanSubs = patch.subtasks
        .map((s) => ({ title: String(s.title || '').trim(), is_completed: Boolean(s.is_completed) }))
        .filter((s) => s.title.length > 0);
      cleanSubs.forEach((s, i) => {
        db.subtasks.push({
          id: uid(),
          user_id: userId,
          task_id: taskId,
          title: s.title,
          is_completed: s.is_completed,
          sort_order: i,
          created_at: new Date().toISOString(),
        });
      });
    }

    saveUserData(userId, db);
    const taskSubtasks = db.subtasks
      .filter((s) => s.task_id === taskId)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    return { ...updated, subtasks: taskSubtasks };
  },

  async toggleTaskCompletion(userId, task, nextCompleted) {
    assertOwned(task, userId, 'Task');
    const updated = await this.updateTask(userId, task.id, { is_completed: nextCompleted });

    // Spawn the next recurring occurrence automatically when completing a recurring task
    let spawnedTask = null;
    if (nextCompleted && task.recurrence && task.recurrence !== 'none') {
      const nextDate = getNextRecurrenceDate(task.due_date, task.recurrence);
      if (nextDate) {
        const all = await this.loadAll(userId);
        const alreadyExists = all.tasks.some(
          (t) =>
            !t.is_completed &&
            t.title === task.title &&
            t.due_date === nextDate &&
            t.recurrence === task.recurrence
        );
        if (!alreadyExists) {
          spawnedTask = await this.createTask(userId, {
            title: task.title,
            description: task.description,
            category_id: task.category_id,
            due_date: nextDate,
            due_time: task.due_time,
            priority: task.priority,
            is_top_priority: false,
            is_event: task.is_event,
            recurrence: task.recurrence,
            reminder_minutes: task.reminder_minutes,
            subtasks: (task.subtasks || []).map((s) => ({ title: s.title, is_completed: false })),
          });
        }
      }
    }

    return { updated, spawnedTask };
  },

  async toggleSubtask(userId, subtaskId, nextCompleted) {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('subtasks')
        .update({ is_completed: nextCompleted })
        .eq('id', subtaskId)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }
    const db = getUserData(userId);
    const idx = db.subtasks.findIndex((s) => s.id === subtaskId);
    if (idx === -1) throw new Error('Subtask not found.');
    assertOwned(db.subtasks[idx], userId, 'Subtask');
    db.subtasks[idx] = { ...db.subtasks[idx], is_completed: nextCompleted };
    saveUserData(userId, db);
    return db.subtasks[idx];
  },

  async deleteTask(userId, taskId) {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('tasks').delete().eq('id', taskId).eq('user_id', userId);
      if (error) throw error;
      return true;
    }
    const db = getUserData(userId);
    const item = db.tasks.find((t) => t.id === taskId);
    assertOwned(item, userId, 'Task');
    db.tasks = db.tasks.filter((t) => t.id !== taskId);
    db.subtasks = db.subtasks.filter((s) => s.task_id !== taskId);
    saveUserData(userId, db);
    return true;
  },

  // --- Habits & Logs ---
  async createHabit(userId, payload) {
    const name = String(payload.name || '').trim();
    if (!name) throw new Error('Habit name is required.');
    const frequency = payload.frequency === 'weekly' ? 'weekly' : 'daily';
    const row = {
      user_id: userId,
      name: name.slice(0, 100),
      description: String(payload.description || '').trim(),
      frequency,
      target_per_week: frequency === 'daily' ? 7 : Math.max(1, Math.min(7, Number(payload.target_per_week) || 3)),
      icon: payload.icon || 'sparkles',
      color: payload.color || '#8262D9',
      is_archived: false,
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('habits').insert(row).select('*').single();
      if (error) throw error;
      return data;
    }
    const db = getUserData(userId);
    const now = new Date().toISOString();
    const created = { id: uid(), ...row, created_at: now, updated_at: now };
    db.habits.push(created);
    saveUserData(userId, db);
    return created;
  },

  async updateHabit(userId, habitId, patch) {
    const allowed = {};
    if (patch.name !== undefined) {
      const clean = String(patch.name).trim();
      if (!clean) throw new Error('Habit name cannot be empty.');
      allowed.name = clean.slice(0, 100);
    }
    if (patch.description !== undefined) allowed.description = String(patch.description || '').trim();
    if (patch.frequency !== undefined) allowed.frequency = patch.frequency === 'weekly' ? 'weekly' : 'daily';
    if (patch.target_per_week !== undefined) {
      allowed.target_per_week = Math.max(1, Math.min(7, Number(patch.target_per_week) || 7));
    }
    if (patch.icon !== undefined) allowed.icon = patch.icon;
    if (patch.color !== undefined) allowed.color = patch.color;
    if (patch.is_archived !== undefined) allowed.is_archived = Boolean(patch.is_archived);

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('habits')
        .update(allowed)
        .eq('id', habitId)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }
    const db = getUserData(userId);
    const idx = db.habits.findIndex((h) => h.id === habitId);
    if (idx === -1) throw new Error('Habit not found.');
    assertOwned(db.habits[idx], userId, 'Habit');
    db.habits[idx] = { ...db.habits[idx], ...allowed, updated_at: new Date().toISOString() };
    saveUserData(userId, db);
    return db.habits[idx];
  },

  async deleteHabit(userId, habitId) {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('habits').delete().eq('id', habitId).eq('user_id', userId);
      if (error) throw error;
      return true;
    }
    const db = getUserData(userId);
    const item = db.habits.find((h) => h.id === habitId);
    assertOwned(item, userId, 'Habit');
    db.habits = db.habits.filter((h) => h.id !== habitId);
    db.habit_logs = db.habit_logs.filter((l) => l.habit_id !== habitId);
    saveUserData(userId, db);
    return true;
  },

  async toggleHabitLog(userId, habitId, dateStr, options = {}) {
    if (!options.allowHistorical && !isHabitDateEditable(dateStr, options.now || new Date())) {
      throw new Error("Past habit records are locked after 12:30 AM and can't be modified.");
    }

    if (isSupabaseConfigured) {
      const { data: existing, error: selErr } = await supabase
        .from('habit_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('habit_id', habitId)
        .eq('completed_date', dateStr)
        .maybeSingle();
      if (selErr) throw selErr;
      if (existing) {
        const { error: delErr } = await supabase.from('habit_logs').delete().eq('id', existing.id).eq('user_id', userId);
        if (delErr) throw delErr;
        return { completed: false, removedId: existing.id };
      }
      const { data: inserted, error: insErr } = await supabase
        .from('habit_logs')
        .insert({ user_id: userId, habit_id: habitId, completed_date: dateStr })
        .select('*')
        .single();
      if (insErr) throw insErr;
      return { completed: true, log: inserted };
    }

    const db = getUserData(userId);
    const habit = db.habits.find((h) => h.id === habitId);
    assertOwned(habit, userId, 'Habit');
    const existingIdx = db.habit_logs.findIndex(
      (l) => l.habit_id === habitId && l.completed_date === dateStr && l.user_id === userId
    );
    if (existingIdx !== -1) {
      const removed = db.habit_logs[existingIdx];
      db.habit_logs.splice(existingIdx, 1);
      saveUserData(userId, db);
      return { completed: false, removedId: removed.id };
    }
    const created = {
      id: uid(),
      user_id: userId,
      habit_id: habitId,
      completed_date: dateStr,
      created_at: new Date().toISOString(),
    };
    db.habit_logs.push(created);
    saveUserData(userId, db);
    return { completed: true, log: created };
  },

  // --- Notes & Journal ---
  async createNote(userId, payload) {
    const row = {
      user_id: userId,
      title: String(payload.title || '').trim(),
      content: String(payload.content || ''),
      note_type: ['note', 'sticky', 'journal'].includes(payload.note_type) ? payload.note_type : 'note',
      color: payload.color || 'default',
      category: String(payload.category || 'General').trim() || 'General',
      tags: Array.isArray(payload.tags) ? payload.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean) : [],
      is_pinned: Boolean(payload.is_pinned),
      entry_date: payload.entry_date || toLocalDateString(),
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('notes').insert(row).select('*').single();
      if (error) throw error;
      return data;
    }

    const db = getUserData(userId);
    const now = new Date().toISOString();
    const created = { id: uid(), ...row, created_at: now, updated_at: now };
    db.notes.unshift(created);
    saveUserData(userId, db);
    return created;
  },

  async updateNote(userId, noteId, patch) {
    const allowed = {};
    for (const key of ['title', 'content', 'note_type', 'color', 'category', 'tags', 'is_pinned', 'entry_date']) {
      if (patch[key] !== undefined) allowed[key] = patch[key];
    }
    if (Array.isArray(allowed.tags)) {
      allowed.tags = allowed.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
    }

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('notes')
        .update(allowed)
        .eq('id', noteId)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }

    const db = getUserData(userId);
    const idx = db.notes.findIndex((n) => n.id === noteId);
    if (idx === -1) throw new Error('Note not found.');
    assertOwned(db.notes[idx], userId, 'Note');
    db.notes[idx] = { ...db.notes[idx], ...allowed, updated_at: new Date().toISOString() };
    saveUserData(userId, db);
    return db.notes[idx];
  },

  async deleteNote(userId, noteId) {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('notes').delete().eq('id', noteId).eq('user_id', userId);
      if (error) throw error;
      return true;
    }
    const db = getUserData(userId);
    const item = db.notes.find((n) => n.id === noteId);
    assertOwned(item, userId, 'Note');
    db.notes = db.notes.filter((n) => n.id !== noteId);
    saveUserData(userId, db);
    return true;
  },

  // --- Goals & Milestones ---
  async createGoal(userId, payload) {
    const title = String(payload.title || '').trim();
    if (!title) throw new Error('Goal title is required.');
    const row = {
      user_id: userId,
      title: title.slice(0, 140),
      description: String(payload.description || '').trim(),
      horizon: payload.horizon === 'long' ? 'long' : 'short',
      target_date: payload.target_date || null,
      progress: Math.max(0, Math.min(100, Number(payload.progress) || 0)),
      is_completed: Boolean(payload.is_completed),
      completed_at: payload.is_completed ? new Date().toISOString() : null,
      color: payload.color || '#8262D9',
    };
    const milestones = (payload.milestones || [])
      .map((m) => ({ title: String(m.title || '').trim(), is_completed: Boolean(m.is_completed) }))
      .filter((m) => m.title.length > 0);

    if (milestones.length > 0) {
      row.progress = Math.round((milestones.filter((m) => m.is_completed).length / milestones.length) * 100);
    }

    if (isSupabaseConfigured) {
      const { data: created, error } = await supabase.from('goals').insert(row).select('*').single();
      if (error) throw error;
      let createdMilestones = [];
      if (milestones.length > 0) {
        const { data: mData, error: mErr } = await supabase
          .from('goal_milestones')
          .insert(
            milestones.map((m, idx) => ({
              user_id: userId,
              goal_id: created.id,
              title: m.title,
              is_completed: m.is_completed,
              sort_order: idx,
            }))
          )
          .select('*');
        if (mErr) throw mErr;
        createdMilestones = mData || [];
      }
      return { ...created, milestones: createdMilestones };
    }

    const db = getUserData(userId);
    const now = new Date().toISOString();
    const created = { id: uid(), ...row, created_at: now, updated_at: now };
    db.goals.unshift(created);
    const createdMilestones = milestones.map((m, idx) => {
      const item = {
        id: uid(),
        user_id: userId,
        goal_id: created.id,
        title: m.title,
        is_completed: m.is_completed,
        sort_order: idx,
        created_at: now,
      };
      db.goal_milestones.push(item);
      return item;
    });
    saveUserData(userId, db);
    return { ...created, milestones: createdMilestones };
  },

  async updateGoal(userId, goalId, patch) {
    const allowed = {};
    if (patch.title !== undefined) {
      const clean = String(patch.title).trim();
      if (!clean) throw new Error('Goal title cannot be empty.');
      allowed.title = clean.slice(0, 140);
    }
    if (patch.description !== undefined) allowed.description = String(patch.description || '').trim();
    if (patch.horizon !== undefined) allowed.horizon = patch.horizon === 'long' ? 'long' : 'short';
    if (patch.target_date !== undefined) allowed.target_date = patch.target_date || null;
    if (patch.color !== undefined) allowed.color = patch.color;
    if (patch.progress !== undefined) allowed.progress = Math.max(0, Math.min(100, Number(patch.progress) || 0));
    if (patch.is_completed !== undefined) {
      allowed.is_completed = Boolean(patch.is_completed);
      allowed.completed_at = patch.is_completed ? new Date().toISOString() : null;
      if (patch.is_completed) allowed.progress = 100;
    }

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('goals')
        .update(allowed)
        .eq('id', goalId)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw error;
      const { data: mData } = await supabase
        .from('goal_milestones')
        .select('*')
        .eq('goal_id', goalId)
        .eq('user_id', userId)
        .order('sort_order', { ascending: true });
      return attachGoalMilestones([data], mData || [])[0];
    }

    const db = getUserData(userId);
    const idx = db.goals.findIndex((g) => g.id === goalId);
    if (idx === -1) throw new Error('Goal not found.');
    assertOwned(db.goals[idx], userId, 'Goal');
    db.goals[idx] = { ...db.goals[idx], ...allowed, updated_at: new Date().toISOString() };
    saveUserData(userId, db);
    const ms = db.goal_milestones.filter((m) => m.goal_id === goalId);
    return attachGoalMilestones([db.goals[idx]], ms)[0];
  },

  async addMilestone(userId, goalId, title) {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('Milestone title is required.');

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('goal_milestones')
        .insert({ user_id: userId, goal_id: goalId, title: clean.slice(0, 140), is_completed: false })
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }
    const db = getUserData(userId);
    const goal = db.goals.find((g) => g.id === goalId);
    assertOwned(goal, userId, 'Goal');
    const created = {
      id: uid(),
      user_id: userId,
      goal_id: goalId,
      title: clean.slice(0, 140),
      is_completed: false,
      sort_order: db.goal_milestones.filter((m) => m.goal_id === goalId).length,
      created_at: new Date().toISOString(),
    };
    db.goal_milestones.push(created);
    saveUserData(userId, db);
    return created;
  },

  async toggleMilestone(userId, milestoneId, nextCompleted) {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('goal_milestones')
        .update({ is_completed: nextCompleted })
        .eq('id', milestoneId)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }
    const db = getUserData(userId);
    const idx = db.goal_milestones.findIndex((m) => m.id === milestoneId);
    if (idx === -1) throw new Error('Milestone not found.');
    assertOwned(db.goal_milestones[idx], userId, 'Milestone');
    db.goal_milestones[idx] = { ...db.goal_milestones[idx], is_completed: nextCompleted };
    saveUserData(userId, db);
    return db.goal_milestones[idx];
  },

  async deleteMilestone(userId, milestoneId) {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('goal_milestones').delete().eq('id', milestoneId).eq('user_id', userId);
      if (error) throw error;
      return true;
    }
    const db = getUserData(userId);
    const item = db.goal_milestones.find((m) => m.id === milestoneId);
    assertOwned(item, userId, 'Milestone');
    db.goal_milestones = db.goal_milestones.filter((m) => m.id !== milestoneId);
    saveUserData(userId, db);
    return true;
  },

  async deleteGoal(userId, goalId) {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('goals').delete().eq('id', goalId).eq('user_id', userId);
      if (error) throw error;
      return true;
    }
    const db = getUserData(userId);
    const item = db.goals.find((g) => g.id === goalId);
    assertOwned(item, userId, 'Goal');
    db.goals = db.goals.filter((g) => g.id !== goalId);
    db.goal_milestones = db.goal_milestones.filter((m) => m.goal_id !== goalId);
    saveUserData(userId, db);
    return true;
  },

  // --- Yearly Resolutions ---
  async createResolution(userId, payload) {
    const title = String(payload.title || '').trim();
    if (!title) throw new Error('Resolution text is required.');
    const row = {
      user_id: userId,
      year: Number(payload.year) || new Date().getFullYear(),
      title: title.slice(0, 180),
      is_completed: Boolean(payload.is_completed),
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('resolutions').insert(row).select('*').single();
      if (error) throw error;
      return data;
    }

    const db = getUserData(userId);
    if (!Array.isArray(db.resolutions)) db.resolutions = [];
    const now = new Date().toISOString();
    const created = { id: uid(), ...row, created_at: now, updated_at: now };
    db.resolutions.push(created);
    saveUserData(userId, db);
    return created;
  },

  async updateResolution(userId, resolutionId, patch) {
    const allowed = {};
    if (patch.title !== undefined) {
      const clean = String(patch.title).trim();
      if (!clean) throw new Error('Resolution text cannot be empty.');
      allowed.title = clean.slice(0, 180);
    }
    if (patch.is_completed !== undefined) {
      allowed.is_completed = Boolean(patch.is_completed);
    }
    if (patch.year !== undefined) {
      allowed.year = Number(patch.year) || new Date().getFullYear();
    }

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('resolutions')
        .update(allowed)
        .eq('id', resolutionId)
        .eq('user_id', userId)
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }

    const db = getUserData(userId);
    if (!Array.isArray(db.resolutions)) db.resolutions = [];
    const idx = db.resolutions.findIndex((r) => r.id === resolutionId);
    if (idx === -1) throw new Error('Resolution not found.');
    assertOwned(db.resolutions[idx], userId, 'Resolution');
    db.resolutions[idx] = { ...db.resolutions[idx], ...allowed, updated_at: new Date().toISOString() };
    saveUserData(userId, db);
    return db.resolutions[idx];
  },

  async deleteResolution(userId, resolutionId) {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('resolutions').delete().eq('id', resolutionId).eq('user_id', userId);
      if (error) throw error;
      return true;
    }

    const db = getUserData(userId);
    if (!Array.isArray(db.resolutions)) db.resolutions = [];
    const item = db.resolutions.find((r) => r.id === resolutionId);
    assertOwned(item, userId, 'Resolution');
    db.resolutions = db.resolutions.filter((r) => r.id !== resolutionId);
    saveUserData(userId, db);
    return true;
  },

  // --- Optional Demo Data Seeder (clearly separated from real data) ---
  async loadDemoData(userId) {
    const current = await this.loadAll(userId);
    const sample = buildDemoData(current.categories);

    for (const t of sample.tasks) {
      await this.createTask(userId, t);
    }
    for (const h of sample.habits) {
      const createdHabit = await this.createHabit(userId, h);
      for (const dateStr of h.completedDates || []) {
        await this.toggleHabitLog(userId, createdHabit.id, dateStr, { allowHistorical: true });
      }
    }
    for (const n of sample.notes) {
      await this.createNote(userId, n);
    }
    for (const g of sample.goals) {
      await this.createGoal(userId, g);
    }
    for (const r of sample.resolutions || []) {
      await this.createResolution(userId, r);
    }
    return this.loadAll(userId);
  },

  // --- Export own data as JSON backup ---
  async exportUserData(userId) {
    const payload = await this.loadAll(userId);
    return {
      exportedAt: new Date().toISOString(),
      app: 'DayNest',
      version: '1.0.0',
      ...payload,
    };
  },

  // --- Wipe local preview workspace data (never touches other accounts) ---
  async clearLocalData(userId) {
    if (isSupabaseConfigured) {
      throw new Error('Bulk wipe is disabled on cloud accounts for safety.');
    }
    saveUserData(userId, emptyUserData(userId));
    return this.loadAll(userId);
  },
};
