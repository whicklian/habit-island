import { useEffect, useMemo } from 'react'
import type { Completion, Habit, HabitExtras } from '../types'
import {
  formatMonthDay,
  formatScheduleLabel,
  getLastNDays,
  isHabitScheduledOnDate,
} from '../lib/dates'
import { getHabitColor, getHabitStreaks, getSoftColor, HABIT_ROUTINES } from '../lib/habits'

type HabitDetailModalProps = {
  habit: Habit
  extras: HabitExtras
  completions: Completion[]
  shieldedDates: string[]
  todayKey: string
  onClose: () => void
  onEdit: () => void
  onStartFocus: () => void
  onToggleDate: (dateStr: string, isCompleted: boolean) => void
}

export function HabitDetailModal({
  habit,
  extras,
  completions,
  shieldedDates,
  todayKey,
  onClose,
  onEdit,
  onStartFocus,
  onToggleDate,
}: HabitDetailModalProps) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const habitCompletions = useMemo(
    () => completions.filter((c) => c.habit_id === habit.id),
    [completions, habit.id]
  )

  const completedSet = useMemo(
    () => new Set(habitCompletions.map((c) => c.completed_on)),
    [habitCompletions]
  )

  const shieldSet = useMemo(() => new Set(shieldedDates), [shieldedDates])

  const streaks = useMemo(
    () => getHabitStreaks(habit, completions, todayKey, shieldedDates),
    [habit, completions, todayKey, shieldedDates]
  )

  const last30 = useMemo(() => getLastNDays(30, todayKey), [todayKey])

  const rate30 = useMemo(() => {
    let scheduled = 0
    let done = 0
    for (const d of last30) {
      if (isHabitScheduledOnDate(habit, d)) {
        scheduled++
        if (completedSet.has(d)) done++
      }
    }
    return scheduled > 0 ? Math.round((done / scheduled) * 100) : 0
  }, [habit, last30, completedSet])

  const accent = getHabitColor(habit.color)
  const soft = getSoftColor(habit.color)
  const routineInfo = HABIT_ROUTINES.find((r) => r.value === extras.routine)

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-card modal-card-sm">
        <div className="modal-header">
          <div className="detail-title-wrap">
            <span className="detail-emoji" style={{ backgroundColor: soft }}>
              {habit.icon || '🌱'}
            </span>
            <div>
              <h2 id="habit-detail-title" className="modal-title">
                {habit.name}
              </h2>
              <p className="modal-subtitle">
                {formatScheduleLabel(habit.schedule)} · {routineInfo?.icon}{' '}
                {routineInfo?.label ?? 'Anytime'}
                {extras.targetCount > 1 ? ` · ${extras.targetCount}× daily` : ''}
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close details">
            ✕
          </button>
        </div>

        {extras.note && <p className="detail-note">“{extras.note}”</p>}

        <div className="detail-stats-row">
          <div className="detail-stat">
            <span>Current</span>
            <strong>🔥 {streaks.current}d</strong>
          </div>
          <div className="detail-stat">
            <span>Best</span>
            <strong>{streaks.best}d</strong>
          </div>
          <div className="detail-stat">
            <span>30d rate</span>
            <strong>{rate30}%</strong>
          </div>
          <div className="detail-stat">
            <span>Logged</span>
            <strong>{habitCompletions.length}</strong>
          </div>
        </div>

        <div className="detail-cal-section">
          <div className="detail-cal-head">
            <span className="field-label">Last 30 days</span>
            <span className="detail-cal-hint">Click any day to toggle</span>
          </div>
          <div className="detail-cal-grid">
            {last30.map((dateStr) => {
              const done = completedSet.has(dateStr)
              const scheduled = isHabitScheduledOnDate(habit, dateStr)
              const shielded = shieldSet.has(dateStr)
              const dayNum = Number(dateStr.split('-')[2])

              return (
                <button
                  key={dateStr}
                  type="button"
                  className={`detail-cal-cell${done ? ' is-done' : ''}${!scheduled ? ' is-rest' : ''}${shielded && !done ? ' is-shielded' : ''}${dateStr === todayKey ? ' is-today' : ''}`}
                  style={done ? { backgroundColor: accent, borderColor: accent, color: '#fff' } : undefined}
                  onClick={() => onToggleDate(dateStr, done)}
                  title={`${formatMonthDay(dateStr)}: ${done ? 'Completed' : shielded ? 'Shielded rest day' : scheduled ? 'Missed / pending' : 'Rest day'}`}
                >
                  {dayNum}
                </button>
              )
            })}
          </div>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="ghost-btn"
            onClick={() => {
              onClose()
              onStartFocus()
            }}
          >
            ⏱ Focus session
          </button>
          <button
            type="button"
            className="add-button modal-submit"
            onClick={() => {
              onClose()
              onEdit()
            }}
          >
            ✎ Edit habit
          </button>
        </div>
      </div>
    </div>
  )
}
