export type HabitSchedule =
  | { type: 'daily' }
  | { type: 'weekly'; days: number[] } // 0 = Sun ... 6 = Sat

export type HabitRoutine = 'anytime' | 'morning' | 'afternoon' | 'evening'

export type Habit = {
  id: string
  user_id: string
  name: string
  icon: string
  color: string
  schedule: HabitSchedule | null
  created_at: string
  archived_at: string | null
}

export type HabitDraft = {
  name: string
  icon: string
  color: string
  schedule: HabitSchedule
  routine?: HabitRoutine
  targetCount?: number
  note?: string
}

export type HabitExtras = {
  routine: HabitRoutine
  targetCount: number // 1 = standard single check, 2..12 = multi-step counter
  sortOrder: number
  note?: string
}

export type Completion = {
  id: string
  habit_id: string
  user_id: string
  completed_on: string // 'YYYY-MM-DD'
  created_at: string
}

export type TimeOfDay = 'auto' | 'dawn' | 'day' | 'sunset' | 'night'
export type ResolvedTimeOfDay = Exclude<TimeOfDay, 'auto'>

export type IslandBiome = 'emerald' | 'sakura' | 'autumn' | 'winter'
export type IslandWeather = 'clear' | 'rain' | 'mist'
export type CompanionId = 'turtle' | 'fox' | 'owl' | 'whale' | 'deer'

export type IslandPreferences = {
  biome: IslandBiome
  weather: IslandWeather
  enabledCompanions: CompanionId[]
}

export type MoodLevel = 'radiant' | 'calm' | 'steady' | 'tired' | 'rough'

export type JournalEntry = {
  date: string
  mood: MoodLevel | null
  note: string
  updatedAt: string
}

export type AmbientSound = 'off' | 'ocean' | 'rain' | 'breeze'

export type IslandStage = {
  level: number
  title: string
  subtitle: string
  unlockLabel: string
  minPoints: number
}

export type Milestone = {
  id: string
  title: string
  description: string
  icon: string
  unlocked: boolean
  progress: number
  target: number
}

export type ToastMessage = {
  id: string
  text: string
  tone?: 'success' | 'info' | 'error'
}
