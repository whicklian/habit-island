import type {
  CompanionId,
  HabitExtras,
  IslandPreferences,
  JournalEntry,
} from '../types'
import { addDays, getTodayKey } from './dates'
import { DEMO_USER_ID } from './demoStore'

export type UserLocalState = {
  habitExtras: Record<string, HabitExtras>
  dailySteps: Record<string, number> // key: `${date}:${habitId}`
  journals: Record<string, JournalEntry>
  shieldedDates: string[]
  islandPrefs: IslandPreferences
}

const DEFAULT_PREFS: IslandPreferences = {
  biome: 'emerald',
  weather: 'clear',
  enabledCompanions: ['turtle', 'fox', 'owl', 'whale', 'deer'],
}

function storageKey(userId: string) {
  return `habit-island:extras:v2:${userId}`
}

function buildDemoExtras(): UserLocalState {
  const today = getTodayKey()
  const yesterday = addDays(today, -1)
  return {
    habitExtras: {
      'demo-habit-water': {
        routine: 'morning',
        targetCount: 3,
        sortOrder: 0,
        note: 'Full glass right after waking, lunch, and afternoon',
      },
      'demo-habit-meditate': {
        routine: 'morning',
        targetCount: 1,
        sortOrder: 1,
        note: 'Slow 4-4-6 breathing by the window',
      },
      'demo-habit-walk': {
        routine: 'afternoon',
        targetCount: 1,
        sortOrder: 2,
        note: 'Step outside without phone notifications',
      },
      'demo-habit-strength': {
        routine: 'afternoon',
        targetCount: 1,
        sortOrder: 3,
      },
      'demo-habit-read': {
        routine: 'evening',
        targetCount: 1,
        sortOrder: 4,
        note: 'Fiction or essays before sleep',
      },
    },
    dailySteps: {
      [`${today}:demo-habit-water`]: 3,
    },
    journals: {
      [yesterday]: {
        date: yesterday,
        mood: 'calm',
        note: 'A short afternoon walk completely reset my energy for the evening.',
        updatedAt: new Date(Date.now() - 86400_000).toISOString(),
      },
    },
    shieldedDates: [],
    islandPrefs: { ...DEFAULT_PREFS },
  }
}

export function loadUserLocalState(userId: string): UserLocalState {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserLocalState>
      return {
        habitExtras: parsed.habitExtras ?? {},
        dailySteps: parsed.dailySteps ?? {},
        journals: parsed.journals ?? {},
        shieldedDates: Array.isArray(parsed.shieldedDates) ? parsed.shieldedDates : [],
        islandPrefs: {
          biome: parsed.islandPrefs?.biome ?? DEFAULT_PREFS.biome,
          weather: parsed.islandPrefs?.weather ?? DEFAULT_PREFS.weather,
          enabledCompanions: Array.isArray(parsed.islandPrefs?.enabledCompanions)
            ? (parsed.islandPrefs.enabledCompanions as CompanionId[])
            : [...DEFAULT_PREFS.enabledCompanions],
        },
      }
    }
  } catch {
    // ignore storage errors
  }

  if (userId === DEMO_USER_ID) {
    const seeded = buildDemoExtras()
    saveUserLocalState(userId, seeded)
    return seeded
  }

  return {
    habitExtras: {},
    dailySteps: {},
    journals: {},
    shieldedDates: [],
    islandPrefs: { ...DEFAULT_PREFS },
  }
}

export function saveUserLocalState(userId: string, state: UserLocalState): void {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(state))
  } catch {
    // ignore storage errors
  }
}

export function resetDemoLocalState(): UserLocalState {
  const seeded = buildDemoExtras()
  saveUserLocalState(DEMO_USER_ID, seeded)
  return seeded
}

export function getHabitExtras(
  map: Record<string, HabitExtras>,
  habitId: string,
  fallbackOrder = 0
): HabitExtras {
  const existing = map[habitId]
  if (existing) {
    return {
      routine: existing.routine || 'anytime',
      targetCount: Math.max(1, Math.min(12, existing.targetCount || 1)),
      sortOrder: typeof existing.sortOrder === 'number' ? existing.sortOrder : fallbackOrder,
      note: existing.note,
    }
  }
  return {
    routine: 'anytime',
    targetCount: 1,
    sortOrder: fallbackOrder,
  }
}

export function stepKey(dateStr: string, habitId: string): string {
  return `${dateStr}:${habitId}`
}
