import { useEffect, useState } from 'react'
import type { Habit } from '../types'
import { getHabitColor } from '../lib/habits'
import { playTimerCompleteBell } from '../lib/sound'

type FocusTimerProps = {
  habit: Habit
  isCompletedToday: boolean
  soundEnabled: boolean
  onCompleteHabit: () => void
  onClose: () => void
}

const PRESET_MINUTES = [5, 10, 15, 25] as const

export function FocusTimer({
  habit,
  isCompletedToday,
  soundEnabled,
  onCompleteHabit,
  onClose,
}: FocusTimerProps) {
  const [durationSec, setDurationSec] = useState(10 * 60)
  const [remainingSec, setRemainingSec] = useState(10 * 60)
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    setRunning(false)
    setFinished(false)
    setRemainingSec(durationSec)
  }, [habit.id, durationSec])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer)
          setRunning(false)
          setFinished(true)
          playTimerCompleteBell(soundEnabled)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => window.clearInterval(timer)
  }, [running, soundEnabled])

  const mins = Math.floor(remainingSec / 60)
  const secs = remainingSec % 60
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  const progress = durationSec > 0 ? (durationSec - remainingSec) / durationSec : 0
  const accent = getHabitColor(habit.color)

  const radius = 26
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - progress)

  return (
    <section className="focus-banner" aria-label={`Focus timer for ${habit.name}`}>
      <div className="focus-left">
        <div className="focus-ring-wrap" aria-hidden="true">
          <svg width="64" height="64" viewBox="0 0 64 64">
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke="#e4ece4"
              strokeWidth="5"
            />
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke={accent}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 32 32)"
            />
          </svg>
          <span className="focus-ring-emoji">{habit.icon || '🌱'}</span>
        </div>

        <div className="focus-info">
          <p className="focus-eyebrow">
            {finished ? 'Session complete!' : running ? 'Focusing now' : 'Focus session'}
          </p>
          <h3 className="focus-habit-title">{habit.name}</h3>
          <div className="focus-presets">
            {PRESET_MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                className={`focus-preset-pill${durationSec === m * 60 ? ' is-active' : ''}`}
                onClick={() => {
                  setDurationSec(m * 60)
                  setRemainingSec(m * 60)
                  setRunning(false)
                  setFinished(false)
                }}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="focus-right">
        <span className="focus-clock" aria-live="off">
          {formatted}
        </span>
        <div className="focus-controls">
          <button
            type="button"
            className="add-button focus-primary-btn"
            style={{ backgroundColor: accent }}
            onClick={() => {
              if (finished) {
                setRemainingSec(durationSec)
                setFinished(false)
                setRunning(true)
              } else {
                setRunning((r) => !r)
              }
            }}
          >
            {running ? 'Pause' : finished ? 'Restart' : 'Start'}
          </button>

          {!isCompletedToday && (
            <button
              type="button"
              className="ghost-btn-sm"
              onClick={() => {
                onCompleteHabit()
                setRunning(false)
              }}
            >
              ✓ Mark done
            </button>
          )}

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close focus timer"
          >
            ✕
          </button>
        </div>
      </div>
    </section>
  )
}
