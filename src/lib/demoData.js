import { addDays, toLocalDateString } from './dateUtils';

// Clearly separated OPTIONAL sample data generator.
// Never loaded automatically for real accounts — only when a user explicitly
// chooses "Load sample demo data" in Local Preview Mode.

export function buildDemoData(categories = []) {
  const today = toLocalDateString();
  const findCat = (name) => categories.find((c) => c.name.toLowerCase() === name.toLowerCase())?.id || null;

  const tasks = [
    {
      title: 'Plan meals & grocery list for the week',
      description: 'Check the pantry before writing down fresh produce and oats.',
      due_date: today,
      due_time: '10:30',
      priority: 'high',
      is_top_priority: true,
      is_event: false,
      is_completed: false,
      recurrence: 'weekly',
      reminder_minutes: 15,
      category_id: findCat('Personal'),
      subtasks: [
        { title: 'Check fridge & freezer', is_completed: true },
        { title: 'Pick 3 easy dinners', is_completed: false },
      ],
    },
    {
      title: 'Finish reading Chapter 4 notes',
      description: 'Summarize key concepts in notebook before tomorrow.',
      due_date: today,
      due_time: '14:00',
      priority: 'high',
      is_top_priority: true,
      is_event: false,
      is_completed: false,
      recurrence: 'none',
      reminder_minutes: null,
      category_id: findCat('Study'),
      subtasks: [
        { title: 'Highlight definitions', is_completed: true },
        { title: 'Write 5 review questions', is_completed: false },
      ],
    },
    {
      title: 'Evening walk in the park',
      description: 'Leave phone on silent and enjoy 30 minutes outside.',
      due_date: today,
      due_time: '18:00',
      priority: 'medium',
      is_top_priority: true,
      is_event: true,
      is_completed: true,
      recurrence: 'daily',
      reminder_minutes: 30,
      category_id: findCat('Health'),
      subtasks: [],
    },
    {
      title: 'Reply to Maya about coffee catch-up',
      description: '',
      due_date: addDays(today, 1),
      due_time: '11:00',
      priority: 'low',
      is_top_priority: false,
      is_event: false,
      is_completed: false,
      recurrence: 'none',
      category_id: findCat('Personal'),
      subtasks: [],
    },
    {
      title: 'Study group session',
      description: 'Bring flashcards and charger.',
      due_date: addDays(today, 2),
      due_time: '16:30',
      priority: 'medium',
      is_top_priority: false,
      is_event: true,
      is_completed: false,
      recurrence: 'weekly',
      category_id: findCat('Study'),
      subtasks: [],
    },
    {
      title: 'Pick up notebooks & herbal tea',
      description: '',
      due_date: addDays(today, 3),
      due_time: null,
      priority: 'low',
      is_top_priority: false,
      is_event: false,
      is_completed: false,
      recurrence: 'none',
      category_id: findCat('Shopping'),
      subtasks: [],
    },
    {
      title: 'Back up project photos',
      description: 'Sort last month’s folder into archive.',
      due_date: addDays(today, -1),
      due_time: null,
      priority: 'medium',
      is_top_priority: false,
      is_event: false,
      is_completed: false,
      recurrence: 'none',
      category_id: findCat('Work'),
      subtasks: [],
    },
  ];

  const habits = [
    {
      name: 'Drink 8 glasses of water',
      description: 'Keep a bottle on the desk',
      frequency: 'daily',
      target_per_week: 7,
      icon: 'droplets',
      color: '#0EA5E9',
      completedDates: [0, -1, -2, -3, -4, -6].map((offset) => addDays(today, offset)),
    },
    {
      name: 'Read 20 pages',
      description: 'Before bed, no screens',
      frequency: 'daily',
      target_per_week: 7,
      icon: 'book-open',
      color: '#8262D9',
      completedDates: [-1, -2, -3, -5, -6, -7].map((offset) => addDays(today, offset)),
    },
    {
      name: 'Evening skincare',
      description: 'Cleanse + moisturize',
      frequency: 'daily',
      target_per_week: 7,
      icon: 'sparkles',
      color: '#EC4899',
      completedDates: [0, -1, -2, -3, -4, -5, -6].map((offset) => addDays(today, offset)),
    },
    {
      name: 'Practice coding',
      description: 'Build something small',
      frequency: 'weekly',
      target_per_week: 4,
      icon: 'code',
      color: '#10B981',
      completedDates: [0, -2, -4, -7, -9].map((offset) => addDays(today, offset)),
    },
    {
      name: 'Sleep by 11:00 PM',
      description: 'Wind down 30 min prior',
      frequency: 'daily',
      target_per_week: 7,
      icon: 'moon',
      color: '#5C7F67',
      completedDates: [-1, -3, -4, -5].map((offset) => addDays(today, offset)),
    },
  ];

  const notes = [
    {
      title: 'Weekend Reset Checklist',
      content: '## Gentle Reset\n- Fresh bedsheets\n- Water the balcony plants\n- Tidy desk & open window\n- Brew chamomile tea and plan next week',
      note_type: 'sticky',
      color: 'lavender',
      category: 'Personal',
      tags: ['weekend', 'routine'],
      is_pinned: true,
      entry_date: today,
    },
    {
      title: 'Books to Read Next',
      content: '- **A Psalm for the Wild-Built** — Becky Chambers\n- **Make Time** — Jake Knapp & John Zeratsky\n- **The Midnight Library** — Matt Haig',
      note_type: 'sticky',
      color: 'peach',
      category: 'Reading',
      tags: ['books'],
      is_pinned: false,
      entry_date: addDays(today, -2),
    },
    {
      title: 'Tea & Snack Ideas',
      content: '- Honey ginger oat cookies\n- Iced matcha with oat milk\n- Roasted almonds & dark chocolate squares',
      note_type: 'sticky',
      color: 'sage',
      category: 'Ideas',
      tags: ['food'],
      is_pinned: false,
      entry_date: addDays(today, -3),
    },
    {
      title: 'A quiet Sunday reflection',
      content:
        'Felt noticeably calmer after taking an hour away from screens this morning. Walking without headphones helped me notice the crisp air and clear my head for the week ahead.\n\n**Grateful for:**\n- Warm morning coffee\n- Catching up with friends\n- Starting fresh with a simple plan',
      note_type: 'journal',
      color: 'default',
      category: 'Journal',
      tags: ['gratitude', 'reflection'],
      is_pinned: false,
      entry_date: today,
    },
  ];

  const goals = [
    {
      title: 'Finish personal portfolio website',
      description: 'Clean up three projects and publish on Vercel.',
      horizon: 'short',
      target_date: addDays(today, 21),
      color: '#8262D9',
      milestones: [
        { title: 'Pick layout & color palette', is_completed: true },
        { title: 'Write project summaries', is_completed: true },
        { title: 'Build responsive contact section', is_completed: false },
        { title: 'Deploy live link', is_completed: false },
      ],
    },
    {
      title: 'Read 12 books this year',
      description: 'One calm book each month across fiction and essays.',
      horizon: 'long',
      target_date: addDays(today, 180),
      color: '#5C7F67',
      milestones: [
        { title: 'Finish books 1–3', is_completed: true },
        { title: 'Finish books 4–6', is_completed: false },
        { title: 'Finish books 7–9', is_completed: false },
        { title: 'Finish books 10–12', is_completed: false },
      ],
    },
  ];

  const year = new Date().getFullYear();
  const resolutions = [
    { year, title: 'Build a consistent daily coding habit', is_completed: false },
    { year, title: 'Read 12 books across the year', is_completed: false },
    { year, title: 'Drink enough water and walk outdoors daily', is_completed: true },
    { year, title: 'Keep a calm weekly reset routine', is_completed: false },
  ];

  return { tasks, habits, notes, goals, resolutions };
}
