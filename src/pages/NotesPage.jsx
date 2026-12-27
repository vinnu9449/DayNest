import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Pin,
  Trash2,
  BookOpen,
  LayoutGrid,
  Bold,
  Italic,
  Underline,
  List,
  Heading2,
  CheckSquare,
  Check,
  Tag,
  X,
  Eye,
  PenLine,
  Loader2,
  NotebookPen,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { ConfirmDialog, EmptyState, Modal } from '../components/ui';
import { NOTE_CATEGORIES, STICKY_COLORS } from '../lib/constants';
import { formatDisplayDate, formatShortDate, toLocalDateString } from '../lib/dateUtils';
import { parseInlineTokens, stripFormatting } from '../lib/safeMarkdown';

function getStickyStyle(colorId, colorMode) {
  const c = STICKY_COLORS.find((s) => s.id === colorId) || STICKY_COLORS[0];
  return {
    backgroundColor: colorMode === 'dark' ? c.dark : c.light,
    borderColor: colorMode === 'dark' ? c.borderDark : c.borderLight,
  };
}

function FormattedPreview({ content }) {
  const lines = String(content || '').split('\n');
  if (!content || !content.trim()) {
    return <p className="text-sm text-ink-muted italic">Start writing to see your formatted entry here.</p>;
  }
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-ink">
      {lines.map((line, i) => {
        if (line.startsWith('## ')) {
          return (
            <h3 key={i} className="text-base font-display font-bold text-ink pt-1.5">
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith('# ')) {
          return (
            <h2 key={i} className="text-lg font-display font-bold text-ink pt-2">
              {line.slice(2)}
            </h2>
          );
        }
        if (/^[-*]\s+\[[ xX]\]\s+/.test(line)) {
          const checked = /^[-*]\s+\[[xX]\]\s+/.test(line);
          const rest = line.replace(/^[-*]\s+\[[ xX]\]\s+/, '');
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span
                className={`mt-1 h-3.5 w-3.5 rounded-[4px] border flex items-center justify-center shrink-0 ${
                  checked ? 'bg-accent border-accent text-accent-ink' : 'border-line-strong'
                }`}
              >
                {checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
              </span>
              <span className={checked ? 'line-through text-ink-muted' : ''}>{renderTokens(rest)}</span>
            </div>
          );
        }
        if (/^[-*]\s+/.test(line)) {
          return (
            <div key={i} className="flex items-start gap-2 pl-2">
              <span className="text-accent font-bold">•</span>
              <span>{renderTokens(line.replace(/^[-*]\s+/, ''))}</span>
            </div>
          );
        }
        if (!line.trim()) return <div key={i} className="h-2" />;
        return <p key={i}>{renderTokens(line)}</p>;
      })}
    </div>
  );
}

function renderTokens(text) {
  return parseInlineTokens(text).map((tok, idx) => {
    if (tok.type === 'bold') return <strong key={idx}>{tok.value}</strong>;
    if (tok.type === 'italic') return <em key={idx}>{tok.value}</em>;
    if (tok.type === 'underline') return <span key={idx} className="underline underline-offset-2">{tok.value}</span>;
    return <React.Fragment key={idx}>{tok.value}</React.Fragment>;
  });
}

