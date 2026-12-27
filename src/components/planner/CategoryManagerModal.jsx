import React, { useState } from 'react';
import { Plus, Trash2, Check, Loader2 } from 'lucide-react';
import { Modal, FieldLabel } from '../ui';
import { COLOR_OPTIONS } from '../../lib/constants';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';

export function CategoryManagerModal({ open, onClose }) {
  const { categories, createCategory, deleteCategory } = useData();
  const toast = useToast();

  const [name, setName] = useState('');
  const [color, setColor] = useState(COLOR_OPTIONS[0]);
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await createCategory({ name: name.trim(), color });
      setName('');
      toast.success('Category added!');
    } catch (err) {
      toast.error(err.message || 'Could not add category.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (cat) => {
    try {
      await deleteCategory(cat.id);
      toast.info(`Removed "${cat.name}".`);
    } catch (err) {
      toast.error(err.message || 'Could not delete category.');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Manage categories" subtitle="Create custom color labels for your tasks.">
      <form onSubmit={handleCreate} className="space-y-3 mb-5 pb-5 border-b border-line">
        <div>
          <FieldLabel htmlFor="cat-name">New category name</FieldLabel>
          <div className="flex gap-2">
            <input
              id="cat-name"
              className="dn-input flex-1"
              placeholder="e.g. Errands, Creative, Fitness"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" disabled={busy || !name.trim()} className="dn-btn-primary shrink-0">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {COLOR_OPTIONS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`Select color ${c}`}
              className="h-7 w-7 rounded-full flex items-center justify-center transition-transform hover:scale-110"
              style={{ backgroundColor: c }}
            >
              {color === c && <Check className="h-4 w-4 text-white" />}
            </button>
          ))}
        </div>
      </form>

      <div className="space-y-2">
        {categories.length === 0 ? (
          <p className="text-sm text-ink-muted text-center py-4">No categories yet. Add one above!</p>
        ) : (
          categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between px-3 py-2.5 rounded-control bg-surface-alt border border-line"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-3.5 w-3.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                <span className="text-sm font-semibold text-ink truncate">{cat.name}</span>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(cat)}
                aria-label={`Delete ${cat.name}`}
                className="p-1.5 rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}
