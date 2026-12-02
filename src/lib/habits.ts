import type { Completion, Habit, HabitDraft, IslandStage, Milestone } from '../types'
import {
  addDays,
  getDayOfWeek,
  getLastNDays,
  getTodayKey,
  isHabitScheduledOnDate,
} from './dates'

export const HABIT_ICONS = [
  '🌱', '💧', '📖', '🏃', '🧘', '✍️', '🥗', '😴',
  '💪', '☀️', '🎨', '🎸', '🧠', '🌿', '🚲', '🧹',
  '🍵', '🎧', '🚶', '🌊', '🪴', '📝', '🍎', '✨',
] as const

export const HABIT_COLORS = [
  { name: 'Forest', value: '#277453', soft: '#e8f2e9' },
  { name: 'Sage', value: '#4e8a67', soft: '#eaf4ee' },
  { name: 'Ocean', value: '#2c7a8c', soft: '#e6f3f6' },
  { name: 'Coral', value: '#cf6a55', soft: '#fbefec' },
  { name: 'Amber', value: '#c4832c', soft: '#fbf3e5' },
  { name: 'Lavender', value: '#6f65a8', soft: '#f0eef9' },
  { name: 'Terracotta', value: '#a96249', soft: '#f6edea' },
  { name: 'Berry', value: '#9c4e74', soft: '#f8edf2' },
] as const

export const DEFAULT_HABIT_COLOR = HABIT_COLORS[0].value

export const HABIT_PRESETS: HabitDraft[] = [
  { name: 'Drink a glass of water', icon: '💧', color: '#2c7a8c', schedule: { type: 'daily' } },
  { name: 'Read 10 pages', icon: '📖', color: '#6f65a8', schedule: { type: 'daily' } },
  { name: 'Take a 15-min walk', icon: '🚶', color: '#277453', schedule: { type: 'daily' } },
  { name: 'Meditate for 5 min', icon: '🧘', color: '#4e8a67', schedule: { type: 'daily' } },
  { name: 'Write 3 lines in journal', icon: '✍️', color: '#c4832c', schedule: { type: 'daily' } },
  { name: 'Stretch or move body', icon: '💪', color: '#cf6a55', schedule: { type: 'weekly', days: [1, 3, 5] } },
]

export const ISLAND_STAGES: IslandStage[] = [
  {
    level: 0,
    title: 'Quiet Atoll',
    subtitle: 'A peaceful stretch of sand waiting for its first seed.',
    unlockLabel: 'Complete 1 habit to sprout grass',
    minPoints: 0,
  },
  {
    level: 1,
    title: 'Sprouting Meadow',
    subtitle: 'Fresh emerald grass is taking root across your shore.',
    unlockLabel: '2 pts — Grow your first tree',
    minPoints: 1,
  },
  {
    level: 2,
    title: 'Sapling Grove',
    subtitle: 'A sturdy tree sways in the sea breeze.',
    unlockLabel: '3 pts — Unlock lanterns & wildflowers',
    minPoints: 2,
  },
  {
    level: 3,
    title: 'Lantern Path',
    subtitle: 'Wildflowers and warm garden lanterns brighten the grove.',
    unlockLabel: '4 pts — Build a wooden harbor pier',
    minPoints: 3,
  },
  {
    level: 4,
    title: 'Harbor Cove',
    subtitle: 'A wooden pier and rowboat welcome calm mornings.',
    unlockLabel: '5 pts — Build the island cottage',
    minPoints: 4,
  },
  {
    level: 5,
    title: 'Cottage Haven',
    subtitle: 'Warm hearth light glows from your hillside cottage.',
    unlockLabel: '7 pts — Bloom a cherry blossom tree',
    minPoints: 5,
  },
  {
    level: 6,
    title: 'Blossom Terrace',
    subtitle: 'Petals drift across the meadow with butterflies & fireflies.',
    unlockLabel: '10 pts — Awaken the island waterfall',
    minPoints: 7,
  },
  {
    level: 7,
    title: 'Waterfall Sanctuary',
    subtitle: 'A clear spring feeds a sparkling lagoon while seabirds glide.',
    unlockLabel: '14 pts — Raise the coastal lighthouse',
    minPoints: 10,
  },
  {
    level: 8,
    title: 'Lighthouse Paradise',
    subtitle: 'Your flourishing sanctuary shines as a beacon of daily care.',
    unlockLabel: 'Max island sanctuary reached',
    minPoints: 14,
  },
]

export function getSoftColor(hex: string | null | undefined): string {
  const match = HABIT_COLORS.find((c) => c.value.toLowerCase() === (hex || '').toLowerCase())
  return match ? match.soft : '#e8f2e9'
}