export function NotesPage() {
  const [params, setParams] = useSearchParams();
  const { colorMode } = useAuth();
  const { notes, createNote, updateNote, deleteNote } = useData();
  const toast = useToast();

  const [layout, setLayout] = useState('notebook'); // 'notebook' | 'sticky'
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'note' | 'sticky' | 'journal'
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
  const [previewMode, setPreviewMode] = useState(false);
  const textareaRef = useRef(null);
  const autosaveTimer = useRef(null);
  const lastSavedRef = useRef('');

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (typeFilter !== 'all' && n.note_type !== typeFilter) return false;
      if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
      if (q) {
        const hay = `${n.title} ${n.content} ${n.category} ${(n.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, typeFilter, categoryFilter, search]);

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
      handleCreateNote('note');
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
      note_type: found.note_type || 'note',
      color: found.color || 'default',
      category: found.category || 'General',
      tags: found.tags || [],
      is_pinned: Boolean(found.is_pinned),
      entry_date: found.entry_date || toLocalDateString(),
    };
    setDraft(nextDraft);
    lastSavedRef.current = JSON.stringify(nextDraft);
    setSaveStatus('idle');
    setPreviewMode(false);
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

  const handleCreateNote = async (type = 'note') => {
    try {
      const created = await createNote({
        title: type === 'journal' ? `Journal — ${formatDisplayDate(toLocalDateString(), { month: 'short', day: 'numeric' })}` : '',
        content: '',
        note_type: type,
        color: type === 'sticky' ? 'lavender' : 'default',
        category: type === 'journal' ? 'Journal' : 'General',
        tags: [],
        entry_date: toLocalDateString(),
      });
      setSelectedId(created.id);
      if (layout === 'sticky') setStickyModalOpen(true);
      toast.success(type === 'journal' ? 'New journal page ready.' : type === 'sticky' ? 'New sticky note created.' : 'New note created.');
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

  const insertFormat = (prefix, suffix = '') => {
    const el = textareaRef.current;
    if (!el || !draft) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = draft.content.slice(start, end) || 'text';
    const next = `${draft.content.slice(0, start)}${prefix}${selected}${suffix}${draft.content.slice(end)}`;
    setDraft((prev) => ({ ...prev, content: next }));
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 0);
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
          title="Select or start a note"
          description="Write freely — every edit autosaves quietly to your private account."
          actionLabel="Create a note"
          onAction={() => handleCreateNote('note')}
        />
      );
    }

    const stickyStyle = draft.note_type === 'sticky' ? getStickyStyle(draft.color, colorMode) : undefined;

    return (
      <div className="flex flex-col h-full rounded-card border border-line p-4 sm:p-5 transition-colors" style={stickyStyle}>
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-line">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Note type"
              value={draft.note_type}
              onChange={(e) => setDraft((p) => ({ ...p, note_type: e.target.value }))}
              className="text-xs font-semibold bg-surface-alt border border-line rounded-control px-2.5 py-1.5 text-ink"
            >
              <option value="note">Note</option>
              <option value="sticky">Sticky note</option>
              <option value="journal">Journal entry</option>
            </select>
            <select
              aria-label="Note category"
              value={draft.category}
              onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value }))}
              className="text-xs font-semibold bg-surface-alt border border-line rounded-control px-2.5 py-1.5 text-ink"
            >
              {NOTE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {draft.note_type === 'journal' && (
              <input
                type="date"
                aria-label="Journal entry date"
                value={draft.entry_date}
                onChange={(e) => setDraft((p) => ({ ...p, entry_date: e.target.value }))}
                className="text-xs bg-surface-alt border border-line rounded-control px-2.5 py-1.5 text-ink"
              />
            )}
          </div>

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
              onClick={() => setPreviewMode((v) => !v)}
              title={previewMode ? 'Edit text' : 'Preview formatting'}
              className={`p-1.5 rounded-control border text-xs font-semibold inline-flex items-center gap-1 ${
                previewMode ? 'bg-accent-soft border-accent text-accent' : 'bg-surface-alt border-line text-ink-secondary'
              }`}
            >
              {previewMode ? <PenLine className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{previewMode ? 'Edit' : 'Preview'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleTogglePin(draft)}
              aria-label={draft.is_pinned ? 'Unpin note' : 'Pin note'}
              className={`p-1.5 rounded-control transition-colors ${
                draft.is_pinned ? 'text-accent bg-accent-soft' : 'text-ink-muted hover:bg-surface-alt'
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
          placeholder={draft.note_type === 'journal' ? 'Journal title…' : 'Untitled note'}
          className="w-full bg-transparent text-xl font-display font-bold text-ink placeholder:text-ink-muted/70 focus:outline-none mb-2"
        />

        {/* Formatting Toolbar */}
        {!previewMode && (
          <div className="flex flex-wrap items-center gap-1 pb-2 mb-2 border-b border-line/70">
            <button
              type="button"
              title="Heading"
              onClick={() => insertFormat('## ')}
              className="p-1.5 rounded-md text-ink-secondary hover:bg-surface-alt hover:text-ink"
            >
              <Heading2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Bold"
              onClick={() => insertFormat('**', '**')}
              className="p-1.5 rounded-md text-ink-secondary hover:bg-surface-alt hover:text-ink"
            >
              <Bold className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Italic"
              onClick={() => insertFormat('*', '*')}
              className="p-1.5 rounded-md text-ink-secondary hover:bg-surface-alt hover:text-ink"
            >
              <Italic className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Underline"
              onClick={() => insertFormat('__', '__')}
              className="p-1.5 rounded-md text-ink-secondary hover:bg-surface-alt hover:text-ink"
            >
              <Underline className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Bullet list"
              onClick={() => insertFormat('\n- ')}
              className="p-1.5 rounded-md text-ink-secondary hover:bg-surface-alt hover:text-ink"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Checklist item"
              onClick={() => insertFormat('\n- [ ] ')}
              className="p-1.5 rounded-md text-ink-secondary hover:bg-surface-alt hover:text-ink"
            >
              <CheckSquare className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Body */}
        {previewMode ? (
          <div className="flex-1 min-h-[240px] overflow-y-auto py-1">
            <FormattedPreview content={draft.content} />
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            value={draft.content}
            onChange={(e) => setDraft((p) => ({ ...p, content: e.target.value }))}
            placeholder={
              draft.note_type === 'journal'
                ? 'Dear diary, what stayed with you today?'
                : 'Write your thoughts, lists, or study notes here...'
            }
            className="flex-1 min-h-[240px] w-full bg-transparent text-sm leading-relaxed text-ink placeholder:text-ink-muted/70 focus:outline-none resize-none"
          />
        )}

        {/* Tags */}
        <div className="pt-3 mt-3 border-t border-line flex flex-wrap items-center gap-1.5">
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
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink">Notes & Journal</h1>
          <p className="text-sm text-ink-muted">Private notebook, colorful sticky notes & daily reflections with autosave.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-surface border border-line rounded-control p-0.5">
            <button
              type="button"
              onClick={() => setLayout('notebook')}
              aria-label="Notebook layout"
              className={`px-2.5 py-1.5 rounded-[calc(var(--radius-control)-2px)] inline-flex items-center gap-1.5 text-xs font-semibold ${
                layout === 'notebook' ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" /> Notebook
            </button>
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
          </div>
          <button type="button" onClick={() => handleCreateNote(typeFilter === 'journal' ? 'journal' : layout === 'sticky' ? 'sticky' : 'note')} className="dn-btn-primary">
            <Plus className="h-4 w-4" /> New note
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="dn-card p-3.5 flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'note', label: 'Notes' },
            { id: 'sticky', label: 'Sticky' },
            { id: 'journal', label: 'Journal' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id)}
              className={`px-3 py-1.5 rounded-badge text-xs font-semibold transition-colors ${
                typeFilter === t.id ? 'bg-accent text-accent-ink' : 'bg-surface-alt text-ink-secondary hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 flex-1 md:max-w-md">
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
            className="dn-input py-2 text-sm sm:w-36"
          >
            <option value="all">All categories</option>
            {NOTE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content */}
      {layout === 'notebook' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Sidebar list */}
          <div className="lg:col-span-4 space-y-2 max-h-[540px] overflow-y-auto pr-0.5">
            {filteredNotes.length === 0 ? (
              <div className="dn-card p-6 text-center text-sm text-ink-muted">
                No matching notes yet.
              </div>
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
                      {stripFormatting(n.content) || 'Empty page…'}
                    </p>
                    <div className="flex items-center justify-between mt-2 text-[10px] font-semibold text-ink-muted">
                      <span className="capitalize">{n.note_type} · {n.category}</span>
                      <span>{formatShortDate(n.entry_date || toLocalDateString(new Date(n.updated_at)))}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Spacious Editor */}
          <div className="lg:col-span-8 dn-card min-h-[460px] flex flex-col border-0 shadow-none bg-transparent">
            {renderEditor()}
          </div>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="dn-card">
          <EmptyState
            icon={NotebookPen}
            title="Your sticky board is clear"
            description="Create a colorful note or journal entry to keep ideas close at hand."
            actionLabel="Add sticky note"
            onAction={() => handleCreateNote('sticky')}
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
                <h3 className="text-sm font-display font-bold text-ink truncate flex-1 min-w-0">{n.title || 'Untitled note'}</h3>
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
                <span className="capitalize">{n.category}</span>
                <span>{formatShortDate(n.entry_date || toLocalDateString(new Date(n.updated_at)))}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Editor Modal for Sticky Grid */}
      <Modal
        open={stickyModalOpen && layout === 'sticky'}
        onClose={() => setStickyModalOpen(false)}
        title="Edit note"
        subtitle="Changes autosave automatically."
        maxWidth="max-w-2xl"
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
