import { useCallback, useRef, useState } from 'react';

// ============================================================================
// Reusable reorder helper supporting BOTH:
//   1. Direct drag-and-drop (draggable -> dragOver -> drop)
//   2. Double-click, pull across siblings, and release (pointer events)
// ============================================================================

export function applySavedOrder(items = [], savedIds = []) {
  if (!Array.isArray(savedIds) || savedIds.length === 0) return items;
  const pos = new Map();
  savedIds.forEach((id, idx) => pos.set(id, idx));
  return [...items].sort((a, b) => {
    const pa = pos.has(a.id) ? pos.get(a.id) : Number.MAX_SAFE_INTEGER;
    const pb = pos.has(b.id) ? pos.get(b.id) : Number.MAX_SAFE_INTEGER;
    return pa - pb;
  });
}

export function reorderArray(items, fromId, toId) {
  if (!fromId || !toId || fromId === toId) return items;
  const fromIdx = items.findIndex((i) => i.id === fromId);
  const toIdx = items.findIndex((i) => i.id === toId);
  if (fromIdx === -1 || toIdx === -1) return items;
  const next = [...items];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function useListReorder(items, onReorderIds) {
  const [draggingId, setDraggingId] = useState(null);
  const [overId, setOverId] = useState(null);
  const activePullRef = useRef(null);

  const commitMove = useCallback(
    (fromId, toId) => {
      if (!fromId || !toId || fromId === toId) return;
      const next = reorderArray(items, fromId, toId);
      onReorderIds(next.map((i) => i.id));
    },
    [items, onReorderIds]
  );

  // Double-click, pull, and release handler
  const startDoubleClickPull = useCallback(
    (id) => {
      activePullRef.current = id;
      setDraggingId(id);
      setOverId(id);

      const handlePointerUp = (ev) => {
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('mouseup', handlePointerUp);
        const sourceId = activePullRef.current;
        let targetId = null;
        if (typeof document.elementFromPoint === 'function') {
          const el = document.elementFromPoint(ev.clientX, ev.clientY);
          const itemEl = el?.closest?.('[data-reorder-id]');
          targetId = itemEl?.getAttribute?.('data-reorder-id') || null;
        }
        if (sourceId && targetId && sourceId !== targetId) {
          commitMove(sourceId, targetId);
        }
        activePullRef.current = null;
        setDraggingId(null);
        setOverId(null);
      };

      window.addEventListener('pointerup', handlePointerUp, { once: true });
      window.addEventListener('mouseup', handlePointerUp, { once: true });
    },
    [commitMove]
  );

  const getItemProps = useCallback(
    (id) => ({
      'data-reorder-id': id,
      draggable: true,
      onDragStart: (e) => {
        setDraggingId(id);
        setOverId(id);
        try {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', id);
        } catch {
          // ignore drag data errors in some environments
        }
      },
      onDragOver: (e) => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        if (overId !== id) setOverId(id);
      },
      onDragEnter: (e) => {
        e.preventDefault();
        if (overId !== id) setOverId(id);
      },
      onPointerEnter: () => {
        if (activePullRef.current && overId !== id) {
          setOverId(id);
        }
      },
      onDrop: (e) => {
        e.preventDefault();
        const fromId = draggingId || e.dataTransfer?.getData('text/plain');
        if (fromId && fromId !== id) {
          commitMove(fromId, id);
        }
        setDraggingId(null);
        setOverId(null);
        activePullRef.current = null;
      },
      onDragEnd: () => {
        setDraggingId(null);
        setOverId(null);
        activePullRef.current = null;
      },
      onDoubleClick: (e) => {
        // Do not hijack double-clicks inside text inputs, textareas, or action buttons
        const tag = e.target?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.closest?.('[data-no-drag]')) {
          return;
        }
        e.preventDefault();
        startDoubleClickPull(id);
      },
    }),
    [draggingId, overId, commitMove, startDoubleClickPull]
  );

  return {
    draggingId,
    overId,
    getItemProps,
  };
}
