import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import type {
  Completion,
  Habit,
  HabitDraft,
  TimeOfDay,
  ToastMessage,
} from '../types'
import {
  addDays,
  formatMonthDay,
  formatReadableDate,
  formatScheduleLabel,
  getDayOfWeek,
  getGreetingForHour,
  getLastNDays,
  getTodayKey,
  isHabitScheduledOnDate,
  WEEKDAY_SHORT,
} from '../lib/dates'
import {
  computeIslandProgression,
  computeMilestones,
  DEFAULT_HABIT_COLOR,
  getHabitColor,
  getHabitStreaks,
  getIslandStreakStats,
  getSoftColor,
} from '../lib/habits'
import {
  loadSoundPreference,
  playCheckChime,
  playPerfectDayChord,
  saveSoundPreference,
} from '../lib/sound'
import {
  DEMO_USER_ID,
  downloadExportFile,
  loadDemoData,
  resetDemoData,
  saveDemoData,
} from '../lib/demoStore'
import { Island } from './Island'
import { HabitModal } from './HabitModal'
import { ArchiveModal } from './ArchiveModal'
import { FocusTimer } from './FocusTimer'
import { InsightsView } from './InsightsView'
import { MilestonesView } from './MilestonesView'

type DashboardProps = {
  userId: string
  displayName?: string
  demoMode?: boolean
  onExitDemo?: () => void
}

type ActiveTab = 'today' | 'insights' | 'milestones'

const THEME_STORAGE_KEY = 'habit-island:time-of-day'

function loadTimeOfDay(): TimeOfDay {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    if (raw === 'auto' || raw === 'dawn' || raw === 'day' || raw === 'sunset' || raw === 'night') {
      return raw
    }
  } catch {
    // ignore
  }
  return 'auto'
}

