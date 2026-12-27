import { describe, it, expect } from 'vitest';
import {
  addDays,
  addMonths,
  calculateHabitStreaks,
  getMonthCalendarGrid,
  getNextRecurrenceDate,
  getWeekDates,
  isOverdue,
  toLocalDateString,
} from '../lib/dateUtils';

describe('Date utilities (local timezone safe)', () => {
  it('formats dates in local YYYY-MM-DD without UTC shift', () => {
    const dt = new Date(2026, 11, 27, 23, 55, 0);
    expect(toLocalDateString(dt)).toBe('2026-12-27');
  });

  it('adds days and handles month rollover accurately', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
  });

  it('computes recurrence dates for daily, weekly, and monthly tasks', () => {
    expect(getNextRecurrenceDate('2026-05-10', 'daily')).toBe('2026-05-11');
    expect(getNextRecurrenceDate('2026-05-10', 'weekly')).toBe('2026-05-17');
    expect(getNextRecurrenceDate('2026-05-10', 'monthly')).toBe('2026-06-10');
    expect(getNextRecurrenceDate('2026-05-10', 'none')).toBeNull();
  });

  it('generates Monday-to-Sunday weeks and full month grids', () => {
    const week = getWeekDates('2026-12-27'); // Sunday
    expect(week).toHaveLength(7);
    expect(week[0]).toBe('2026-12-21');
    expect(week[6]).toBe('2026-12-27');

    const grid = getMonthCalendarGrid(2026, 11); // December 2026
    expect(grid.length % 7).toBe(0);
    expect(grid.filter((c) => c.inMonth)).toHaveLength(31);
  });

  it('detects overdue tasks accurately', () => {
    expect(isOverdue('2026-12-20', false, '2026-12-27')).toBe(true);
    expect(isOverdue('2026-12-20', true, '2026-12-27')).toBe(false);
    expect(isOverdue('2026-12-27', false, '2026-12-27')).toBe(false);
  });
});

describe('Habit streak calculation', () => {
  it('returns zero streaks for empty history', () => {
    expect(calculateHabitStreaks([], '2026-12-27')).toEqual({ current: 0, longest: 0 });
  });

  it('calculates active current and longest streaks', () => {
    const dates = [
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      // gap
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ];
    expect(calculateHabitStreaks(dates, '2026-12-27')).toEqual({ current: 3, longest: 5 });
  });

  it('keeps streak alive if completed yesterday but not yet today', () => {
    const dates = ['2026-12-24', '2026-12-25', '2026-12-26'];
    expect(calculateHabitStreaks(dates, '2026-12-27')).toEqual({ current: 3, longest: 3 });
  });

  it('resets current streak when yesterday was missed', () => {
    const dates = ['2026-12-22', '2026-12-23', '2026-12-24'];
    expect(calculateHabitStreaks(dates, '2026-12-27')).toEqual({ current: 0, longest: 3 });
  });
});
