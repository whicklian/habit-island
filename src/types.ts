export type HabitSchedule =
  | { type: 'daily' }
  | { type: 'weekly'; days: number[] } // 0 = Sun ... 6 = Sat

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
