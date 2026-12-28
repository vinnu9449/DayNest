import React, { useMemo, useState } from 'react';
import { Plus, Check, Pencil, Trash2, X, Flag, Sparkles, GripVertical } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { ConfirmDialog, EmptyState } from '../components/ui';
import { YearSelect } from '../components/ui/YearSelect';
import { getDefaultResolutionYear, getResolutionYears } from '../lib/dateUtils';
import { applySavedOrder, useListReorder } from '../hooks/useReorder';

export function ResolutionsPage() {
  const { dashboardWidgets, updateProfile } = useAuth();
  const { resolutions, createResolution, updateResolution, deleteResolution } = useData();
  const toast = useToast();

  const availableYears = useMemo(() => getResolutionYears(), []);
  const [selectedYear, setSelectedYear] = useState(() => getDefaultResolutionYear());
  const [filter, setFilter] = useState('all'); // 'all' | 'active' | 'done'

  const [newTitle, setNewTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [justCompletedId, setJustCompletedId] = useState(null);

  const savedOrderMap = dashboardWidgets.resolutionOrder || {};
  const savedYearOrder = savedOrderMap[selectedYear] || [];

  const yearResolutions = useMemo(() => {
    const raw = resolutions.filter((r) => Number(r.year) === selectedYear);
    return applySavedOrder(raw, savedYearOrder);
  }, [resolutions, selectedYear, savedYearOrder]);

  const filtered = useMemo(() => {
    if (filter === 'active') return yearResolutions.filter((r) => !r.is_completed);
    if (filter === 'done') return yearResolutions.filter((r) => r.is_completed);
    return yearResolutions;
  }, [yearResolutions, filter]);

  const doneCount = yearResolutions.filter((r) => r.is_completed).length;
  const pct = yearResolutions.length > 0 ? Math.round((doneCount / yearResolutions.length) * 100) : 0;

  const saveOrder = async (ids) => {
    try {
      await updateProfile({
        dashboard_widgets: {
          ...dashboardWidgets,
          resolutionOrder: { ...savedOrderMap, [selectedYear]: ids },
        },
      });
    } catch (err) {
      toast.error(err.message || 'Could not save order.');
    }
  };

  const reorder = useListReorder(yearResolutions, saveOrder);

  const handleAdd = async (e) => {
    e.preventDefault();
    const clean = newTitle.trim();
    if (!clean) return;
    setAdding(true);
    try {
      await createResolution({ year: selectedYear, title: clean });
      setNewTitle('');
      toast.success(`Added to ${selectedYear} resolutions!`);
    } catch (err) {
      toast.error(err.message || 'Could not add resolution.');
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (res) => {
    try {
      const next = !res.is_completed;
      await updateResolution(res.id, { is_completed: next });
      if (next) {
        setJustCompletedId(res.id);
        setTimeout(() => setJustCompletedId(null), 350);
      }
    } catch (err) {
      toast.error(err.message || 'Could not update resolution.');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const clean = editingTitle.trim();
    if (!clean || !editingId) return;
    try {
      await updateResolution(editingId, { title: clean });
      setEditingId(null);
      setEditingTitle('');
    } catch (err) {
      toast.error(err.message || 'Could not update resolution.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteResolution(toDelete.id);
      toast.info('Resolution removed.');
      setToDelete(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete resolution.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-dn-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink">Resolutions</h1>
          <p className="text-sm text-ink-muted">Keep the promises that matter most this year and next.</p>
        </div>
        <YearSelect
          ariaLabel="Select resolution year"
          value={selectedYear}
          options={availableYears}
          onChange={(yr) => {
            setSelectedYear(yr);
            setEditingId(null);
          }}
        />
      </div>

      {/* Progress Card */}
      <section className="dn-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-control bg-secondary-tint text-accent flex items-center justify-center shrink-0">
              <Flag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-display font-bold text-ink">Resolutions for {selectedYear}</h2>
              <p className="text-xs text-ink-muted">
                {yearResolutions.length === 0
                  ? 'Start with one small intention below.'
                  : `${doneCount} of ${yearResolutions.length} achieved (${pct}%)`}
              </p>
            </div>
          </div>
          <span className="text-xl font-display font-bold text-accent">{pct}%</span>
        </div>

        <div className="h-2.5 rounded-full bg-surface-alt overflow-hidden">
          <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {[
            { id: 'all', label: `All (${yearResolutions.length})` },
            { id: 'active', label: `Active (${yearResolutions.length - doneCount})` },
            { id: 'done', label: `Done (${doneCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1 rounded-badge text-xs font-semibold transition-colors ${
                filter === tab.id ? 'bg-accent text-accent-ink' : 'bg-surface-alt text-ink-secondary hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Resolutions List + Add New at Bottom */}
      <section className="dn-card p-5 space-y-4">
        {filtered.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title={`No ${filter === 'all' ? '' : `${filter} `}resolutions for ${selectedYear}`}
            description="Write down a simple, meaningful resolution below."
          />
        ) : (
          <ul className="space-y-2.5">
            {filtered.map((res) => {
              const isEditing = editingId === res.id;
              const isDragging = reorder.draggingId === res.id;
              const isOver = reorder.overId === res.id && reorder.draggingId && reorder.draggingId !== res.id;
              const popping = justCompletedId === res.id;
              const dragProps = filter === 'all' && !isEditing ? reorder.getItemProps(res.id) : {};

              return (
                <li
                  key={res.id}
                  {...dragProps}
                  className={`group flex items-center gap-3 p-3.5 rounded-control border transition-all select-none ${
                    res.is_completed
                      ? 'bg-success-soft/50 border-success/25'
                      : 'bg-surface-alt border-line hover:border-line-strong'
                  } ${isDragging ? 'opacity-65 scale-[1.01] ring-2 ring-accent shadow-float cursor-grabbing' : ''} ${
                    isOver ? 'ring-2 ring-accent/70 bg-accent-soft/40' : ''
                  } ${popping ? 'animate-dn-pop' : ''}`}
                >
                  {filter === 'all' && !isEditing && (
                    <GripVertical className="h-4 w-4 text-ink-muted/60 group-hover:text-ink-muted shrink-0 cursor-grab" />
                  )}

                  <button
                    type="button"
                    data-no-drag="true"
                    onClick={() => handleToggle(res)}
                    aria-label={`Toggle resolution ${res.title}`}
                    className={`h-6 w-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                      res.is_completed ? 'bg-success border-success text-white' : 'border-line-strong hover:border-accent'
                    }`}
                  >
                    {res.is_completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </button>

                  {isEditing ? (
                    <form onSubmit={handleSaveEdit} className="flex-1 flex items-center gap-2 min-w-0">
                      <input
                        type="text"
                        autoFocus
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        className="dn-input py-1.5 px-2.5 text-sm flex-1 min-w-0"
                      />
                      <button type="submit" aria-label="Save resolution" className="p-1.5 rounded-md text-success hover:bg-success-soft">
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel edit"
                        onClick={() => {
                          setEditingId(null);
                          setEditingTitle('');
                        }}
                        className="p-1.5 rounded-md text-ink-muted hover:bg-surface"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <span
                        className={`text-sm font-medium flex-1 min-w-0 break-words ${
                          res.is_completed ? 'line-through text-ink-muted' : 'text-ink'
                        }`}
                      >
                        {res.title}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0" data-no-drag="true">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(res.id);
                            setEditingTitle(res.title);
                          }}
                          aria-label={`Edit ${res.title}`}
                          className="p-1.5 rounded-md text-ink-muted hover:text-accent hover:bg-accent-soft"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(res)}
                          aria-label={`Delete ${res.title}`}
                          className="p-1.5 rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Add New at Bottom */}
        <form onSubmit={handleAdd} className="flex gap-2 pt-2 border-t border-line">
          <input
            type="text"
            className="dn-input text-sm py-2.5 flex-1"
            placeholder={`Add a resolution for ${selectedYear}...`}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <button type="submit" disabled={adding || !newTitle.trim()} className="dn-btn-primary px-4 shrink-0">
            <Plus className="h-4 w-4" /> Add
          </button>
        </form>

        {yearResolutions.length > 1 && filter === 'all' && (
          <p className="text-[11px] text-ink-muted">Tip: Drag or double-click & pull any resolution to rearrange order.</p>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete resolution?"
        message={`Remove “${toDelete?.title}” from your ${selectedYear} resolutions?`}
        busy={deleting}
      />
    </div>
  );
}
