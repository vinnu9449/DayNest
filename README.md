# DayNest — Personal Planner Website

DayNest is a private, cozy, free-first browser planner where you and your friends can each organize your daily lives — with separate private accounts, dashboards, tasks, recurring events, habits, notes, personal journal, and goals.

Built with **React 18 + Vite + Tailwind CSS + Lucide Icons + Supabase (Auth & PostgreSQL with Row Level Security)**. Hosted free on **Vercel**.

---

## Features

- **3 Selectable Themes × Light & Dark Mode**
  - **Cozy:** Pastel lavender, blush pink, warm cream, peach, rounded cards & optional decorative stickers
  - **Minimal:** Navy, charcoal, muted blue, crisp slate, structured layouts
  - **Neutral:** Beige, sage green, warm white, warm gray, calming editorial feel
  - Plus custom accent color swatches saved to your account
- **Private Accounts & Security**
  - Email/password register, login, logout, forgot password, password reset & email verification
  - Optional Google OAuth (when configured in Supabase)
  - Strict PostgreSQL Row Level Security (`auth.uid() = user_id`) on every single table
  - Every user's data is completely isolated
- **Home Dashboard**
  - Time-aware greeting, display name & today's local date
  - Today's Top 3 Priorities, Task Checklist, Upcoming Events, Daily Habit Checklist, Quick Notes, Rotating Motivational Quote & Completion Indicators
  - Toggle which widgets appear from Settings
- **Daily, Weekly & Monthly Planner**
  - Day, Week, Month & Upcoming/Overdue views using your **local timezone**
  - Tasks & events with date, time, deadline, priority, custom categories/colors, subtasks, recurrence (daily/weekly/monthly) & in-website reminders
  - Search & multi-filter controls
- **Habit Tracker**
  - Daily or weekly frequency with custom icons and colors
  - Current & longest streaks, weekly summary & clickable monthly habit grid
  - Edit, archive & delete habits
- **Notes & Personal Journal**
  - Switch between clean **Notebook Layout** and colorful **Sticky-Note Grid**
  - Notes, sticky notes & dated journal entries
  - Debounced **autosave**, pin important notes, formatting toolbar, tags, categories, search & filter
- **Goals**
  - Short-term & long-term goals, target dates, milestones, automatic progress bars & completion tracking
- **Zero fluff:** No AI chatbot, no Pomodoro timer, no social feeds, no payments, no native mobile app required.

---

## Quick Start (Local Preview Mode)

You can run DayNest immediately without setting up Supabase first. When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are blank, DayNest runs in **Local Preview Mode** (clearly labeled) using isolated per-account browser `localStorage` so every feature works right away.

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. Create an account on the Sign Up page — or click **Load sample demo data** in Settings (or inside the preview banner) to explore with sample data. Demo data is always clearly separated from real empty accounts.

> **Important:** Local Preview Mode only stores data in your current browser. To share DayNest with friends and sync across phone & laptop, connect a free Supabase project below.

---

## Supabase Configuration (Free Cloud Backend & Multi-Device Sync)

