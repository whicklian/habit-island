import type { Completion, Habit } from '../types'
import { addDays, getTodayKey, isHabitScheduledOnDate } from './dates'

const DEMO_HABITS_KEY = 'habit-island:demo:habits:v1'
const DEMO_COMPLETIONS_KEY = 'habit-island:demo:completions:v1'

export const DEMO_USER_ID = 'demo-gardener'

function buildSeedData(): { habits: Habit[]; completions: Completion[] } {
  const today = getTodayKey()
  const createdBase = new Date(Date.now() - 28 * 86400_000).toISOString()

  const habits: Habit[] = [
    {
      id: 'demo-habit-water',
      user_id: DEMO_USER_ID,
      name: 'Morning hydration',
      icon: '💧',
      color: '#2c7a8c',
      schedule: { type: 'daily' },
      created_at: createdBase,
      archived_at: null,
    },
    {
      id: 'demo-habit-read',
      user_id: DEMO_USER_ID,
      name: 'Read 15 pages',
      icon: '📖',
      color: '#6f65a8',
      schedule: { type: 'daily' },
      created_at: createdBase,
      archived_at: null,
    },
    {
      id: 'demo-habit-walk',
      user_id: DEMO_USER_ID,
      name: 'Walk outdoors 20 min',
      icon: '🚶',
      color: '#277453',
      schedule: { type: 'daily' },
      created_at: createdBase,
      archived_at: null,
    },
    {
      id: 'demo-habit-meditate',
      user_id: DEMO_USER_ID,
      name: 'Mindful breathing (5m)',
      icon: '🧘',
      color: '#4e8a67',
      schedule: { type: 'daily' },
      created_at: createdBase,
      archived_at: null,
    },
    {
      id: 'demo-habit-strength',
      user_id: DEMO_USER_ID,
      name: 'Mobility & stretch',
      icon: '💪',
      color: '#cf6a55',
      schedule: { type: 'weekly', days: [1, 3, 5, 6] },
      created_at: createdBase,
      archived_at: null,
    },
  ]

  const completions: Completion[] = []
  let seq = 1

  // Generate organic 28-day history with a solid recent 6-day streak
  for (let offset = 27; offset >= 1; offset--) {
    const dateStr = addDays(today, -offset)
    for (let hIdx = 0; hIdx < habits.length; hIdx++) {
      const habit = habits[hIdx]
      if (!isHabitScheduledOnDate(habit, dateStr)) continue
      // Deterministic pseudo-random pattern so the heatmap looks natural & rich
      const hash = (offset * 13 + hIdx * 7) % 10
      const keep = offset <= 6 ? hash !== 9 : hash < 7
      if (keep) {
        completions.push({
          id: `demo-comp-${seq++}`,
          habit_id: habit.id,
          user_id: DEMO_USER_ID,
          completed_on: dateStr,
          created_at: `${dateStr}T09:00:00.000Z`,
        })
      }
    }
  }

  // Mark 2 habits completed today so the island is immediately alive with room to grow
  for (const habit of habits.slice(0, 2)) {
    completions.push({
      id: `demo-comp-${seq++}`,
      habit_id: habit.id,
      user_id: DEMO_USER_ID,
      completed_on: today,
      created_at: new Date().toISOString(),
    })
  }

  return { habits, completions }
}

export function loadDemoData(): { habits: Habit[]; completions: Completion[] } {
  try {
    const rawHabits = localStorage.getItem(DEMO_HABITS_KEY)
    const rawCompletions = localStorage.getItem(DEMO_COMPLETIONS_KEY)
    if (rawHabits && rawCompletions) {
      return {
        habits: JSON.parse(rawHabits) as Habit[],
        completions: JSON.parse(rawCompletions) as Completion[],
      }
    }
  } catch {
    // fallback to seed
  }
  const seeded = buildSeedData()
  saveDemoData(seeded.habits, seeded.completions)
  return seeded
}

export function saveDemoData(habits: Habit[], completions: Completion[]): void {
  try {
    localStorage.setItem(DEMO_HABITS_KEY, JSON.stringify(habits))
    localStorage.setItem(DEMO_COMPLETIONS_KEY, JSON.stringify(completions))
  } catch {
    // ignore storage errors
  }
}

export function resetDemoData(): { habits: Habit[]; completions: Completion[] } {
  const seeded = buildSeedData()
  saveDemoData(seeded.habits, seeded.completions)
  return seeded
}

export function downloadExportFile(
  habits: Habit[],
  completions: Completion[],
  format: 'json' | 'csv',
  extraPayload?: Record<string, unknown>
) {
  const stamp = getTodayKey()
  let content: string
  let mime = 'application/json'
  let ext = 'json'

  if (format === 'json') {
    content = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        habits,
        completions,
        ...(extraPayload ?? {}),
      },
      null,
      2
    )
  } else {
    mime = 'text/csv;charset=utf-8'
    ext = 'csv'
    const habitMap = new Map(habits.map((h) => [h.id, h]))
    const rows = [
      ['completed_on', 'habit_name', 'habit_icon', 'habit_id', 'created_at'].join(','),
      ...completions
        .slice()
        .sort((a, b) => b.completed_on.localeCompare(a.completed_on))
        .map((c) => {
          const habit = habitMap.get(c.habit_id)
          const safeName = `"${(habit?.name ?? 'Unknown').replace(/"/g, '""')}"`
          return [c.completed_on, safeName, habit?.icon ?? '', c.habit_id, c.created_at].join(',')
        }),
    ]
    content = rows.join('\n')
  }

  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `habit-island-${stamp}.${ext}`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
