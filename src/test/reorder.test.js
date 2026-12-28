import { describe, it, expect } from 'vitest';
import { applySavedOrder, reorderArray } from '../hooks/useReorder';

describe('Dashboard reorder utilities', () => {
  const sample = [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
    { id: 'c', label: 'C' },
  ];

  it('reorders items cleanly from source to target', () => {
    expect(reorderArray(sample, 'a', 'c').map((i) => i.id)).toEqual(['b', 'c', 'a']);
    expect(reorderArray(sample, 'c', 'a').map((i) => i.id)).toEqual(['c', 'a', 'b']);
  });

  it('applies saved custom order and appends newly added items at the end', () => {
    const withNew = [...sample, { id: 'd', label: 'D' }];
    expect(applySavedOrder(withNew, ['c', 'a', 'b']).map((i) => i.id)).toEqual(['c', 'a', 'b', 'd']);
  });

  it('ignores deleted IDs in saved order gracefully', () => {
    expect(applySavedOrder(sample, ['deleted', 'b', 'c', 'a']).map((i) => i.id)).toEqual(['b', 'c', 'a']);
  });
});
