import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Pin,
  Trash2,
  BookOpen,
  LayoutGrid,
  Check,
  Tag,
  X,
  Loader2,
  NotebookPen,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { ConfirmDialog, EmptyState, Modal } from '../components/ui';
import { NOTE_CATEGORIES, STICKY_COLORS } from '../lib/constants';
import { formatShortDate, toLocalDateString } from '../lib/dateUtils';
import { stripFormatting } from '../lib/safeMarkdown';

function getStickyStyle(colorId, colorMode) {
  const c = STICKY_COLORS.find((s) => s.id === colorId) || STICKY_COLORS[0];
  return {
    backgroundColor: colorMode === 'dark' ? c.dark : c.light,
    borderColor: colorMode === 'dark' ? c.borderDark : c.borderLight,
  };
}

export function NotesPage() {
  const [params, setParams] = useSearchParams();
  const { colorMode } = useAuth();
  const { notes, createNote, updateNote, deleteNote } = useData();
  const toast = useToast();

  const [layout, setLayout] = useState('sticky'); // 'sticky' | 'notebook'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [stickyModalOpen, setStickyModalOpen] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Editor draft state with real debounced autosave
  const [draft, setDraft] = useState(null);
  const [tagInput, setTagInput] = useState('');
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved'
  const autosaveTimer = useRef(null);
  const lastSavedRef = useRef('');

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
      if (q) {
        const hay = `${n.title} ${n.content} ${n.category} ${(n.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, categoryFilter, search]);

  // Auto-select first note in notebook view
  useEffect(() => {
    if (layout === 'notebook' && !selectedId && filteredNotes.length > 0) {
      setSelectedId(filteredNotes[0].id);
    }
    if (selectedId && !notes.some((n) => n.id === selectedId)) {
      setSelectedId(filteredNotes[0]?.id || null);
    }
  }, [layout, selectedId, filteredNotes, notes]);

  // Handle ?new=1 deep link from Dashboard
  useEffect(() => {
    if (params.get('new') === '1') {
      handleCreateNote();
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load draft whenever selected note changes
  useEffect(() => {
    const found = notes.find((n) => n.id === selectedId);
    if (!found) {
      setDraft(null);
      lastSavedRef.current = '';
      setSaveStatus('idle');
      return;
    }
    const nextDraft = {
      id: found.id,
      title: found.title || '',
      content: found.content || '',
      note_type: 'sticky',
      color: found.color || 'butter',
      category: found.category || 'General',
      tags: found.tags || [],
      is_pinned: Boolean(found.is_pinned),
    };
    setDraft(nextDraft);
    lastSavedRef.current = JSON.stringify(nextDraft);
    setSaveStatus('idle');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  // Debounced autosave (600ms)
  useEffect(() => {
    if (!draft?.id) return undefined;
    const serialized = JSON.stringify(draft);
    if (serialized === lastSavedRef.current) return undefined;

    setSaveStatus('saving');
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);

    autosaveTimer.current = window.setTimeout(async () => {
      try {
        const { id, ...patch } = draft;
        await updateNote(id, patch);
        lastSavedRef.current = serialized;
        setSaveStatus('saved');
      } catch (err) {
        setSaveStatus('idle');
        toast.error(err.message || 'Autosave failed.');
      }
    }, 600);

    return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
  }, [draft, updateNote, toast]);

  const handleCreateNote = async () => {
    try {
      const tintChoices = ['lavender', 'butter', 'peach', 'blush', 'sage', 'sky'];
      const nextTint = tintChoices[notes.length % tintChoices.length];
      const created = await createNote({
        title: '',
        content: '',
        note_type: 'sticky',
        color: nextTint,
        category: 'General',
        tags: [],
        entry_date: toLocalDateString(),
      });
      setSelectedId(created.id);
      if (layout === 'sticky') setStickyModalOpen(true);
      toast.success('New sticky note created.');
    } catch (err) {
      toast.error(err.message || 'Could not create note.');
    }
  };

  const handleTogglePin = async (note) => {
    try {
      const nextPin = !note.is_pinned;
      await updateNote(note.id, { is_pinned: nextPin });
      if (draft?.id === note.id) setDraft((prev) => (prev ? { ...prev, is_pinned: nextPin } : prev));
      toast.info(nextPin ? 'Pinned to top.' : 'Unpinned.');
    } catch (err) {
      toast.error(err.message || 'Could not update pin.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!noteToDelete) return;
    setDeleting(true);
    try {
      await deleteNote(noteToDelete.id);
      if (selectedId === noteToDelete.id) {
        setSelectedId(null);
        setStickyModalOpen(false);
      }
      setNoteToDelete(null);
      toast.info('Note deleted.');
    } catch (err) {
      toast.error(err.message || 'Could not delete note.');
    } finally {
      setDeleting(false);
    }
  };

  const addTag = (e) => {
    e.preventDefault();
    const clean = tagInput.trim().toLowerCase().replace(/^#/, '');
    if (!clean || !draft) return;
    if (!draft.tags.includes(clean)) {
      setDraft((prev) => ({ ...prev, tags: [...prev.tags, clean] }));
    }
    setTagInput('');
  };

  const renderEditor = () => {
    if (!draft) {
      return (
        <EmptyState
          icon={NotebookPen}
          title="Select or start a sticky note"
          description="Jot down quick thoughts — everything autosaves quietly to your private account."
          actionLabel="New sticky note"
          onAction={handleCreateNote}
        />
      );
    }

    return (
      <div
        className="flex flex-col h-full rounded-card border border-line p-4 sm:p-5 transition-colors"
        style={getStickyStyle(draft.color, colorMode)}
      >
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-black/10 dark:border-white/10">
          <select
            aria-label="Note category"
            value={draft.category}
            onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value }))}
            className="text-xs font-semibold bg-surface/80 border border-line rounded-control px-2.5 py-1.5 text-ink"
          >
            {NOTE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-ink-muted mr-1 inline-flex items-center gap-1">
              {saveStatus === 'saving' && (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" /> Saving…
                </>
              )}
              {saveStatus === 'saved' && (
                <>
                  <Check className="h-3 w-3 text-success" /> Saved
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => handleTogglePin(draft)}
              aria-label={draft.is_pinned ? 'Unpin note' : 'Pin note'}
              className={`p-1.5 rounded-control transition-colors ${
                draft.is_pinned ? 'text-accent bg-accent-soft' : 'text-ink-muted hover:bg-surface/70'
              }`}
            >
              <Pin className={`h-4 w-4 ${draft.is_pinned ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setNoteToDelete(draft)}
              aria-label="Delete note"
              className="p-1.5 rounded-control text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sticky color swatches */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          <span className="text-[11px] text-ink-muted mr-1">Tint:</span>
          {STICKY_COLORS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              title={sc.label}
              onClick={() => setDraft((p) => ({ ...p, color: sc.id }))}
              className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 ${
                draft.color === sc.id ? 'ring-2 ring-accent ring-offset-1' : ''
              }`}
              style={{
                backgroundColor: colorMode === 'dark' ? sc.dark : sc.light,
                borderColor: colorMode === 'dark' ? sc.borderDark : sc.borderLight,
              }}
            />
          ))}
        </div>

        {/* Title */}
        <input
          type="text"
          value={draft.title}
          onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
          placeholder="Note title..."
          className="w-full bg-transparent text-xl font-display font-bold text-ink placeholder:text-ink-muted/70 focus:outline-none mb-2"
        />

        {/* Clean plain-text sticky note body */}
        <textarea
          value={draft.content}
          onChange={(e) => setDraft((p) => ({ ...p, content: e.target.value }))}
          placeholder="Write your quick note here..."
          className="flex-1 min-h-[220px] w-full bg-transparent text-sm leading-relaxed text-ink placeholder:text-ink-muted/70 focus:outline-none resize-none"
        />

        {/* Tags */}
        <div className="pt-3 mt-3 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center gap-1.5">
          <Tag className="h-3.5 w-3.5 text-ink-muted" />
          {draft.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-badge bg-accent-soft text-accent text-[11px] font-semibold"
            >
              #{tag}
              <button
                type="button"
                aria-label={`Remove tag ${tag}`}
                onClick={() => setDraft((p) => ({ ...p, tags: p.tags.filter((t) => t !== tag) }))}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <form onSubmit={addTag} className="inline-flex">
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="+ add tag"
              className="text-xs bg-transparent text-ink placeholder:text-ink-muted focus:outline-none w-24"
            />
          </form>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 animate-dn-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink">Notes</h1>
          <p className="text-sm text-ink-muted">Simple, colorful quick sticky notes with automatic saving.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-surface border border-line rounded-control p-0.5">
            <button
              type="button"
              onClick={() => setLayout('sticky')}
              aria-label="Sticky grid layout"
              className={`px-2.5 py-1.5 rounded-[calc(var(--radius-control)-2px)] inline-flex items-center gap-1.5 text-xs font-semibold ${
                layout === 'sticky' ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Sticky Grid
            </button>
            <button
              type="button"
              onClick={() => setLayout('notebook')}
              aria-label="Notebook layout"
              className={`px-2.5 py-1.5 rounded-[calc(var(--radius-control)-2px)] inline-flex items-center gap-1.5 text-xs font-semibold ${
                layout === 'notebook' ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" /> Split View
            </button>
          </div>
          <button type="button" onClick={handleCreateNote} className="dn-btn-primary">
            <Plus className="h-4 w-4" /> New note
          </button>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="dn-card p-3.5 flex flex-col sm:flex-row gap-2.5 sm:items-center">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            placeholder="Search notes or #tags..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="dn-input pl-9 py-2 text-sm"
          />
        </div>
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="dn-input py-2 text-sm sm:w-44"
        >
          <option value="all">All categories</option>
          {NOTE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Content */}
      {layout === 'sticky' ? (
        filteredNotes.length === 0 ? (
          <div className="dn-card">
            <EmptyState
              icon={NotebookPen}
              title="Your sticky board is clear"
              description="Create a colorful quick note to keep thoughts and lists close at hand."
              actionLabel="New sticky note"
              onAction={handleCreateNote}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredNotes.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  setSelectedId(n.id);
                  setStickyModalOpen(true);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSelectedId(n.id);
                    setStickyModalOpen(true);
                  }
                }}
                className="rounded-card border p-4 cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-card flex flex-col min-h-[180px]"
                style={getStickyStyle(n.color, colorMode)}
              >
                <div className="flex items-center justify-between gap-2 mb-2 min-w-0">
                  <h3 className="text-sm font-display font-bold text-ink truncate flex-1 min-w-0">
                    {n.title || 'Untitled note'}
                  </h3>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTogglePin(n);
                    }}
                    aria-label="Toggle pin"
                    className={`p-1 rounded-md shrink-0 ${n.is_pinned ? 'text-accent' : 'text-ink-muted hover:text-ink'}`}
                  >
                    <Pin className={`h-3.5 w-3.5 ${n.is_pinned ? 'fill-current' : ''}`} />
                  </button>
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed whitespace-pre-line line-clamp-5 flex-1">
                  {stripFormatting(n.content) || 'Click to start writing…'}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-1 pt-3 mt-3 border-t border-black/5 dark:border-white/10 text-[10px] font-semibold text-ink-muted">
                  <span>{n.category}</span>
                  <span>{formatShortDate(toLocalDateString(new Date(n.updated_at)))}</span>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Sidebar list */}
          <div className="lg:col-span-4 space-y-2 max-h-[540px] overflow-y-auto pr-0.5">
            {filteredNotes.length === 0 ? (
              <div className="dn-card p-6 text-center text-sm text-ink-muted">No matching notes yet.</div>
            ) : (
              filteredNotes.map((n) => {
                const active = selectedId === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedId(n.id)}
                    className={`w-full text-left p-3.5 rounded-card border transition-all ${
                      active ? 'ring-2 ring-accent border-accent/60 shadow-soft' : 'border-line hover:border-line-strong'
                    }`}
                    style={getStickyStyle(n.color, colorMode)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-ink truncate">{n.title || 'Untitled note'}</p>
                      {n.is_pinned && <Pin className="h-3.5 w-3.5 text-accent fill-current shrink-0 mt-0.5" />}
                    </div>
                    <p className="text-xs text-ink-secondary line-clamp-2 mt-1">
                      {stripFormatting(n.content) || 'Empty note…'}
                    </p>
                    <div className="flex items-center justify-between mt-2 text-[10px] font-semibold text-ink-muted">
                      <span>{n.category}</span>
                      <span>{formatShortDate(toLocalDateString(new Date(n.updated_at)))}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Editor */}
          <div className="lg:col-span-8 dn-card min-h-[400px] flex flex-col border-0 shadow-none bg-transparent">
            {renderEditor()}
          </div>
        </div>
      )}

      {/* Editor Modal for Sticky Grid */}
      <Modal
        open={stickyModalOpen && layout === 'sticky'}
        onClose={() => setStickyModalOpen(false)}
        title="Edit sticky note"
        subtitle="Changes autosave automatically."
        maxWidth="max-w-xl"
      >
        {renderEditor()}
      </Modal>

      <ConfirmDialog
        open={Boolean(noteToDelete)}
        onClose={() => setNoteToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete note?"
        message={`Permanently delete “${noteToDelete?.title || 'Untitled note'}”?`}
        busy={deleting}
      />
    </div>
  );
}