export function getHabitColor(hex: string | null | undefined): string {
  return hex && /^#[0-9a-f]{3,8}$/i.test(hex) ? hex : DEFAULT_HABIT_COLOR
}

export function computeIslandProgression(params: {
  selectedDayCompletions: number
  selectedDayScheduledCount: number
  totalCompletions: number
  islandStreak: number
}) {
  const { selectedDayCompletions, selectedDayScheduledCount, totalCompletions, islandStreak } = params
  const isPerfectDay =
    selectedDayScheduledCount > 0 && selectedDayCompletions >= selectedDayScheduledCount
  const vitalityBonus = Math.min(6, Math.floor(totalCompletions / 10)) + Math.min(3, Math.floor(islandStreak / 3))
  const points = selectedDayCompletions + (isPerfectDay ? 1 : 0) + vitalityBonus

  let stage = ISLAND_STAGES[0]
  for (const s of ISLAND_STAGES) {
    if (points >= s.minPoints) {
      stage = s
    }
  }

  const nextStage = ISLAND_STAGES.find((s) => s.level === stage.level + 1) ?? null
  const progressToNext = nextStage
    ? Math.min(
        1,
        Math.max(0, (points - stage.minPoints) / Math.max(1, nextStage.minPoints - stage.minPoints))
      )
    : 1

  return {
    points,
    stage,
    nextStage,
    progressToNext,
    isPerfectDay,
    vitalityBonus,
  }
}

export function getHabitStreaks(
  habit: Habit,
  completions: Completion[],
  todayStr = getTodayKey()
): { current: number; best: number } {
  const completedDates = new Set(
    completions.filter((c) => c.habit_id === habit.id).map((c) => c.completed_on)
  )

  if (completedDates.size === 0) {
    return { current: 0, best: 0 }
  }

  // Current streak: walk backward up to 120 days from today.
  // If today is scheduled and not yet completed, don't break streak until yesterday is checked.
  let current = 0
  let cursor = todayStr

  if (isHabitScheduledOnDate(habit, cursor) && !completedDates.has(cursor)) {
    cursor = addDays(cursor, -1)
  }

  for (let i = 0; i < 120; i++) {
    const scheduled = isHabitScheduledOnDate(habit, cursor)
    const done = completedDates.has(cursor)
    if (done) {
      current++
    } else if (scheduled) {
      break
    }
    cursor = addDays(cursor, -1)
  }

  // Best streak over the last 120 days
  const days = getLastNDays(120, todayStr)
  let best = 0
  let running = 0
  for (const d of days) {
    const scheduled = isHabitScheduledOnDate(habit, d)
    const done = completedDates.has(d)
    if (done) {
      running++
      if (running > best) best = running
    } else if (scheduled) {
      running = 0
    }
  }

  return { current, best: Math.max(best, current) }
}

export function getIslandStreakStats(
  habits: Habit[],
  completions: Completion[],
  todayStr = getTodayKey()
) {
  const activeHabits = habits.filter((h) => !h.archived_at)
  const byDate = new Map<string, Set<string>>()

  for (const c of completions) {
    let set = byDate.get(c.completed_on)
    if (!set) {
      set = new Set<string>()
      byDate.set(c.completed_on, set)
    }
    set.add(c.habit_id)
  }

  // Current island streak: consecutive days with >= 1 completion
  let currentStreak = 0
  let cursor = todayStr
  if (!byDate.has(cursor)) {
    cursor = addDays(cursor, -1)
  }
  for (let i = 0; i < 120; i++) {
    if ((byDate.get(cursor)?.size ?? 0) > 0) {
      currentStreak++
      cursor = addDays(cursor, -1)
    } else {
      break
    }
  }

  // Longest island streak & perfect days in last 90 days
  const last90 = getLastNDays(90, todayStr)
  let longestStreak = 0
  let run = 0
  let perfectDays = 0

  for (const d of last90) {
    const doneSet = byDate.get(d)
    const doneCount = doneSet?.size ?? 0
    if (doneCount > 0) {
      run++
      if (run > longestStreak) longestStreak = run
    } else {
      run = 0
    }

    const scheduledForDay = activeHabits.filter((h) => isHabitScheduledOnDate(h, d))
    if (
      scheduledForDay.length > 0 &&
      scheduledForDay.every((h) => doneSet?.has(h.id))
    ) {
      perfectDays++
    }
  }

  // 30-day completion rate
  const last30 = getLastNDays(30, todayStr)
  let totalScheduled30 = 0
  let totalCompleted30 = 0
  for (const d of last30) {
    const doneSet = byDate.get(d)
    const scheduled = activeHabits.filter((h) => isHabitScheduledOnDate(h, d))
    totalScheduled30 += scheduled.length
    for (const h of scheduled) {
      if (doneSet?.has(h.id)) totalCompleted30++
    }
  }

  const thirtyDayRate =
    totalScheduled30 > 0 ? Math.round((totalCompleted30 / totalScheduled30) * 100) : 0

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    perfectDays,
    thirtyDayRate,
    byDate,
  }
}

