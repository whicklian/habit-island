import type { Habit, HabitSchedule } from '../types'

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
export const WEEKDAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const

export function formatLocalDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getTodayKey(): string {
  return formatLocalDate(new Date())
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0)
}

export function addDays(dateStr: string, delta: number): string {
  const d = parseLocalDate(dateStr)
  d.setDate(d.getDate() + delta)
  return formatLocalDate(d)
}

export function getLastNDays(count: number, endDateStr = getTodayKey()): string[] {
  const days: string[] = []
  for (let i = count - 1; i >= 0; i--) {
    days.push(addDays(endDateStr, -i))
  }
  return days
}

export function getDayOfWeek(dateStr: string): number {
  return parseLocalDate(dateStr).getDay()
}

export function formatReadableDate(dateStr: string, todayStr = getTodayKey()): string {
  if (dateStr === todayStr) return 'Today'
  if (dateStr === addDays(todayStr, -1)) return 'Yesterday'
  const date = parseLocalDate(dateStr)
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export function formatMonthDay(dateStr: string): string {
  const date = parseLocalDate(dateStr)
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
}

export function normalizeSchedule(schedule: HabitSchedule | null | undefined): HabitSchedule {
  if (schedule && schedule.type === 'weekly' && Array.isArray(schedule.days) && schedule.days.length > 0) {
    return {
      type: 'weekly',
      days: [...new Set(schedule.days.filter((d) => d >= 0 && d <= 6))].sort((a, b) => a - b),
    }
  }
  return { type: 'daily' }
}

export function isHabitScheduledOnDate(habit: Pick<Habit, 'schedule'>, dateStr: string): boolean {
  const schedule = normalizeSchedule(habit.schedule)
  if (schedule.type === 'daily') return true
  const day = getDayOfWeek(dateStr)
  return schedule.days.includes(day)
}

export function formatScheduleLabel(schedule: HabitSchedule | null | undefined): string {
  const norm = normalizeSchedule(schedule)
  if (norm.type === 'daily' || norm.days.length === 7) return 'Every day'
  const isWeekdays =
    norm.days.length === 5 &&
    [1, 2, 3, 4, 5].every((d) => norm.days.includes(d))
  if (isWeekdays) return 'Weekdays'
  const isWeekends =
    norm.days.length === 2 &&
    [0, 6].every((d) => norm.days.includes(d))
  if (isWeekends) return 'Weekends'
  return norm.days.map((d) => WEEKDAY_LABELS[d]).join(', ')
}

export function getGreetingForHour(hour = new Date().getHours()): string {
  if (hour < 5) return 'Quiet night'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  if (hour < 21) return 'Good evening'
  return 'Peaceful evening'
}
