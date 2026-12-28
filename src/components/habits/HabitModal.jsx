import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { FieldLabel, HabitIcon, Modal } from '../ui';
import { COLOR_OPTIONS, HABIT_ICON_OPTIONS } from '../../lib/constants';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';

export function HabitModal({ open, onClose, initialHabit = null }) {
  const { createHabit, updateHabit } = useData();
  const toast = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState('daily');
  const [targetPerWeek, setTargetPerWeek] = useState(1);
  const [icon, setIcon] = useState('droplets');
  const [color, setColor] = useState(COLOR_OPTIONS[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialHabit) {
      setName(initialHabit.name || '');
      setDescription(initialHabit.description || '');
      setFrequency(initialHabit.frequency || 'daily');
      setTargetPerWeek(initialHabit.target_per_week || (initialHabit.frequency === 'weekly' ? 1 : 7));
      setIcon(initialHabit.icon || 'sparkles');
      setColor(initialHabit.color || COLOR_OPTIONS[0]);
    } else {
      setName('');
      setDescription('');
      setFrequency('daily');
      setTargetPerWeek(1);
      setIcon('droplets');
      setColor(COLOR_OPTIONS[0]);
    }
  }, [open, initialHabit]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description,
        frequency,
        target_per_week: frequency === 'daily' ? 7 : Math.max(1, Math.min(7, Number(targetPerWeek) || 1)),
        icon,
        color,
      };
      if (initialHabit) {
        await updateHabit(initialHabit.id, payload);
        toast.success('Habit updated!');
      } else {
        await createHabit(payload);
        toast.success('Habit created!');
      }
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not save habit.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialHabit ? 'Edit habit' : 'New habit'}
      subtitle="Keep it small, kind, and easy to repeat."
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <FieldLabel htmlFor="habit-name">Habit name</FieldLabel>
          <input
            id="habit-name"
            className="dn-input"
            placeholder="e.g. Drink 4L of water"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
          />
        </div>
        <div>
          <FieldLabel htmlFor="habit-desc" optional>
            Tiny note
          </FieldLabel>
          <input
            id="habit-desc"
            className="dn-input"
            placeholder="e.g. Right after waking up"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="habit-freq">Frequency</FieldLabel>
            <select
              id="habit-freq"
              className="dn-input"
              value={frequency}
              onChange={(e) => {
                const next = e.target.value;
                setFrequency(next);
                if (next === 'weekly' && targetPerWeek > 6) setTargetPerWeek(1);
              }}
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </div>
          {frequency === 'weekly' && (
            <div>
              <FieldLabel htmlFor="habit-target">Days per week</FieldLabel>
              <input
                id="habit-target"
                type="number"
                min={1}
                max={7}
                className="dn-input"
                value={targetPerWeek}
                onChange={(e) => setTargetPerWeek(e.target.value)}
              />
            </div>
          )}
        </div>

        <div>
          <FieldLabel>Choose an icon</FieldLabel>
          <div className="grid grid-cols-7 gap-2">
            {HABIT_ICON_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.label}
                onClick={() => setIcon(opt.id)}
                className={`h-10 rounded-control flex items-center justify-center border transition-colors ${
                  icon === opt.id
                    ? 'bg-accent-soft border-accent text-accent'
                    : 'bg-surface-alt border-line text-ink-secondary hover:text-ink'
                }`}
              >
                <HabitIcon name={opt.id} className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>

        <div>
          <FieldLabel>Choose a color ({COLOR_OPTIONS.length} colors)</FieldLabel>
          <div className="grid grid-cols-8 gap-2">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Color ${c}`}
                className="h-8 w-8 rounded-full flex items-center justify-center hover:scale-110 transition-transform mx-auto"
                style={{ backgroundColor: c }}
              >
                {color === c && <Check className="h-4 w-4 text-white" />}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-line">
          <button type="button" onClick={onClose} className="dn-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving || !name.trim()} className="dn-btn-primary">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {initialHabit ? 'Save changes' : 'Create habit'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
