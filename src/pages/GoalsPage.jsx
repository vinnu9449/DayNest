import React, { useMemo, useState } from 'react';
import {
  Plus,
  Target,
  Check,
  Pencil,
  Trash2,
  Calendar,
  Loader2,
  CheckCircle2,
  Circle,
  Trophy,
} from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { ConfirmDialog, EmptyState, FieldLabel, Modal } from '../components/ui';
import { COLOR_OPTIONS } from '../lib/constants';
import { daysUntil, formatDisplayDate } from '../lib/dateUtils';

export function GoalsPage() {
  const { goals, createGoal, updateGoal, deleteGoal, addMilestone, toggleMilestone, deleteMilestone } = useData();
  const toast = useToast();

  const [horizonFilter, setHorizonFilter] = useState('all'); // 'all' | 'short' | 'long' | 'completed'
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [goalToDelete, setGoalToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [milestoneInputs, setMilestoneInputs] = useState({});

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [horizon, setHorizon] = useState('short');
  const [targetDate, setTargetDate] = useState('');
  const [color, setColor] = useState(COLOR_OPTIONS[0]);
  const [draftMilestones, setDraftMilestones] = useState([]);
  const [newDraftMilestone, setNewDraftMilestone] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredGoals = useMemo(() => {
    return goals.filter((g) => {
      if (horizonFilter === 'completed') return g.is_completed;
      if (horizonFilter === 'short') return !g.is_completed && g.horizon === 'short';
      if (horizonFilter === 'long') return !g.is_completed && g.horizon === 'long';
      return true;
    });
  }, [goals, horizonFilter]);

  const openNew = () => {
    setEditingGoal(null);
    setTitle('');
    setDescription('');
    setHorizon('short');
    setTargetDate('');
    setColor(COLOR_OPTIONS[0]);
    setDraftMilestones([]);
    setNewDraftMilestone('');
    setModalOpen(true);
  };

  const openEdit = (g) => {
    setEditingGoal(g);
    setTitle(g.title);
    setDescription(g.description || '');
    setHorizon(g.horizon || 'short');
    setTargetDate(g.target_date || '');
    setColor(g.color || COLOR_OPTIONS[0]);
    setDraftMilestones([]);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      if (editingGoal) {
        await updateGoal(editingGoal.id, {
          title: title.trim(),
          description,
          horizon,
          target_date: targetDate || null,
          color,
        });
        toast.success('Goal updated!');
      } else {
        await createGoal({
          title: title.trim(),
          description,
          horizon,
          target_date: targetDate || null,
          color,
          milestones: draftMilestones,
        });
        toast.success('Goal created!');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err.message || 'Could not save goal.');
    } finally {
      setSaving(false);
    }
  };

  const handleInlineAddMilestone = async (e, goalId) => {
    e.preventDefault();
    const text = (milestoneInputs[goalId] || '').trim();
    if (!text) return;
    try {
      await addMilestone(goalId, text);
      setMilestoneInputs((prev) => ({ ...prev, [goalId]: '' }));
    } catch (err) {
      toast.error(err.message || 'Could not add milestone.');
    }
  };

  const handleToggleGoalComplete = async (goal) => {
    try {
      const next = !goal.is_completed;
      await updateGoal(goal.id, { is_completed: next });
      if (next) toast.success(`Congrats on finishing “${goal.title}”!`);
    } catch (err) {
      toast.error(err.message || 'Could not update goal.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!goalToDelete) return;
    setDeleting(true);
    try {
      await deleteGoal(goalToDelete.id);
      toast.info('Goal deleted.');
      setGoalToDelete(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete goal.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-dn-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink">Goals</h1>
          <p className="text-sm text-ink-muted">Turn short-term and long-term dreams into calm milestones.</p>
        </div>
        <button type="button" onClick={openNew} className="dn-btn-primary self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          New goal
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `All (${goals.length})` },
          { id: 'short', label: `Short-term (${goals.filter((g) => !g.is_completed && g.horizon === 'short').length})` },
          { id: 'long', label: `Long-term (${goals.filter((g) => !g.is_completed && g.horizon === 'long').length})` },
          { id: 'completed', label: `Completed (${goals.filter((g) => g.is_completed).length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setHorizonFilter(tab.id)}
            className={`px-3.5 py-2 rounded-badge text-xs font-semibold transition-colors ${
              horizonFilter === tab.id ? 'bg-accent text-accent-ink shadow-soft' : 'bg-surface border border-line text-ink-secondary hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredGoals.length === 0 ? (
        <div className="dn-card">
          <EmptyState
            icon={Target}
            title="No goals in this view yet"
            description="Add a meaningful milestone you’d love to work toward at your own pace."
            actionLabel="Create a goal"
            onAction={openNew}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGoals.map((goal) => {
            const milestones = goal.milestones || [];
            const daysLeft = goal.target_date ? daysUntil(goal.target_date) : null;

            return (
              <div key={goal.id} className={`dn-card p-5 space-y-4 ${goal.is_completed ? 'opacity-85' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className="px-2 py-0.5 rounded-badge text-[10px] font-bold uppercase tracking-wide"
                        style={{ backgroundColor: `${goal.color}20`, color: goal.color }}
                      >
                        {goal.horizon === 'long' ? 'Long-term' : 'Short-term'}
                      </span>
                      {goal.is_completed && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-badge bg-success-soft text-success text-[10px] font-bold">
                          <Trophy className="h-3 w-3" /> Completed
                        </span>
                      )}
                    </div>
                    <h2 className={`text-lg font-display font-bold text-ink leading-snug ${goal.is_completed ? 'line-through text-ink-muted' : ''}`}>
                      {goal.title}
                    </h2>
                    {goal.description && <p className="text-xs text-ink-muted mt-1 leading-relaxed">{goal.description}</p>}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(goal)}
                      aria-label={`Edit ${goal.title}`}
                      className="p-1.5 rounded-md text-ink-muted hover:text-accent hover:bg-accent-soft"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setGoalToDelete(goal)}
                      aria-label={`Delete ${goal.title}`}
                      className="p-1.5 rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink-secondary">Progress</span>
                    <span className="font-bold text-ink">{goal.progress}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-surface-alt overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${goal.progress}%`, backgroundColor: goal.is_completed ? 'var(--success)' : goal.color }}
                    />
                  </div>
                  {milestones.length === 0 && !goal.is_completed && (
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      aria-label={`Adjust progress for ${goal.title}`}
                      value={goal.progress}
                      onChange={(e) => updateGoal(goal.id, { progress: Number(e.target.value) })}
                      className="w-full accent-[var(--accent)] cursor-pointer"
                    />
                  )}
                </div>

                {goal.target_date && (
                  <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Target: {formatDisplayDate(goal.target_date, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    {!goal.is_completed && daysLeft !== null && (
                      <span className={`font-semibold ${daysLeft < 0 ? 'text-danger' : 'text-accent'}`}>
                        ({daysLeft === 0 ? 'Today' : daysLeft > 0 ? `${daysLeft}d left` : `${Math.abs(daysLeft)}d past`})
                      </span>
                    )}
                  </div>
                )}

                {/* Milestones */}
                <div className="pt-3 border-t border-line space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    Milestones ({milestones.filter((m) => m.is_completed).length}/{milestones.length})
                  </p>
                  {milestones.map((m) => (
                    <div key={m.id} className="flex items-center gap-2 group">
                      <button
                        type="button"
                        onClick={() => toggleMilestone(goal.id, m.id, !m.is_completed)}
                        aria-label={`Toggle milestone ${m.title}`}
                        className="text-ink-muted hover:text-accent shrink-0"
                      >
                        {m.is_completed ? (
                          <CheckCircle2 className="h-4 w-4 text-success" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>
                      <span className={`text-sm flex-1 min-w-0 truncate ${m.is_completed ? 'line-through text-ink-muted' : 'text-ink'}`}>
                        {m.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteMilestone(goal.id, m.id)}
                        aria-label={`Delete milestone ${m.title}`}
                        className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-ink-muted hover:text-danger transition-opacity"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  {!goal.is_completed && (
                    <form onSubmit={(e) => handleInlineAddMilestone(e, goal.id)} className="flex gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="Add a milestone..."
                        value={milestoneInputs[goal.id] || ''}
                        onChange={(e) => setMilestoneInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))}
                        className="dn-input py-1.5 text-xs flex-1"
                      />
                      <button type="submit" className="dn-btn-secondary min-h-[34px] px-3 text-xs">
                        Add
                      </button>
                    </form>
                  )}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleToggleGoalComplete(goal)}
                    className={goal.is_completed ? 'dn-btn-secondary text-xs min-h-[36px]' : 'dn-btn-primary text-xs min-h-[36px]'}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {goal.is_completed ? 'Reopen goal' : 'Mark completed'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGoal ? 'Edit goal' : 'New goal'}
        subtitle="Break big ideas into calm, achievable steps."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="goal-title">Goal title</FieldLabel>
            <input
              id="goal-title"
              className="dn-input"
              placeholder="e.g. Launch my portfolio site"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="goal-desc" optional>
              Why it matters
            </FieldLabel>
            <textarea
              id="goal-desc"
              rows={2}
              className="dn-input resize-none"
              placeholder="A brief note to keep yourself inspired..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="goal-horizon">Time horizon</FieldLabel>
              <select id="goal-horizon" className="dn-input" value={horizon} onChange={(e) => setHorizon(e.target.value)}>
                <option value="short">Short-term</option>
                <option value="long">Long-term</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="goal-date" optional>
                Target date
              </FieldLabel>
              <input
                id="goal-date"
                type="date"
                className="dn-input"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>

          <div>
            <FieldLabel>Color</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Color ${c}`}
                  className="h-8 w-8 rounded-full flex items-center justify-center hover:scale-110 transition-transform"
                  style={{ backgroundColor: c }}
                >
                  {color === c && <Check className="h-4 w-4 text-white" />}
                </button>
              ))}
            </div>
          </div>

          {!editingGoal && (
            <div className="pt-2 border-t border-line">
              <FieldLabel optional>Starter milestones</FieldLabel>
              <div className="space-y-1.5 mb-2">
                {draftMilestones.map((m, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-surface-alt px-3 py-1.5 rounded-control text-sm">
                    <span>{m.title}</span>
                    <button
                      type="button"
                      onClick={() => setDraftMilestones((p) => p.filter((_, i) => i !== idx))}
                      className="text-ink-muted hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  className="dn-input flex-1"
                  placeholder="Add a milestone..."
                  value={newDraftMilestone}
                  onChange={(e) => setNewDraftMilestone(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (newDraftMilestone.trim()) {
                        setDraftMilestones((p) => [...p, { title: newDraftMilestone.trim(), is_completed: false }]);
                        setNewDraftMilestone('');
                      }
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newDraftMilestone.trim()) {
                      setDraftMilestones((p) => [...p, { title: newDraftMilestone.trim(), is_completed: false }]);
                      setNewDraftMilestone('');
                    }
                  }}
                  className="dn-btn-secondary px-3"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-3 border-t border-line">
            <button type="button" onClick={() => setModalOpen(false)} className="dn-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving || !title.trim()} className="dn-btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingGoal ? 'Save changes' : 'Create goal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(goalToDelete)}
        onClose={() => setGoalToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete goal?"
        message={`Delete “${goalToDelete?.title}” and all of its milestones?`}
        busy={deleting}
      />
    </div>
  );
}
