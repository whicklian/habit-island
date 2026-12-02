import { useEffect, useState } from 'react'
import type { Habit, HabitDraft, HabitExtras, HabitRoutine, HabitSchedule } from '../types'
import {
  DEFAULT_HABIT_COLOR,
  HABIT_COLORS,
  HABIT_ICONS,
  HABIT_PRESETS,
  HABIT_ROUTINES,
} from '../lib/habits'
import { normalizeSchedule, WEEKDAY_LABELS } from '../lib/dates'

type HabitModalProps = {
  open: boolean
  editingHabit: Habit | null
  initialExtras?: HabitExtras
  onClose: () => void
  onSave: (draft: HabitDraft, habitId?: string) => Promise<void>
  onArchive?: (habit: Habit) => Promise<void>
}

const TARGET_COUNTS = [1, 2, 3, 4, 5, 8] as const

export function HabitModal({
  open,
  editingHabit,
  initialExtras,
  onClose,
  onSave,
  onArchive,
}: HabitModalProps) {
  const initialSchedule = editingHabit
    ? normalizeSchedule(editingHabit.schedule)
    : { type: 'daily' as const }
  const [name, setName] = useState(() => editingHabit?.name ?? '')
  const [icon, setIcon] = useState<string>(() => editingHabit?.icon || '🌱')
  const [color, setColor] = useState<string>(() => editingHabit?.color || DEFAULT_HABIT_COLOR)
  const [routine, setRoutine] = useState<HabitRoutine>(() => initialExtras?.routine ?? 'anytime')
  const [targetCount, setTargetCount] = useState<number>(() => initialExtras?.targetCount ?? 1)
  const [note, setNote] = useState<string>(() => initialExtras?.note ?? '')
  const [scheduleType, setScheduleType] = useState<'daily' | 'weekly'>(() =>
    initialSchedule.type === 'weekly' ? 'weekly' : 'daily'
  )
  const [days, setDays] = useState<number[]>(() =>
    initialSchedule.type === 'weekly' ? initialSchedule.days : [1, 2, 3, 4, 5]
  )
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  function toggleDay(dayIdx: number) {
    setDays((prev) => {
      if (prev.includes(dayIdx)) {
        if (prev.length === 1) return prev
        return prev.filter((d) => d !== dayIdx)
      }
      return [...prev, dayIdx].sort((a, b) => a - b)
    })
  }

  function applyPreset(preset: HabitDraft) {
    setName(preset.name)
    setIcon(preset.icon)
    setColor(preset.color)
    setRoutine(preset.routine ?? 'anytime')
    setTargetCount(preset.targetCount ?? 1)
    if (preset.schedule.type === 'weekly') {
      setScheduleType('weekly')
      setDays(preset.schedule.days)
    } else {
      setScheduleType('daily')
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || saving) return

    const schedule: HabitSchedule =
      scheduleType === 'daily' || days.length === 7
        ? { type: 'daily' }
        : { type: 'weekly', days }

    setSaving(true)
    try {
      await onSave(
        {
          name: trimmed,
          icon,
          color,
          schedule,
          routine,
          targetCount,
          note: note.trim() || undefined,
        },
        editingHabit?.id
      )
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="habit-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="habit-modal-title" className="modal-title">
              {editingHabit ? 'Edit habit' : 'Plant a new habit'}
            </h2>
            <p className="modal-subtitle">
              Customize its icon, routine, daily target, and schedule.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {!editingHabit && (
          <div className="preset-section">
            <span className="field-label">Quick starters</span>
            <div className="preset-chips">
              {HABIT_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  className="preset-chip"
                  onClick={() => applyPreset(preset)}
                >
                  <span>{preset.icon}</span>
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="field-group">
            <label htmlFor="habit-name-input" className="field-label">
              Habit name
            </label>
            <div className="habit-preview-input">
              <span
                className="habit-preview-badge"
                style={{ backgroundColor: `${color}1f`, borderColor: `${color}44` }}
                aria-hidden="true"
              >
                {icon}
              </span>
              <input
                id="habit-name-input"
                type="text"
                className="habit-input"
                placeholder="e.g. Read 10 pages before bed"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                autoFocus
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="habit-note-input" className="field-label">
              Tiny cue or intention <span className="field-optional">(optional)</span>
            </label>
            <input
              id="habit-note-input"
              type="text"
              className="habit-input"
              placeholder="e.g. After brewing morning tea, sit by the window"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={140}
            />
          </div>

          <div className="field-row-two">
            <div className="field-group">
              <span className="field-label">Time of day</span>
              <div className="routine-picker">
                {HABIT_ROUTINES.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    className={`routine-chip${routine === r.value ? ' is-active' : ''}`}
                    onClick={() => setRoutine(r.value)}
                    aria-pressed={routine === r.value}
                  >
                    <span>{r.icon}</span>
                    <span>{r.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Daily target</span>
              <div className="target-picker">
                {TARGET_COUNTS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={`target-chip${targetCount === count ? ' is-active' : ''}`}
                    onClick={() => setTargetCount(count)}
                    aria-pressed={targetCount === count}
                    title={count === 1 ? 'Single check-in' : `${count} steps per day`}
                  >
                    {count}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Icon</span>
            <div className="icon-grid" role="radiogroup" aria-label="Choose habit icon">
              {HABIT_ICONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={`icon-choice${icon === emoji ? ' is-selected' : ''}`}
                  onClick={() => setIcon(emoji)}
                  aria-checked={icon === emoji}
                  role="radio"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Accent color</span>
            <div className="color-row" role="radiogroup" aria-label="Choose accent color">
              {HABIT_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className={`color-swatch${color === c.value ? ' is-selected' : ''}`}
                  style={{ backgroundColor: c.value }}
                  onClick={() => setColor(c.value)}
                  aria-label={c.name}
                  title={c.name}
                  aria-checked={color === c.value}
                  role="radio"
                />
              ))}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Schedule</span>
            <div className="schedule-toggle">
              <button
                type="button"
                className={`segment-btn${scheduleType === 'daily' ? ' is-active' : ''}`}
                onClick={() => setScheduleType('daily')}
              >
                Every day
              </button>
              <button
                type="button"
                className={`segment-btn${scheduleType === 'weekly' ? ' is-active' : ''}`}
                onClick={() => setScheduleType('weekly')}
              >
                Specific days
              </button>
            </div>

            {scheduleType === 'weekly' && (
              <div className="weekday-picker" role="group" aria-label="Select days of week">
                {[1, 2, 3, 4, 5, 6, 0].map((dayIdx) => {
                  const active = days.includes(dayIdx)
                  return (
                    <button
                      key={dayIdx}
                      type="button"
                      className={`day-chip${active ? ' is-active' : ''}`}
                      style={active ? { backgroundColor: color, borderColor: color } : undefined}
                      onClick={() => toggleDay(dayIdx)}
                      aria-pressed={active}
                    >
                      {WEEKDAY_LABELS[dayIdx]}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="modal-actions">
            {editingHabit && onArchive ? (
              <button
                type="button"
                className="danger-ghost-btn"
                onClick={async () => {
                  await onArchive(editingHabit)
                  onClose()
                }}
              >
                Archive habit
              </button>
            ) : (
              <span />
            )}
            <div className="modal-actions-right">
              <button type="button" className="ghost-btn" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="add-button modal-submit"
                disabled={saving || !name.trim()}
              >
                {saving ? 'Saving…' : editingHabit ? 'Save changes' : 'Plant habit'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
