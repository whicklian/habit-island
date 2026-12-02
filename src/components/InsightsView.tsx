import { useMemo, useState } from 'react'
import type { Completion, Habit, JournalEntry } from '../types'
import {
  formatMonthDay,
  getDayOfWeek,
  getLastNDays,
  isHabitScheduledOnDate,
} from '../lib/dates'
import {
  getHabitColor,
  getHabitStreaks,
  getIslandStreakStats,
  getWeeklyRhythm,
  MOOD_OPTIONS,
} from '../lib/habits'

type InsightsViewProps = {
  habits: Habit[]
  completions: Completion[]
  shieldedDates: string[]
  journals: Record<string, JournalEntry>
  todayKey: string
  onSelectDate?: (dateStr: string) => void
}

export function InsightsView({
  habits,
  completions,
  shieldedDates,
  journals,
  todayKey,
  onSelectDate,
}: InsightsViewProps) {
  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived_at),
    [habits]
  )

  const shieldSet = useMemo(() => new Set(shieldedDates), [shieldedDates])

  const stats = useMemo(
    () => getIslandStreakStats(habits, completions, todayKey, shieldedDates),
    [habits, completions, todayKey, shieldedDates]
  )

  const weeklyRhythm = useMemo(
    () => getWeeklyRhythm(habits, completions, todayKey),
    [habits, completions, todayKey]
  )

  const [hoveredDay, setHoveredDay] = useState<{
    date: string
    done: number
    scheduled: number
    shielded: boolean
  } | null>(null)

  const heatmapWeeks = useMemo(() => {
    const rawDays = getLastNDays(91, todayKey)
    const firstDow = getDayOfWeek(rawDays[0])
    const padded: (string | null)[] = [
      ...Array<null>(firstDow).fill(null),
      ...rawDays,
    ]
    const weeks: (string | null)[][] = []
    for (let i = 0; i < padded.length; i += 7) {
      weeks.push(padded.slice(i, i + 7))
    }
    return weeks
  }, [todayKey])

  const habitBreakdown = useMemo(() => {
    const last30 = getLastNDays(30, todayKey)
    return activeHabits.map((habit) => {
      let scheduled = 0
      let done = 0
      for (const d of last30) {
        if (isHabitScheduledOnDate(habit, d)) {
          scheduled++
          if (stats.byDate.get(d)?.has(habit.id)) {
            done++
          }
        }
      }
      const rate = scheduled > 0 ? Math.round((done / scheduled) * 100) : 0
      const streaks = getHabitStreaks(habit, completions, todayKey, shieldedDates)
      return { habit, rate, done, scheduled, ...streaks }
    })
  }, [activeHabits, completions, stats.byDate, todayKey, shieldedDates])

  const recentJournals = useMemo(
    () =>
      Object.values(journals)
        .filter((j) => j.mood || j.note.trim().length > 0)
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 6),
    [journals]
  )

  function getIntensityLevel(done: number, scheduled: number): 0 | 1 | 2 | 3 | 4 {
    if (done === 0) return 0
    if (scheduled <= 0) return 2
    const ratio = done / scheduled
    if (ratio >= 1) return 4
    if (ratio >= 0.65) return 3
    if (ratio >= 0.35) return 2
    return 1
  }

  return (
    <div className="insights-stack">
      <div className="stats-grid">
        <div className="stat-tile">
          <span className="stat-label">Current streak</span>
          <strong className="stat-value">
            {stats.currentStreak} <small>day{stats.currentStreak === 1 ? '' : 's'}</small>
          </strong>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Best streak</span>
          <strong className="stat-value">
            {stats.longestStreak} <small>day{stats.longestStreak === 1 ? '' : 's'}</small>
          </strong>
        </div>
        <div className="stat-tile">
          <span className="stat-label">30-day rate</span>
          <strong className="stat-value">{stats.thirtyDayRate}%</strong>
        </div>
        <div className="stat-tile">
          <span className="stat-label">Perfect days</span>
          <strong className="stat-value">{stats.perfectDays}</strong>
        </div>
      </div>

      <section className="panel-card" aria-labelledby="heatmap-heading">
        <div className="panel-header-row">
          <div>
            <h2 id="heatmap-heading" className="section-title">
              90-day island garden
            </h2>
            <p className="section-caption">
              {hoveredDay
                ? `${formatMonthDay(hoveredDay.date)} — ${hoveredDay.done} of ${hoveredDay.scheduled} habits completed${hoveredDay.shielded ? ' · 🛡️ Shielded rest day' : ''}`
                : 'Hover any tile to inspect a day, or click to view its habits.'}
            </p>
          </div>
          <div className="heatmap-legend" aria-hidden="true">
            <span>Less</span>
            <i className="hm-cell level-0" />
            <i className="hm-cell level-1" />
            <i className="hm-cell level-2" />
            <i className="hm-cell level-3" />
            <i className="hm-cell level-4" />
            <span>More</span>
          </div>
        </div>

        <div className="heatmap-scroll">
          <div className="heatmap-grid" role="grid" aria-label="90-day habit completion heatmap">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="heatmap-col" role="row">
                {week.map((dateStr, dIdx) => {
                  if (!dateStr) {
                    return <span key={`empty-${wIdx}-${dIdx}`} className="hm-cell is-empty" />
                  }
                  const doneSet = stats.byDate.get(dateStr)
                  const done = doneSet?.size ?? 0
                  const scheduled = activeHabits.filter((h) =>
                    isHabitScheduledOnDate(h, dateStr)
                  ).length
                  const level = getIntensityLevel(done, scheduled)
                  const isToday = dateStr === todayKey
                  const shielded = shieldSet.has(dateStr) && done === 0

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      className={`hm-cell level-${level}${shielded ? ' is-shielded' : ''}${isToday ? ' is-today' : ''}`}
                      title={`${formatMonthDay(dateStr)}: ${done}/${scheduled} completed${shielded ? ' (Shielded)' : ''}`}
                      aria-label={`${formatMonthDay(dateStr)}: ${done} of ${scheduled} habits completed`}
                      onMouseEnter={() =>
                        setHoveredDay({ date: dateStr, done, scheduled, shielded })
                      }
                      onFocus={() =>
                        setHoveredDay({ date: dateStr, done, scheduled, shielded })
                      }
                      onMouseLeave={() => setHoveredDay(null)}
                      onClick={() => onSelectDate?.(dateStr)}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="insights-two-col">
        <section className="panel-card" aria-labelledby="rhythm-heading">
          <h2 id="rhythm-heading" className="section-title">
            Weekly rhythm
          </h2>
          <p className="section-caption">Average completion rate over the past 8 weeks.</p>

          <div className="rhythm-bars">
            {weeklyRhythm.map((item) => (
              <div key={item.dow} className="rhythm-col">
                <span className="rhythm-pct">{item.rate}%</span>
                <div className="rhythm-track">
                  <div
                    className="rhythm-fill"
                    style={{ height: `${Math.max(4, item.rate)}%` }}
                  />
                </div>
                <span className="rhythm-day">{item.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel-card" aria-labelledby="breakdown-heading">
          <h2 id="breakdown-heading" className="section-title">
            Habit consistency
          </h2>
          <p className="section-caption">30-day completion rate & streaks per habit.</p>

          {habitBreakdown.length === 0 ? (
            <p className="empty-state">Add active habits to see per-habit insights.</p>
          ) : (
            <div className="breakdown-list">
              {habitBreakdown.map(({ habit, rate, current, best }) => {
                const accent = getHabitColor(habit.color)
                return (
                  <div key={habit.id} className="breakdown-row">
                    <div className="breakdown-top">
                      <span className="breakdown-name">
                        {habit.icon || '🌱'} {habit.name}
                      </span>
                      <span className="breakdown-stats">
                        {current > 0 && <span className="mini-streak">🔥 {current}d</span>}
                        <span className="mini-best">Best {best}d</span>
                        <strong>{rate}%</strong>
                      </span>
                    </div>
                    <div className="breakdown-bar">
                      <div
                        className="breakdown-fill"
                        style={{ width: `${rate}%`, backgroundColor: accent }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {recentJournals.length > 0 && (
        <section className="panel-card" aria-labelledby="reflections-heading">
          <h2 id="reflections-heading" className="section-title">
            Recent reflections & moods
          </h2>
          <p className="section-caption">Your latest check-in notes from the island journal.</p>

          <div className="reflection-log">
            {recentJournals.map((entry) => {
              const moodInfo = MOOD_OPTIONS.find((m) => m.value === entry.mood)
              return (
                <button
                  key={entry.date}
                  type="button"
                  className="reflection-log-item"
                  onClick={() => onSelectDate?.(entry.date)}
                >
                  <div className="reflection-log-top">
                    <strong>{formatMonthDay(entry.date)}</strong>
                    {moodInfo && (
                      <span className="reflection-mood-tag" style={{ color: moodInfo.color }}>
                        {moodInfo.emoji} {moodInfo.label}
                      </span>
                    )}
                  </div>
                  {entry.note && <p className="reflection-log-text">{entry.note}</p>}
                </button>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
