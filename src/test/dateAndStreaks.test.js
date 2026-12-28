import { describe, it, expect } from 'vitest';
import {
  addDays,
  addMonths,
  calculateHabitStreaks,
  getDefaultResolutionYear,
  getMonthCalendarGrid,
  getMonthWeekRanges,
  getNextRecurrenceDate,
  getResolutionYears,
  getWeekDates,
  getYearlyHeatmapWeeks,
  isHabitDateEditable,
  isOverdue,
  isPlanDone,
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

  it('auto-marks plans done when start date (if no end) or end date has passed', () => {
    // Only start date given
    expect(isPlanDone({ due_date: '2026-12-27', deadline_date: null, is_completed: false }, '2026-12-28')).toBe(true);
    expect(isPlanDone({ due_date: '2026-12-28', deadline_date: null, is_completed: false }, '2026-12-28')).toBe(false);

    // Start + End date given -> uses end date
    expect(isPlanDone({ due_date: '2026-12-20', deadline_date: '2026-12-30', is_completed: false }, '2026-12-28')).toBe(false);
    expect(isPlanDone({ due_date: '2026-12-20', deadline_date: '2026-12-27', is_completed: false }, '2026-12-28')).toBe(true);

    // Manually completed is always done
    expect(isPlanDone({ due_date: '2027-01-05', deadline_date: null, is_completed: true }, '2026-12-28')).toBe(true);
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

describe('12:30 AM habit lock, resolution years & yearly heatmap', () => {
  it('allows editing yesterday only before 12:30 AM local time', () => {
    const at0015 = new Date(2026, 11, 28, 0, 15, 0);
    const at0030 = new Date(2026, 11, 28, 0, 30, 0);
    const at1300 = new Date(2026, 11, 28, 13, 0, 0);

    expect(isHabitDateEditable('2026-12-28', at0015)).toBe(true);
    expect(isHabitDateEditable('2026-12-27', at0015)).toBe(true);
    expect(isHabitDateEditable('2026-12-26', at0015)).toBe(false);

    expect(isHabitDateEditable('2026-12-27', at0030)).toBe(false);
    expect(isHabitDateEditable('2026-12-28', at0030)).toBe(true);

    expect(isHabitDateEditable('2026-12-27', at1300)).toBe(false);
    expect(isHabitDateEditable('2026-12-29', at1300)).toBe(false);
  });

  it('offers exactly 2 resolution years and defaults to upcoming year in late December', () => {
    const dec28 = new Date(2026, 11, 28, 12, 0, 0);
    expect(getResolutionYears(dec28)).toEqual([2026, 2027]);
    expect(getDefaultResolutionYear(dec28)).toBe(2027);

    const mar10 = new Date(2026, 2, 10, 12, 0, 0);
    expect(getResolutionYears(mar10)).toEqual([2026, 2027]);
    expect(getDefaultResolutionYear(mar10)).toBe(2026);
  });

  it('builds a full LeetCode-style yearly heatmap with 365 days and 12 months', () => {
    const { weeks, monthLabels } = getYearlyHeatmapWeeks(2026);
    const days = weeks.flat().filter(Boolean);
    expect(days).toHaveLength(365);
    expect(days[0]).toBe('2026-01-01');
    expect(days[days.length - 1]).toBe('2026-12-31');
    expect(monthLabels).toHaveLength(12);
  });

  it('splits a month into clean numbered week ranges covering every day', () => {
    const dec = getMonthWeekRanges(2026, 11);
    expect(dec.length).toBe(5);
    expect(dec[0].label).toBe('Week 1');
    expect(dec[0].dates[0]).toBe('2026-12-01');
    expect(dec[0].dates).toHaveLength(7);
    expect(dec[4].label).toBe('Week 5');
    expect(dec[4].dates[dec[4].dates.length - 1]).toBe('2026-12-31');
    expect(dec.flatMap((w) => w.dates)).toHaveLength(31);
  });
});