1. Go to [https://supabase.com](https://supabase.com) and create a free account + **New Project**.
   - Pick a region close to you and save your database password safely.
2. **Create the Database & Security Policies:**
   - Open **SQL Editor** → **New query**
   - Copy the entire contents of [`supabase/schema.sql`](./supabase/schema.sql) and paste it in
   - Click **Run**
   - Verify in **Table Editor** that `profiles`, `categories`, `tasks`, `subtasks`, `habits`, `habit_logs`, `notes`, `goals`, and `goal_milestones` all show **RLS enabled**.
3. **Copy your API Keys:**
   - Go to **Project Settings** → **API**
   - Copy **Project URL** and **anon / public** key
   - **NEVER** copy the `service_role` secret key into frontend code!
4. **Create your `.env` file:**
   ```bash
   cp .env.example .env
   ```
   Fill in:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
   VITE_ENABLE_GOOGLE_AUTH=false
   ```
5. **Configure Auth Redirect URLs (for email verification & password reset):**
   - Go to **Authentication** → **URL Configuration**
   - Set **Site URL** to your live Vercel URL (or `http://localhost:5173` while testing locally)
   - Add Redirect URLs:
     - `http://localhost:5173/**`
     - `https://your-daynest-site.vercel.app/**`
6. **Optional: Enable Google Sign-In:**
   - Go to **Authentication** → **Providers** → **Google**
   - Create OAuth credentials in Google Cloud Console and paste Client ID & Secret
   - Set `VITE_ENABLE_GOOGLE_AUTH=true` in `.env` and Vercel Environment Variables

---

## Free-Tier Limits to Know About

DayNest stays 100% free with these platforms. Keep these realistic limits in mind when inviting friends:

- **Supabase Built-in Email Delivery:**
  - Supabase's default built-in SMTP server is rate-limited to **only ~2–4 emails per hour** total (signup confirmations + password resets combined) and is intended for small projects / testing.
  - **Workaround 1 (Free & easy for friends):** In **Authentication → Providers → Email**, you can disable *Confirm email* if you want friends to log in immediately without waiting on rate-limited emails — or wait a few minutes between invites.
  - **Workaround 2 (Custom SMTP):** Connect a free SMTP provider (like Brevo free tier ~300 emails/day or Resend free tier ~100 emails/day) under **Authentication → SMTP Settings** for reliable email verification and password resets.
- **Supabase Free Database Limits:**
  - 500 MB PostgreSQL storage (plenty for thousands of personal planner entries)
  - 50,000 Monthly Active Users
  - Free projects **pause after 7 days of zero activity** — simply open the Supabase dashboard and click **Resume** (or visit once a week) to keep it awake.
- **Vercel Free (Hobby) Limits:**
  - Generous free hosting, automatic HTTPS, custom domain support, and automatic deploys from GitHub (for personal / non-commercial use).

---

## Deploy to GitHub & Vercel (Free)

1. **Push to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial DayNest planner"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/daynest.git
   git push -u origin main
   ```
   *(Make sure `.env` is NOT committed — `.gitignore` already excludes it!)*
2. **Deploy on Vercel:**
   - Sign in to [https://vercel.com](https://vercel.com) with GitHub
   - Click **Add New…** → **Project** and import your `daynest` repository
   - Framework Preset: **Vite** (auto-detected)
   - Under **Environment Variables**, add:
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
     - `VITE_ENABLE_GOOGLE_AUTH` (`false` or `true`)
   - Click **Deploy**
   - `vercel.json` is already included so deep links like `/planner`, `/habits`, `/reset-password` work cleanly without 404 errors.
3. Update Supabase **Site URL** and **Redirect URLs** with your final Vercel link and share it with your friends!

---

## Running Tests

```bash
npm test
```

Included automated tests verify:
- Registration, login, logout, validation, password reset & session persistence
- Data persistence across reloads for tasks, subtasks, recurring tasks, habits, notes & goals
- Strict account isolation (User A can never read, edit, or delete User B's items)
- Local timezone date math & habit streak calculations
- Login UI & route protection redirects

---

## Project Structure

```text
daynest/
├── index.html
├── package.json
├── tailwind.config.js
├── vercel.json
├── .env.example
├── supabase/
│   └── schema.sql            # Full Postgres tables, triggers, indexes & RLS policies
└── src/
    ├── main.jsx
    ├── App.jsx               # Routing, route guards & providers
    ├── index.css             # Cozy / Minimal / Neutral × Light / Dark CSS variables
    ├── contexts/
    │   ├── AuthContext.jsx   # Session, profile, theme & auth actions
    │   ├── DataContext.jsx   # Synced tasks, categories, habits, notes, goals + reminders
    │   └── ToastContext.jsx  # Subtle toast notifications & reminder alerts
    ├── lib/
    │   ├── supabase.js       # Safe Supabase client initialization
    │   ├── dataService.js    # Unified Supabase + isolated Local Preview backend
    │   ├── demoData.js       # Clearly separated optional sample data generator
    │   ├── dateUtils.js      # Local timezone date/week/month/streak helpers
    │   └── constants.js      # Themes, accents, icons, sticky colors, quotes
    ├── components/
    │   ├── layout/           # AppLayout, Sidebar, MobileNav, BrandMark, CozyStickers
    │   ├── ui/               # Button, Modal, ConfirmDialog, EmptyState, Badges, Inputs
    │   └── planner/          # TaskModal, CategoryManagerModal
    ├── pages/
    │   ├── auth/             # Login, Register, ForgotPassword, ResetPassword
    │   ├── DashboardPage.jsx
    │   ├── PlannerPage.jsx
    │   ├── HabitsPage.jsx
    │   ├── NotesPage.jsx
    │   ├── GoalsPage.jsx
    │   └── SettingsPage.jsx
    └── test/
        ├── setup.js
        ├── authAndIsolation.test.js
        ├── dateAndStreaks.test.js
        └── appFlows.test.jsx
```