export function Dashboard({
  userId,
  displayName,
  demoMode = false,
  onExitDemo,
}: DashboardProps) {
  const [initialDemo] = useState(() => (demoMode ? loadDemoData() : null))
  const [habits, setHabits] = useState<Habit[]>(() => initialDemo?.habits ?? [])
  const [completions, setCompletions] = useState<Completion[]>(() => initialDemo?.completions ?? [])
  const [loading, setLoading] = useState(() => !demoMode)
  const tempSeqRef = useRef(0)
  const [quickHabitName, setQuickHabitName] = useState('')
  const [todayKey, setTodayKey] = useState(() => getTodayKey())
  const [selectedDate, setSelectedDate] = useState(() => getTodayKey())
  const [activeTab, setActiveTab] = useState<ActiveTab>('today')
  const [showOffSchedule, setShowOffSchedule] = useState(false)

  // Modals & tools
  const [habitModalOpen, setHabitModalOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [focusHabitId, setFocusHabitId] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  // Preferences & delight
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() => loadTimeOfDay())
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundPreference())
  const [burstTrigger, setBurstTrigger] = useState(0)
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const menuRef = useRef<HTMLDivElement>(null)

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3400)
  }, [])

  // Watch for midnight rollover
  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = getTodayKey()
      setTodayKey((prev) => {
        if (prev !== current) {
          setSelectedDate((sel) => (sel === prev ? current : sel))
          return current
        }
        return prev
      })
    }, 60_000)
    return () => window.clearInterval(interval)
  }, [])

  // Close settings dropdown on outside click
  useEffect(() => {
    if (!menuOpen) return
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [menuOpen])

  // Load initial data (Supabase)
  useEffect(() => {
    if (demoMode) return
    let isCurrent = true

    async function loadData() {
      const cutoff = addDays(todayKey, -120)

      const [habitsRes, completionsRes] = await Promise.all([
        supabase
          .from('habits')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: true }),
        supabase
          .from('completions')
          .select('*')
          .eq('user_id', userId)
          .gte('completed_on', cutoff),
      ])

      if (!isCurrent) return
      if (habitsRes.error) {
        pushToast(`Could not load habits: ${habitsRes.error.message}`, 'error')
      } else if (habitsRes.data) {
        setHabits(habitsRes.data as Habit[])
      }

      if (completionsRes.error) {
        pushToast(`Could not load history: ${completionsRes.error.message}`, 'error')
      } else if (completionsRes.data) {
        setCompletions(completionsRes.data as Completion[])
      }

      setLoading(false)
    }

    void loadData()
    return () => {
      isCurrent = false
    }
  }, [demoMode, todayKey, userId, pushToast])

  // Persist demo data automatically when in demo mode
  useEffect(() => {
    if (demoMode && !loading) {
      saveDemoData(habits, completions)
    }
  }, [demoMode, loading, habits, completions])

  // Supabase Realtime sync
  useEffect(() => {
    if (demoMode) return

    const channel = supabase
      .channel(`habit-island-sync-${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'habits', filter: `user_id=eq.${userId}` },
        (payload) => {
          const incoming = payload.new as Habit
          setHabits((prev) => (prev.some((h) => h.id === incoming.id) ? prev : [...prev, incoming]))
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'habits', filter: `user_id=eq.${userId}` },
        (payload) => {
          const updated = payload.new as Habit
          setHabits((prev) => prev.map((h) => (h.id === updated.id ? updated : h)))
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'habits', filter: `user_id=eq.${userId}` },
        (payload) => {
          const removedId = (payload.old as { id?: string }).id
          if (removedId) {
            setHabits((prev) => prev.filter((h) => h.id !== removedId))
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'completions', filter: `user_id=eq.${userId}` },
        (payload) => {
          const incoming = payload.new as Completion
          setCompletions((prev) => {
            const exists = prev.some(
              (c) =>
                c.id === incoming.id ||
                (c.habit_id === incoming.habit_id && c.completed_on === incoming.completed_on)
            )
            if (exists) {
              return prev.map((c) =>
                c.habit_id === incoming.habit_id && c.completed_on === incoming.completed_on
                  ? incoming
                  : c
              )
            }
            return [...prev, incoming]
          })
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'completions', filter: `user_id=eq.${userId}` },
        (payload) => {
          const removedId = (payload.old as { id?: string }).id
          if (removedId) {
            setCompletions((prev) => prev.filter((c) => c.id !== removedId))
          }
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [demoMode, userId])

  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived_at),
    [habits]
  )

  const archivedHabits = useMemo(
    () => habits.filter((h) => Boolean(h.archived_at)),
    [habits]
  )

  const selectedDayCompletions = useMemo(
    () => completions.filter((c) => c.completed_on === selectedDate),
    [completions, selectedDate]
  )

  const selectedCompletedIds = useMemo(
    () => new Set(selectedDayCompletions.map((c) => c.habit_id)),
    [selectedDayCompletions]
  )

  const scheduledForSelected = useMemo(
    () => activeHabits.filter((h) => isHabitScheduledOnDate(h, selectedDate)),
    [activeHabits, selectedDate]
  )

  const offScheduleForSelected = useMemo(
    () => activeHabits.filter((h) => !isHabitScheduledOnDate(h, selectedDate)),
    [activeHabits, selectedDate]
  )

  const islandStats = useMemo(
    () => getIslandStreakStats(habits, completions, todayKey),
    [habits, completions, todayKey]
  )

  const scheduledDoneCount = useMemo(
    () => scheduledForSelected.filter((h) => selectedCompletedIds.has(h.id)).length,
    [scheduledForSelected, selectedCompletedIds]
  )

  const progression = useMemo(
    () =>
      computeIslandProgression({
        selectedDayCompletions: selectedDayCompletions.length,
        selectedDayScheduledCount: scheduledForSelected.length,
        totalCompletions: completions.length,
        islandStreak: islandStats.currentStreak,
      }),
    [
      selectedDayCompletions.length,
      scheduledForSelected.length,
      completions.length,
      islandStats.currentStreak,
    ]
  )

  const milestones = useMemo(
    () =>
      computeMilestones({
        habits,
        completions,
        longestStreak: islandStats.longestStreak,
        perfectDays: islandStats.perfectDays,
      }),
    [habits, completions, islandStats.longestStreak, islandStats.perfectDays]
  )

  const weekStripDays = useMemo(() => getLastNDays(7, todayKey), [todayKey])

  const focusHabit = useMemo(
    () => activeHabits.find((h) => h.id === focusHabitId) ?? null,
    [activeHabits, focusHabitId]
  )

  function handleTimeOfDayChange(mode: TimeOfDay) {
    setTimeOfDay(mode)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode)
    } catch {
      // ignore
    }
  }

  function toggleSound() {
    setSoundEnabled((prev) => {
      const next = !prev
      saveSoundPreference(next)
      if (next) playCheckChime(true)
      return next
    })
  }

  async function saveHabit(draft: HabitDraft, habitId?: string) {
    if (demoMode) {
      if (habitId) {
        setHabits((prev) =>
          prev.map((h) =>
            h.id === habitId
              ? { ...h, name: draft.name, icon: draft.icon, color: draft.color, schedule: draft.schedule }
              : h
          )
        )
        pushToast(`Updated "${draft.name}"`, 'success')
      } else {
        const created: Habit = {
          id: `demo-habit-${Date.now()}`,
          user_id: DEMO_USER_ID,
          name: draft.name,
          icon: draft.icon,
          color: draft.color,
          schedule: draft.schedule,
          created_at: new Date().toISOString(),
          archived_at: null,
        }
        setHabits((prev) => [...prev, created])
        pushToast(`Planted "${draft.name}"`, 'success')
      }
      return
    }

    if (habitId) {
      const { data, error } = await supabase
        .from('habits')
        .update({
          name: draft.name,
          icon: draft.icon,
          color: draft.color,
          schedule: draft.schedule,
        })
        .eq('id', habitId)
        .eq('user_id', userId)
        .select()
        .single()

      if (error) {
        pushToast(error.message, 'error')
        throw error
      }
      if (data) {
        setHabits((prev) => prev.map((h) => (h.id === habitId ? (data as Habit) : h)))
        pushToast(`Updated "${draft.name}"`, 'success')
      }
    } else {
      const { data, error } = await supabase
        .from('habits')
        .insert([
          {
            user_id: userId,
            name: draft.name,
            icon: draft.icon,
            color: draft.color,
            schedule: draft.schedule,
          },
        ])
        .select()
        .single()

      if (error) {
        pushToast(error.message, 'error')
        throw error
      }
      if (data) {
        setHabits((prev) => (prev.some((h) => h.id === data.id) ? prev : [...prev, data as Habit]))
        pushToast(`Planted "${draft.name}"`, 'success')
      }
    }
  }

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = quickHabitName.trim()
    if (!trimmed) return
    try {
      await saveHabit({
        name: trimmed,
        icon: '🌱',
        color: DEFAULT_HABIT_COLOR,
        schedule: { type: 'daily' },
      })
      setQuickHabitName('')
    } catch {
      // toast already displayed
    }
  }

  async function handleArchiveHabit(habit: Habit) {
    const timestamp = new Date().toISOString()
    if (focusHabitId === habit.id) setFocusHabitId(null)

    if (demoMode) {
      setHabits((prev) =>
        prev.map((h) => (h.id === habit.id ? { ...h, archived_at: timestamp } : h))
      )
      pushToast(`Archived "${habit.name}"`, 'info')
      return
    }

    const { error } = await supabase
      .from('habits')
      .update({ archived_at: timestamp })
      .eq('id', habit.id)
      .eq('user_id', userId)

    if (error) {
      pushToast(error.message, 'error')
      return
    }
    setHabits((prev) =>
      prev.map((h) => (h.id === habit.id ? { ...h, archived_at: timestamp } : h))
    )
    pushToast(`Archived "${habit.name}"`, 'info')
  }

  async function handleRestoreHabit(habit: Habit) {
    if (demoMode) {
      setHabits((prev) =>
        prev.map((h) => (h.id === habit.id ? { ...h, archived_at: null } : h))
      )
      pushToast(`Restored "${habit.name}"`, 'success')
      return
    }

    const { error } = await supabase
      .from('habits')
      .update({ archived_at: null })
      .eq('id', habit.id)
      .eq('user_id', userId)

    if (error) {
      pushToast(error.message, 'error')
      return
    }
    setHabits((prev) =>
      prev.map((h) => (h.id === habit.id ? { ...h, archived_at: null } : h))
    )
    pushToast(`Restored "${habit.name}"`, 'success')
  }

  async function handleDeleteHabitPermanent(habit: Habit) {
    if (demoMode) {
      setHabits((prev) => prev.filter((h) => h.id !== habit.id))
      setCompletions((prev) => prev.filter((c) => c.habit_id !== habit.id))
      pushToast(`Removed "${habit.name}"`, 'info')
      return
    }

    const { error } = await supabase
      .from('habits')
      .delete()
      .eq('id', habit.id)
      .eq('user_id', userId)

    if (error) {
      pushToast(error.message, 'error')
      return
    }
    setHabits((prev) => prev.filter((h) => h.id !== habit.id))
    setCompletions((prev) => prev.filter((c) => c.habit_id !== habit.id))
    pushToast(`Removed "${habit.name}"`, 'info')
  }

  async function toggleCompletion(habit: Habit, isCompleted: boolean) {
    const dateKey = selectedDate

    if (isCompleted) {
      const removed = completions.find(
        (c) => c.habit_id === habit.id && c.completed_on === dateKey
      )
      setCompletions((prev) =>
        prev.filter((c) => !(c.habit_id === habit.id && c.completed_on === dateKey))
      )

      if (demoMode) return

      const { error } = await supabase
        .from('completions')
        .delete()
        .eq('habit_id', habit.id)
        .eq('user_id', userId)
        .eq('completed_on', dateKey)

      if (error && removed) {
        setCompletions((prev) => [...prev, removed])
        pushToast(`Could not undo completion: ${error.message}`, 'error')
      }
      return
    }

    // Optimistic insert
    tempSeqRef.current += 1
    const tempId = `temp-${habit.id}-${dateKey}-${tempSeqRef.current}`
    const optimistic: Completion = {
      id: tempId,
      habit_id: habit.id,
      user_id: userId,
      completed_on: dateKey,
      created_at: new Date().toISOString(),
    }

    setCompletions((prev) => [...prev, optimistic])
    setBurstTrigger((b) => b + 1)

    // Check if this check-in completes a Perfect Day for scheduled habits
    const wasScheduled = isHabitScheduledOnDate(habit, dateKey)
    const willBePerfect =
      wasScheduled &&
      scheduledForSelected.length > 0 &&
      scheduledDoneCount + 1 >= scheduledForSelected.length

    if (willBePerfect) {
      playPerfectDayChord(soundEnabled)
      pushToast('Perfect Day! Your island is glowing ✨', 'success')
    } else {
      playCheckChime(soundEnabled)
    }

    if (demoMode) return

    const { data, error } = await supabase
      .from('completions')
      .insert([{ habit_id: habit.id, user_id: userId, completed_on: dateKey }])
      .select()
      .single()

    if (error) {
      setCompletions((prev) => prev.filter((c) => c.id !== tempId))
      pushToast(`Could not save completion: ${error.message}`, 'error')
      return
    }

    if (data) {
      setCompletions((prev) =>
        prev.map((c) => (c.id === tempId ? (data as Completion) : c))
      )
    }
  }

  function renderHabitRow(habit: Habit, isBonus = false) {
    const isCompleted = selectedCompletedIds.has(habit.id)
    const accent = getHabitColor(habit.color)
    const soft = getSoftColor(habit.color)
    const streaks = getHabitStreaks(habit, completions, todayKey)
    const scheduleLabel = formatScheduleLabel(habit.schedule)

    return (
      <div
        key={habit.id}
        className={`habit-row${isCompleted ? ' is-completed' : ''}${isBonus ? ' is-bonus' : ''}`}
      >
        <button
          onClick={() => void toggleCompletion(habit, isCompleted)}
          className="habit-check"
          type="button"
          style={
            isCompleted
              ? { borderColor: accent, backgroundColor: accent, color: '#fff' }
              : { borderColor: `${accent}66` }
          }
          aria-label={`${isCompleted ? 'Mark incomplete' : 'Complete'} ${habit.name}`}
          aria-pressed={isCompleted}
        >
          ✓
        </button>

        <span
          className="habit-emoji-badge"
          style={{ backgroundColor: soft }}
          aria-hidden="true"
        >
          {habit.icon || '🌱'}
        </span>

        <div className="habit-body">
          <span className="habit-name">{habit.name}</span>
          <div className="habit-meta">
            {scheduleLabel !== 'Every day' && (
              <span className="habit-schedule-tag">{scheduleLabel}</span>
            )}
            {streaks.current > 0 && (
              <span className="habit-streak-tag" title={`Best streak: ${streaks.best} days`}>
                🔥 {streaks.current}d
              </span>
            )}
            {isBonus && <span className="habit-bonus-tag">Rest day</span>}
          </div>
        </div>

        <div className="habit-row-actions">
          <button
            type="button"
            className={`row-action-btn${focusHabitId === habit.id ? ' is-active' : ''}`}
            onClick={() =>
              setFocusHabitId((cur) => (cur === habit.id ? null : habit.id))
            }
            title={`Start focus timer for ${habit.name}`}
            aria-label={`Focus timer for ${habit.name}`}
          >
            ⏱
          </button>
          <button
            type="button"
            className="row-action-btn"
            onClick={() => {
              setEditingHabit(habit)
              setHabitModalOpen(true)
            }}
            title={`Edit ${habit.name}`}
            aria-label={`Edit ${habit.name}`}
          >
            ✎
          </button>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <p className="loading-card">Loading your island…</p>
      </div>
    )
  }

  const greeting = getGreetingForHour()
  const isViewingToday = selectedDate === todayKey

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">🌿</span>
          <div>
            <p className="brand-name">Habit Island</p>
            <p className="brand-greeting">
              {demoMode
                ? 'Demo Sanctuary · saved locally'
                : displayName
                  ? `${greeting}, ${displayName}`
                  : greeting}
            </p>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="header-icon-btn"
            onClick={toggleSound}
            title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          >
            {soundEnabled ? '🔊' : '🔇'}
          </button>

          <div className="menu-wrapper" ref={menuRef}>
            <button
              type="button"
              className="header-icon-btn"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              title="Island options"
              aria-label="Island options"
            >
              ⋯
            </button>

            {menuOpen && (
              <div className="dropdown-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="dropdown-item"
                  onClick={() => {
                    setMenuOpen(false)
                    setArchiveOpen(true)
                  }}
                >
                  <span>📦 Archived habits</span>
                  {archivedHabits.length > 0 && (
                    <span className="dropdown-count">{archivedHabits.length}</span>
                  )}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="dropdown-item"
                  onClick={() => {
                    setMenuOpen(false)
                    downloadExportFile(habits, completions, 'json')
                    pushToast('Exported island data as JSON', 'success')
                  }}
                >
                  <span>⬇ Export JSON backup</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="dropdown-item"
                  onClick={() => {
                    setMenuOpen(false)
                    downloadExportFile(habits, completions, 'csv')
                    pushToast('Exported check-ins as CSV', 'success')
                  }}
                >
                  <span>📊 Export CSV log</span>
                </button>
                {demoMode && (
                  <button
                    type="button"
                    role="menuitem"
                    className="dropdown-item"
                    onClick={() => {
                      setMenuOpen(false)
                      const fresh = resetDemoData()
                      setHabits(fresh.habits)
                      setCompletions(fresh.completions)
                      pushToast('Demo island reset to starter garden', 'info')
                    }}
                  >
                    <span>↺ Reset demo data</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {demoMode ? (
            <button onClick={onExitDemo} className="sign-out" type="button">
              Sign in
            </button>
          ) : (
            <button
              onClick={() => void supabase.auth.signOut()}
              className="sign-out"
              type="button"
            >
              Sign out
            </button>
          )}
        </div>
      </header>

      <section className="island-card" aria-labelledby="island-title">
        <p className="eyebrow">
          {isViewingToday
            ? 'A little better every day'
            : `Viewing ${formatReadableDate(selectedDate, todayKey)}`}
        </p>
        <h1 id="island-title" className="island-title">
          {progression.stage.title}
        </h1>
        <p className="island-subtitle">{progression.stage.subtitle}</p>
        <Island
          stage={progression.stage}
          nextStage={progression.nextStage}
          progressToNext={progression.progressToNext}
          points={progression.points}
          isPerfectDay={progression.isPerfectDay}
          timeOfDay={timeOfDay}
          onTimeOfDayChange={handleTimeOfDayChange}
          burstTrigger={burstTrigger}
          streak={islandStats.currentStreak}
        />
      </section>

      <nav className="view-tabs" aria-label="Dashboard sections">
        <button
          type="button"
          className={`view-tab${activeTab === 'today' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('today')}
        >
          🌱 Daily Habits
        </button>
        <button
          type="button"
          className={`view-tab${activeTab === 'insights' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('insights')}
        >
          📈 Insights & Heatmap
        </button>
        <button
          type="button"
          className={`view-tab${activeTab === 'milestones' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('milestones')}
        >
          ✨ Milestones
        </button>
      </nav>

      {activeTab === 'today' && (
        <>
          {focusHabit && (
            <FocusTimer
              key={focusHabit.id}
              habit={focusHabit}
              isCompletedToday={selectedCompletedIds.has(focusHabit.id)}
              soundEnabled={soundEnabled}
              onCompleteHabit={() => {
                if (!selectedCompletedIds.has(focusHabit.id)) {
                  void toggleCompletion(focusHabit, false)
                }
              }}
              onClose={() => setFocusHabitId(null)}
            />
          )}

          <section className="habits-panel" aria-labelledby="habits-title">
            <div className="week-strip" role="group" aria-label="Recent 7 days">
              {weekStripDays.map((dateStr) => {
                const dow = getDayOfWeek(dateStr)
                const dayNum = Number(dateStr.split('-')[2])
                const doneSet = islandStats.byDate.get(dateStr)
                const doneCount = doneSet?.size ?? 0
                const sched = activeHabits.filter((h) => isHabitScheduledOnDate(h, dateStr))
                const isPerfect =
                  sched.length > 0 && sched.every((h) => doneSet?.has(h.id))
                const isSelected = dateStr === selectedDate
                const isToday = dateStr === todayKey

                return (
                  <button
                    key={dateStr}
                    type="button"
                    className={`week-day-btn${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}${isPerfect ? ' is-perfect' : ''}`}
                    onClick={() => setSelectedDate(dateStr)}
                    aria-pressed={isSelected}
                    title={`${formatMonthDay(dateStr)}: ${doneCount}/${sched.length} done`}
                  >
                    <span className="week-day-letter">{WEEKDAY_SHORT[dow]}</span>
                    <span className="week-day-num">{dayNum}</span>
                    <span
                      className={`week-day-dot${isPerfect ? ' is-perfect' : doneCount > 0 ? ' is-partial' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                )
              })}
            </div>

            <div className="habits-heading">
              <div>
                <h2 id="habits-title" className="section-title">
                  {isViewingToday
                    ? "Today's habits"
                    : `${formatReadableDate(selectedDate, todayKey)}'s habits`}
                </h2>
                <p className="section-caption">
                  {scheduledForSelected.length === 0
                    ? 'Plant a habit below to start growing your island.'
                    : progression.isPerfectDay
                      ? 'Every scheduled habit complete — splendid work!'
                      : 'Small steps make a big difference.'}
                </p>
              </div>
              <div className="habits-heading-right">
                {!isViewingToday && (
                  <button
                    type="button"
                    className="back-today-btn"
                    onClick={() => setSelectedDate(todayKey)}
                  >
                    Back to today
                  </button>
                )}
                <span className={`completion-count${progression.isPerfectDay ? ' is-perfect' : ''}`}>
                  {scheduledDoneCount} / {scheduledForSelected.length} done
                </span>
              </div>
            </div>

            <div className="habit-list">
              {activeHabits.length === 0 && (
                <div className="empty-state">
                  <p style={{ margin: '0 0 12px' }}>
                    Your island is waiting for its first seed.
                  </p>
                  <button
                    type="button"
                    className="add-button"
                    style={{ padding: '10px 18px' }}
                    onClick={() => {
                      setEditingHabit(null)
                      setHabitModalOpen(true)
                    }}
                  >
                    + Choose starter habits
                  </button>
                </div>
              )}

              {activeHabits.length > 0 && scheduledForSelected.length === 0 && (
                <p className="empty-state">
                  No habits scheduled for {formatReadableDate(selectedDate, todayKey)} — enjoy a restful day!
                </p>
              )}

              {scheduledForSelected.map((habit) => renderHabitRow(habit, false))}
            </div>

            {offScheduleForSelected.length > 0 && (
              <div className="off-schedule-section">
                <button
                  type="button"
                  className="off-schedule-toggle"
                  onClick={() => setShowOffSchedule((v) => !v)}
                  aria-expanded={showOffSchedule}
                >
                  <span>
                    {showOffSchedule ? '▾' : '▸'} Not scheduled for{' '}
                    {isViewingToday ? 'today' : formatMonthDay(selectedDate)} (
                    {offScheduleForSelected.length})
                  </span>
                </button>
                {showOffSchedule && (
                  <div className="habit-list" style={{ marginTop: 10 }}>
                    {offScheduleForSelected.map((habit) => renderHabitRow(habit, true))}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleQuickAdd} className="add-habit-form">
              <input
                type="text"
                value={quickHabitName}
                onChange={(e) => setQuickHabitName(e.target.value)}
                placeholder="Quick add a daily habit (e.g. Read 10 pages)…"
                className="habit-input"
                aria-label="New habit name"
              />
              <button type="submit" className="add-button" disabled={!quickHabitName.trim()}>
                Add
              </button>
              <button
                type="button"
                className="customize-button"
                onClick={() => {
                  setEditingHabit(null)
                  setHabitModalOpen(true)
                }}
                title="Customize icon, color & schedule"
              >
                + Customize
              </button>
            </form>
          </section>
        </>
      )}

      {activeTab === 'insights' && (
        <InsightsView
          habits={habits}
          completions={completions}
          todayKey={todayKey}
          onSelectDate={(dateStr) => {
            setSelectedDate(dateStr)
            setActiveTab('today')
          }}
        />
      )}

      {activeTab === 'milestones' && (
        <MilestonesView
          currentStage={progression.stage}
          points={progression.points}
          milestones={milestones}
        />
      )}

      {habitModalOpen && (
        <HabitModal
          key={editingHabit?.id ?? 'new'}
          open={habitModalOpen}
          editingHabit={editingHabit}
          onClose={() => setHabitModalOpen(false)}
          onSave={saveHabit}
          onArchive={handleArchiveHabit}
        />
      )}

      <ArchiveModal
        open={archiveOpen}
        archivedHabits={archivedHabits}
        onClose={() => setArchiveOpen(false)}
        onRestore={handleRestoreHabit}
        onDeletePermanent={handleDeleteHabitPermanent}
      />

      {toasts.length > 0 && (
        <div className="toast-stack" role="status" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast-pill tone-${toast.tone ?? 'info'}`}>
              {toast.text}
            </div>
          ))}
        </div>
      )}
    </main>
  )
}
