export const THEMES = [
  {
    id: 'cozy',
    name: 'Cozy',
    subtitle: 'Lavender, blush, cream & peach',
    swatches: ['#EFE9FC', '#FCE7F3', '#FFEDD5', '#8262D9'],
    description: 'Soft rounded cards, gentle warmth, and optional cute stickers.',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    subtitle: 'Navy, charcoal, muted blue & slate',
    swatches: ['#0F172A', '#334155', '#DBEAFE', '#1E40AF'],
    description: 'Clean typography, structured layout, and calm modern precision.',
  },
  {
    id: 'neutral',
    name: 'Neutral',
    subtitle: 'Beige, sage green, white & warm gray',
    swatches: ['#F4EFE7', '#E5EFE8', '#CEC5B6', '#5C7F67'],
    description: 'Warm, grounded, and calming like a favorite paper notebook.',
  },
];

export const ACCENT_SWATCHES = [
  { id: 'default', label: 'Theme Default', value: null, preview: 'var(--accent)' },
  { id: 'lavender', label: 'Lavender', value: '#8262D9', preview: '#8262D9' },
  { id: 'rose', label: 'Rose', value: '#D45A88', preview: '#D45A88' },
  { id: 'peach', label: 'Terracotta', value: '#D9724B', preview: '#D9724B' },
  { id: 'sage', label: 'Sage', value: '#5C7F67', preview: '#5C7F67' },
  { id: 'navy', label: 'Slate Blue', value: '#2563EB', preview: '#2563EB' },
  { id: 'teal', label: 'Teal', value: '#0F766E', preview: '#0F766E' },
  { id: 'amber', label: 'Warm Amber', value: '#B87620', preview: '#B87620' },
];

export const DEFAULT_WIDGETS = {
  topPriorities: true,
  todayTasks: true,
  upcomingEvents: true,
  dailyHabits: true,
  quickNotes: true,
  quote: true,
  completionIndicators: true,
};

export const WIDGET_LABELS = [
  { key: 'completionIndicators', label: 'Completion indicators', desc: 'Daily progress rings & counts at the top' },
  { key: 'topPriorities', label: "Today's top 3 priorities", desc: 'Spotlight your three most important tasks' },
  { key: 'todayTasks', label: "Today's task checklist", desc: 'Check off tasks due today' },
  { key: 'upcomingEvents', label: 'Upcoming events', desc: 'Preview events & tasks for the next 7 days' },
  { key: 'dailyHabits', label: 'Daily habit checklist', desc: 'One-tap completion for active habits' },
  { key: 'quickNotes', label: 'Quick notes', desc: 'Jot down a thought directly into your notes' },
  { key: 'quote', label: 'Daily quote', desc: 'A calm rotating motivational quote' },
];

export const DEFAULT_CATEGORIES = [
  { name: 'Personal', color: '#8262D9', icon: 'heart' },
  { name: 'Study', color: '#3B82F6', icon: 'book-open' },
  { name: 'Work', color: '#0EA5E9', icon: 'briefcase' },
  { name: 'Health', color: '#10B981', icon: 'activity' },
  { name: 'Shopping', color: '#F59E0B', icon: 'shopping-bag' },
];

export const COLOR_OPTIONS = [
  '#8262D9',
  '#EC4899',
  '#F97316',
  '#F59E0B',
  '#10B981',
  '#0D9488',
  '#0EA5E9',
  '#3B82F6',
  '#5C7F67',
  '#64748B',
];

export const HABIT_ICON_OPTIONS = [
  { id: 'droplets', label: 'Water' },
  { id: 'book-open', label: 'Read' },
  { id: 'code', label: 'Code' },
  { id: 'graduation-cap', label: 'Study' },
  { id: 'footprints', label: 'Walk' },
  { id: 'sparkles', label: 'Skincare' },
  { id: 'moon', label: 'Sleep' },
  { id: 'heart', label: 'Self-care' },
  { id: 'dumbbell', label: 'Move' },
  { id: 'coffee', label: 'Morning' },
  { id: 'sun', label: 'Sunlight' },
  { id: 'music', label: 'Music' },
  { id: 'pen-line', label: 'Journal' },
  { id: 'apple', label: 'Nutrition' },
];

export const PRIORITY_META = {
  low: { label: 'Low', color: '#64748B', bgLight: '#F1F5F9', bgDark: 'rgba(148,163,184,0.18)' },
  medium: { label: 'Medium', color: '#C97A1E', bgLight: '#FEF3E2', bgDark: 'rgba(251,191,99,0.18)' },
  high: { label: 'High', color: '#D94862', bgLight: '#FDECEF', bgDark: 'rgba(248,113,138,0.18)' },
};

export const RECURRENCE_OPTIONS = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

export const REMINDER_OPTIONS = [
  { value: '', label: 'No reminder' },
  { value: '0', label: 'At time of task' },
  { value: '5', label: '5 minutes before' },
  { value: '15', label: '15 minutes before' },
  { value: '30', label: '30 minutes before' },
  { value: '60', label: '1 hour before' },
];

export const STICKY_COLORS = [
  { id: 'default', label: 'Classic', light: '#FFFFFF', dark: '#231D30', borderLight: '#E5E7EB', borderDark: '#3A3548' },
  { id: 'lavender', label: 'Lavender', light: '#F3EEFF', dark: '#2F2747', borderLight: '#DDD1FC', borderDark: '#4B3E70' },
  { id: 'blush', label: 'Blush', light: '#FDF0F6', dark: '#3D2634', borderLight: '#F6CFE1', borderDark: '#5E3A50' },
  { id: 'peach', label: 'Peach', light: '#FFF2E6', dark: '#3B2C22', borderLight: '#F9D6B6', borderDark: '#5C4435' },
  { id: 'butter', label: 'Butter', light: '#FEF9E3', dark: '#383320', borderLight: '#F5E5A4', borderDark: '#574F31' },
  { id: 'sage', label: 'Sage', light: '#ECF5EE', dark: '#223129', borderLight: '#C8E1CE', borderDark: '#375043' },
  { id: 'sky', label: 'Sky', light: '#ECF5FE', dark: '#202E3D', borderLight: '#C6DEF8', borderDark: '#344B63' },
];

export const NOTE_CATEGORIES = ['General', 'Personal', 'Journal', 'Study', 'Work', 'Ideas', 'Reading'];

export const MOTIVATIONAL_QUOTES = [
  { text: 'Small, steady steps quietly build the life you want.', author: 'DayNest' },
  { text: 'You do not have to finish everything today — just begin what matters most.', author: 'Gentle Reminder' },
  { text: 'Rest is part of the rhythm, not a break from it.', author: 'Unknown' },
  { text: 'Clarity comes from writing things down, not carrying them all in your head.', author: 'DayNest' },
  { text: 'A peaceful morning sets the tone for a kinder day.', author: 'Unknown' },
  { text: 'Consistency is softer than perfection — and lasts far longer.', author: 'DayNest' },
  { text: 'Progress looks like showing up on the ordinary days too.', author: 'Unknown' },
  { text: 'Give your energy to the three things that truly move your day forward.', author: 'DayNest' },
  { text: 'Your pace is allowed to be your own.', author: 'Gentle Reminder' },
  { text: 'Every habit you nurture today is a gift to next month’s version of you.', author: 'DayNest' },
];