export function getWeeklyRhythm(
  habits: Habit[],
  completions: Completion[],
  todayStr = getTodayKey()
) {
  const activeHabits = habits.filter((h) => !h.archived_at)
  const last56 = getLastNDays(56, todayStr) // 8 full weeks
  const byDate = new Map<string, Set<string>>()
  for (const c of completions) {
    let set = byDate.get(c.completed_on)
    if (!set) {
      set = new Set()
      byDate.set(c.completed_on, set)
    }
    set.add(c.habit_id)
  }

  const scheduledTotals = Array(7).fill(0) as number[]
  const completedTotals = Array(7).fill(0) as number[]

  for (const d of last56) {
    const dow = getDayOfWeek(d)
    const doneSet = byDate.get(d)
    const scheduled = activeHabits.filter((h) => isHabitScheduledOnDate(h, d))
    scheduledTotals[dow] += scheduled.length
    for (const h of scheduled) {
      if (doneSet?.has(h.id)) completedTotals[dow]++
    }
  }

  // Return Mon..Sun order (1,2,3,4,5,6,0)
  const order = [1, 2, 3, 4, 5, 6, 0]
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return order.map((dow) => {
    const sched = scheduledTotals[dow]
    const done = completedTotals[dow]
    const rate = sched > 0 ? Math.round((done / sched) * 100) : 0
    return { dow, label: labels[dow], rate, done, scheduled: sched }
  })
}

export function computeMilestones(params: {
  habits: Habit[]
  completions: Completion[]
  longestStreak: number
  perfectDays: number
}): Milestone[] {
  const { habits, completions, longestStreak, perfectDays } = params
  const activeCount = habits.filter((h) => !h.archived_at).length
  const total = completions.length

  return [
    {
      id: 'first-sprout',
      title: 'First Sprout',
      description: 'Complete your very first habit check-in.',
      icon: '🌱',
      unlocked: total >= 1,
      progress: Math.min(total, 1),
      target: 1,
    },
    {
      id: 'three-day-spark',
      title: '3-Day Spark',
      description: 'Keep your island growing for 3 consecutive days.',
      icon: '✨',
      unlocked: longestStreak >= 3,
      progress: Math.min(longestStreak, 3),
      target: 3,
    },
    {
      id: 'perfect-day',
      title: 'Perfect Sun',
      description: 'Complete every scheduled habit in a single day.',
      icon: '☀️',
      unlocked: perfectDays >= 1,
      progress: Math.min(perfectDays, 1),
      target: 1,
    },
    {
      id: 'seven-day-rhythm',
      title: 'Weekly Rhythm',
      description: 'Reach a 7-day island streak.',
      icon: '🌿',
      unlocked: longestStreak >= 7,
      progress: Math.min(longestStreak, 7),
      target: 7,
    },
    {
      id: 'diverse-garden',
      title: 'Diverse Gardener',
      description: 'Cultivate at least 5 active habits on your island.',
      icon: '🪴',
      unlocked: activeCount >= 5,
      progress: Math.min(activeCount, 5),
      target: 5,
    },
    {
      id: 'quarter-century',
      title: '25 Check-ins',
      description: 'Log 25 habit completions in your recent history.',
      icon: '🌸',
      unlocked: total >= 25,
      progress: Math.min(total, 25),
      target: 25,
    },
    {
      id: 'five-perfect',
      title: 'Golden Horizon',
      description: 'Celebrate 5 perfect days.',
      icon: '🏝️',
      unlocked: perfectDays >= 5,
      progress: Math.min(perfectDays, 5),
      target: 5,
    },
    {
      id: 'fourteen-day-grove',
      title: 'Fortnight Grove',
      description: 'Sustain a 14-day streak without missing a beat.',
      icon: '🌲',
      unlocked: longestStreak >= 14,
      progress: Math.min(longestStreak, 14),
      target: 14,
    },
    {
      id: 'century-bloom',
      title: 'Century Sanctuary',
      description: 'Log 100 total habit completions.',
      icon: '🏮',
      unlocked: total >= 100,
      progress: Math.min(total, 100),
      target: 100,
    },
  ]
}
