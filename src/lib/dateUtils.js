// ============================================================================
// Local-Timezone Date & Streak Utilities
// Avoids UTC conversion bugs by formatting YYYY-MM-DD strictly in local time.
// ============================================================================

export function toLocalDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr) {
  if (!dateStr) return new Date();
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDays(dateStr, days) {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return toLocalDateString(dt);
}

export function addMonths(dateStr, months) {
  const dt = parseLocalDate(dateStr);
  const targetDay = dt.getDate();
  dt.setDate(1);
  dt.setMonth(dt.getMonth() + months);
  const maxDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
  dt.setDate(Math.min(targetDay, maxDay));
  return toLocalDateString(dt);
}

export function getNextRecurrenceDate(dateStr, recurrence) {
  if (recurrence === 'daily') return addDays(dateStr, 1);
  if (recurrence === 'weekly') return addDays(dateStr, 7);
  if (recurrence === 'monthly') return addMonths(dateStr, 1);
  return null;
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatDisplayDate(dateStr, options = { weekday: 'long', month: 'long', day: 'numeric' }) {
  return parseLocalDate(dateStr).toLocaleDateString(undefined, options);
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const today = toLocalDateString();
  if (dateStr === today) return 'Today';
  if (dateStr === addDays(today, 1)) return 'Tomorrow';
  if (dateStr === addDays(today, -1)) return 'Yesterday';
  return parseLocalDate(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatTime12h(timeStr) {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(mStr || '00').padStart(2, '0')} ${suffix}`;
}

export function getWeekDates(anchorDateStr) {
  const dt = parseLocalDate(anchorDateStr);
  const day = dt.getDay(); // 0 = Sun, 1 = Mon
  const mondayOffset = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + mondayOffset);
  const days = [];
  for (let i = 0; i < 7; i += 1) {
    const copy = new Date(dt);
    copy.setDate(dt.getDate() + i);
    days.push(toLocalDateString(copy));
  }
  return days;
}

export function getMonthDays(year, monthIndex) {
  const count = new Date(year, monthIndex + 1, 0).getDate();
  const days = [];
  for (let d = 1; d <= count; d += 1) {
    days.push(toLocalDateString(new Date(year, monthIndex, d)));
  }
  return days;
}

// Returns calendar grid (starting Monday) covering the whole month with padding days
export function getMonthCalendarGrid(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const lastDay = new Date(year, monthIndex + 1, 0);
  const firstWeekday = firstDay.getDay(); // 0=Sun..6=Sat
  const leading = firstWeekday === 0 ? 6 : firstWeekday - 1;
  const cells = [];

  for (let i = leading; i > 0; i -= 1) {
    const dt = new Date(year, monthIndex, 1 - i);
    cells.push({ dateStr: toLocalDateString(dt), inMonth: false });
  }
  for (let d = 1; d <= lastDay.getDate(); d += 1) {
    const dt = new Date(year, monthIndex, d);
    cells.push({ dateStr: toLocalDateString(dt), inMonth: true });
  }
  const trailing = cells.length % 7 === 0 ? 0 : 7 - (cells.length % 7);
  for (let i = 1; i <= trailing; i += 1) {
    const dt = new Date(year, monthIndex + 1, i);
    cells.push({ dateStr: toLocalDateString(dt), inMonth: false });
  }
  return cells;
}

export function formatMonthYear(year, monthIndex) {
  return new Date(year, monthIndex, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function isOverdue(dueDate, isCompleted, todayStr = toLocalDateString()) {
  if (isCompleted || !dueDate) return false;
  return dueDate < todayStr;
}

export function calculateHabitStreaks(completedDates = [], todayStr = toLocalDateString()) {
  const uniqueSorted = [...new Set(completedDates)].filter((d) => d <= todayStr).sort();
  if (uniqueSorted.length === 0) {
    return { current: 0, longest: 0 };
  }

  const dateSet = new Set(uniqueSorted);

  // Longest streak across history
  let longest = 1;
  let run = 1;
  for (let i = 1; i < uniqueSorted.length; i += 1) {
    if (uniqueSorted[i] === addDays(uniqueSorted[i - 1], 1)) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  // Current streak: count backwards from today, or yesterday if not yet done today
  let current = 0;
  let cursor = dateSet.has(todayStr) ? todayStr : addDays(todayStr, -1);
  if (!dateSet.has(cursor)) {
    return { current: 0, longest };
  }
  while (dateSet.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  return { current, longest };
}

export function daysUntil(targetDateStr, todayStr = toLocalDateString()) {
  if (!targetDateStr) return null;
  const diffMs = parseLocalDate(targetDateStr).getTime() - parseLocalDate(todayStr).getTime();
  return Math.round(diffMs / 86400000);
}
