import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import type {
  AmbientSound,
  CompanionId,
  Completion,
  Habit,
  HabitDraft,
  HabitRoutine,
  IslandBiome,
  IslandWeather,
  MoodLevel,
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
  computeAvailableShields,
  computeIslandProgression,
  computeMilestones,
  DEFAULT_HABIT_COLOR,
  getHabitColor,
  getHabitStreaks,
  getIslandStreakStats,
  getSoftColor,
  HABIT_ROUTINES,
  ISLAND_COMPANIONS,
} from '../lib/habits'
import {
  loadSoundPreference,
  playCheckChime,
  playPerfectDayChord,
  playStepTick,
  saveSoundPreference,
  startAmbientSound,
  stopAmbientSound,
} from '../lib/sound'
import {
  DEMO_USER_ID,
  downloadExportFile,
  loadDemoData,
  resetDemoData,
  saveDemoData,
} from '../lib/demoStore'
import {
  getHabitExtras,
  loadUserLocalState,
  resetDemoLocalState,
  saveUserLocalState,
  stepKey,
  type UserLocalState,
} from '../lib/extrasStore'
import { Island } from './Island'
import { HabitModal } from './HabitModal'
import { HabitDetailModal } from './HabitDetailModal'
import { ArchiveModal } from './ArchiveModal'
import { FocusTimer } from './FocusTimer'
import { JournalCard } from './JournalCard'
import { StudioView } from './StudioView'
import { InsightsView } from './InsightsView'
import { MilestonesView } from './MilestonesView'

type DashboardProps = {
  userId: string
  displayName?: string
  demoMode?: boolean
  onExitDemo?: () => void
}

type ActiveTab = 'today' | 'studio' | 'insights' | 'milestones'
type HabitFilter = 'all' | 'morning' | 'afternoon' | 'evening' | 'pending' | 'done'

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
  const [localState, setLocalState] = useState<UserLocalState>(() => loadUserLocalState(userId))

  const tempSeqRef = useRef(0)
  const menuRef = useRef<HTMLDivElement>(null)

  const [quickHabitName, setQuickHabitName] = useState('')
  const [todayKey, setTodayKey] = useState(() => getTodayKey())
  const [selectedDate, setSelectedDate] = useState(() => getTodayKey())
  const [activeTab, setActiveTab] = useState<ActiveTab>('today')
  const [habitFilter, setHabitFilter] = useState<HabitFilter>('all')
  const [groupByRoutine, setGroupByRoutine] = useState(true)
  const [showOffSchedule, setShowOffSchedule] = useState(false)

  // Modals & tools
  const [habitModalOpen, setHabitModalOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [detailHabitId, setDetailHabitId] = useState<string | null>(null)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [focusHabitId, setFocusHabitId] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  // Preferences, audio & delight
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(() => loadTimeOfDay())
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundPreference())
  const [ambientSound, setAmbientSound] = useState<AmbientSound>('off')
  const [burstTrigger, setBurstTrigger] = useState(0)
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3400)
  }, [])

  // Stop ambient audio on unmount
  useEffect(() => {
    return () => stopAmbientSound()
  }, [])

  // Persist local extras state
  useEffect(() => {
    saveUserLocalState(userId, localState)
  }, [userId, localState])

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

  // Keyboard shortcuts (ignored when focused in inputs/textareas or modals)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault()
        setShortcutsOpen((v) => !v)
        return
      }
      if (habitModalOpen || archiveOpen || detailHabitId || shortcutsOpen) {
        if (e.key === 'Escape') setShortcutsOpen(false)
        return
      }

      if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        setEditingHabit(null)
        setHabitModalOpen(true)
      } else if (e.key === '1') {
        setActiveTab('today')
      } else if (e.key === '2') {
        setActiveTab('studio')
      } else if (e.key === '3') {
        setActiveTab('insights')
      } else if (e.key === '4') {
        setActiveTab('milestones')
      } else if (e.key === 'ArrowLeft') {
        setSelectedDate((cur) => addDays(cur, -1))
      } else if (e.key === 'ArrowRight') {
        setSelectedDate((cur) => (cur < todayKey ? addDays(cur, 1) : cur))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [habitModalOpen, archiveOpen, detailHabitId, shortcutsOpen, todayKey])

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

  const activeHabits = useMemo(() => {
    return habits
      .filter((h) => !h.archived_at)
      .slice()
      .sort((a, b) => {
        const ea = getHabitExtras(localState.habitExtras, a.id, 999)
        const eb = getHabitExtras(localState.habitExtras, b.id, 999)
        if (ea.sortOrder !== eb.sortOrder) return ea.sortOrder - eb.sortOrder
        return a.created_at.localeCompare(b.created_at)
      })
  }, [habits, localState.habitExtras])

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

  const filteredScheduled = useMemo(() => {
    return scheduledForSelected.filter((h) => {
      const extras = getHabitExtras(localState.habitExtras, h.id)
      const done = selectedCompletedIds.has(h.id)
      if (habitFilter === 'all') return true
      if (habitFilter === 'pending') return !done
      if (habitFilter === 'done') return done
      return extras.routine === habitFilter
    })
  }, [scheduledForSelected, habitFilter, localState.habitExtras, selectedCompletedIds])

  const islandStats = useMemo(
    () => getIslandStreakStats(habits, completions, todayKey, localState.shieldedDates),
    [habits, completions, todayKey, localState.shieldedDates]
  )

  const shields = useMemo(
    () => computeAvailableShields(completions.length, localState.shieldedDates.length),
    [completions.length, localState.shieldedDates.length]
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

  const activeCompanions = useMemo<CompanionId[]>(() => {
    return ISLAND_COMPANIONS.filter(
      (c) =>
        completions.length >= c.minCompletions &&
        localState.islandPrefs.enabledCompanions.includes(c.id)
    ).map((c) => c.id)
  }, [completions.length, localState.islandPrefs.enabledCompanions])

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
  const shieldSet = useMemo(() => new Set(localState.shieldedDates), [localState.shieldedDates])

  const focusHabit = useMemo(
    () => activeHabits.find((h) => h.id === focusHabitId) ?? null,
    [activeHabits, focusHabitId]
  )

  const detailHabit = useMemo(
    () => habits.find((h) => h.id === detailHabitId) ?? null,
    [habits, detailHabitId]
  )

  function handleTimeOfDayChange(mode: TimeOfDay) {
    setTimeOfDay(mode)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode)
    } catch {
      // ignore
    }
  }

  function handleAmbientChange(sound: AmbientSound) {
    setAmbientSound(sound)
    startAmbientSound(sound)
  }

  function toggleSound() {
    setSoundEnabled((prev) => {
      const next = !prev
      saveSoundPreference(next)
      if (next) playCheckChime(true)
      return next
    })
  }

  function updateHabitExtras(habitId: string, draft: HabitDraft) {
    setLocalState((prev) => {
      const existing = prev.habitExtras[habitId]
      const nextOrder = existing?.sortOrder ?? Object.keys(prev.habitExtras).length
      return {
        ...prev,
        habitExtras: {
          ...prev.habitExtras,
          [habitId]: {
            routine: draft.routine ?? existing?.routine ?? 'anytime',
            targetCount: draft.targetCount ?? existing?.targetCount ?? 1,
            sortOrder: nextOrder,
            note: draft.note,
          },
        },
      }
    })
  }

  function moveHabitOrder(habitId: string, direction: -1 | 1) {
    const ids = activeHabits.map((h) => h.id)
    const idx = ids.indexOf(habitId)
    const swapIdx = idx + direction
    if (idx < 0 || swapIdx < 0 || swapIdx >= ids.length) return

    const reordered = [...ids]
    const [moved] = reordered.splice(idx, 1)
    reordered.splice(swapIdx, 0, moved)

    setLocalState((prev) => {
      const nextExtras = { ...prev.habitExtras }
      reordered.forEach((id, i) => {
        const cur = getHabitExtras(nextExtras, id, i)
        nextExtras[id] = { ...cur, sortOrder: i }
      })
      return { ...prev, habitExtras: nextExtras }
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
        updateHabitExtras(habitId, draft)
        pushToast(`Updated "${draft.name}"`, 'success')
      } else {
        const newId = `demo-habit-${Date.now()}`
        const created: Habit = {
          id: newId,
          user_id: DEMO_USER_ID,
          name: draft.name,
          icon: draft.icon,
          color: draft.color,
          schedule: draft.schedule,
          created_at: new Date().toISOString(),
          archived_at: null,
        }
        setHabits((prev) => [...prev, created])
        updateHabitExtras(newId, draft)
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
        updateHabitExtras(habitId, draft)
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
        const created = data as Habit
        setHabits((prev) => (prev.some((h) => h.id === created.id) ? prev : [...prev, created]))
        updateHabitExtras(created.id, draft)
        pushToast(`Planted "${draft.name}"`, 'success')
      }
    }
  }

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = quickHabitName.trim()
    if (!trimmed) return
    const routine: HabitRoutine =
      habitFilter === 'morning' || habitFilter === 'afternoon' || habitFilter === 'evening'
        ? habitFilter
        : 'anytime'
    try {
      await saveHabit({
        name: trimmed,
        icon: '🌱',
        color: DEFAULT_HABIT_COLOR,
        schedule: { type: 'daily' },
        routine,
        targetCount: 1,
      })
      setQuickHabitName('')
    } catch {
      // toast already shown
    }
  }

  async function handleArchiveHabit(habit: Habit) {
    const timestamp = new Date().toISOString()
    if (focusHabitId === habit.id) setFocusHabitId(null)
    if (detailHabitId === habit.id) setDetailHabitId(null)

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

  async function toggleCompletionForDate(habit: Habit, dateKey: string, isCompleted: boolean) {
    const extras = getHabitExtras(localState.habitExtras, habit.id)
    const sKey = stepKey(dateKey, habit.id)

    if (isCompleted) {
      const removed = completions.find(
        (c) => c.habit_id === habit.id && c.completed_on === dateKey
      )
      setCompletions((prev) =>
        prev.filter((c) => !(c.habit_id === habit.id && c.completed_on === dateKey))
      )
      setLocalState((prev) => {
        const nextSteps = { ...prev.dailySteps }
        delete nextSteps[sKey]
        return { ...prev, dailySteps: nextSteps }
      })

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
    setLocalState((prev) => ({
      ...prev,
      dailySteps: { ...prev.dailySteps, [sKey]: extras.targetCount },
      // Automatically release shield if user logs a completion on that day
      shieldedDates: prev.shieldedDates.filter((d) => d !== dateKey),
    }))
    setBurstTrigger((b) => b + 1)

    const isSelected = dateKey === selectedDate
    const wasScheduled = isHabitScheduledOnDate(habit, dateKey)
    const willBePerfect =
      isSelected &&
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

  function handleHabitStep(habit: Habit, delta: 1 | -1) {
    const extras = getHabitExtras(localState.habitExtras, habit.id)
    const isCompleted = selectedCompletedIds.has(habit.id)
    const sKey = stepKey(selectedDate, habit.id)

    if (extras.targetCount <= 1) {
      void toggleCompletionForDate(habit, selectedDate, isCompleted)
      return
    }

    const currentSteps = isCompleted
      ? extras.targetCount
      : Math.min(extras.targetCount, localState.dailySteps[sKey] ?? 0)
    const nextSteps = Math.max(0, Math.min(extras.targetCount, currentSteps + delta))

    if (nextSteps >= extras.targetCount && !isCompleted) {
      void toggleCompletionForDate(habit, selectedDate, false)
      return
    }

    if (nextSteps < extras.targetCount && isCompleted) {
      // Uncomplete in DB, then set step count to nextSteps
      void toggleCompletionForDate(habit, selectedDate, true).then(() => {
        setLocalState((prev) => ({
          ...prev,
          dailySteps: { ...prev.dailySteps, [sKey]: nextSteps },
        }))
      })
      return
    }

    setLocalState((prev) => ({
      ...prev,
      dailySteps: { ...prev.dailySteps, [sKey]: nextSteps },
    }))
    if (delta > 0) {
      playStepTick(soundEnabled)
    }
  }

  function handleChangeMood(mood: MoodLevel | null) {
    setLocalState((prev) => {
      const existing = prev.journals[selectedDate]
      return {
        ...prev,
        journals: {
          ...prev.journals,
          [selectedDate]: {
            date: selectedDate,
            mood,
            note: existing?.note ?? '',
            updatedAt: new Date().toISOString(),
          },
        },
      }
    })
  }

  function handleChangeNote(note: string) {
    setLocalState((prev) => {
      const existing = prev.journals[selectedDate]
      return {
        ...prev,
        journals: {
          ...prev.journals,
          [selectedDate]: {
            date: selectedDate,
            mood: existing?.mood ?? null,
            note,
            updatedAt: new Date().toISOString(),
          },
        },
      }
    })
  }

  function handleToggleShieldForSelected() {
    const isShielded = shieldSet.has(selectedDate)
    if (isShielded) {
      setLocalState((prev) => ({
        ...prev,
        shieldedDates: prev.shieldedDates.filter((d) => d !== selectedDate),
      }))
      pushToast('Removed streak shield from this day', 'info')
      return
    }
    if (shields.available <= 0) {
      pushToast('Complete more habits to earn a Streak Shield!', 'info')
      return
    }
    setLocalState((prev) => ({
      ...prev,
      shieldedDates: [...prev.shieldedDates, selectedDate],
    }))
    pushToast('🛡️ Streak Shield applied — your streak is protected!', 'success')
  }

  function handleChangeBiome(biome: IslandBiome) {
    setLocalState((prev) => ({
      ...prev,
      islandPrefs: { ...prev.islandPrefs, biome },
    }))
    pushToast('Island biome updated', 'success')
  }

  function handleChangeWeather(weather: IslandWeather) {
    setLocalState((prev) => ({
      ...prev,
      islandPrefs: { ...prev.islandPrefs, weather },
    }))
  }

  function handleToggleCompanion(id: CompanionId) {
    setLocalState((prev) => {
      const cur = prev.islandPrefs.enabledCompanions
      const next = cur.includes(id) ? cur.filter((c) => c !== id) : [...cur, id]
      return {
        ...prev,
        islandPrefs: { ...prev.islandPrefs, enabledCompanions: next },
      }
    })
  }

  function renderHabitRow(habit: Habit, isBonus = false) {
    const isCompleted = selectedCompletedIds.has(habit.id)
    const accent = getHabitColor(habit.color)
    const soft = getSoftColor(habit.color)
    const extras = getHabitExtras(localState.habitExtras, habit.id)
    const streaks = getHabitStreaks(habit, completions, todayKey, localState.shieldedDates)
    const scheduleLabel = formatScheduleLabel(habit.schedule)
    const sKey = stepKey(selectedDate, habit.id)
    const currentSteps = isCompleted
      ? extras.targetCount
      : Math.min(extras.targetCount, localState.dailySteps[sKey] ?? 0)
    const isMulti = extras.targetCount > 1
    const activeIdx = activeHabits.findIndex((h) => h.id === habit.id)

    return (
      <div
        key={habit.id}
        className={`habit-row${isCompleted ? ' is-completed' : ''}${isBonus ? ' is-bonus' : ''}`}
      >
        <button
          onClick={() => handleHabitStep(habit, 1)}
          className={`habit-check${isMulti && !isCompleted && currentSteps > 0 ? ' is-in-progress' : ''}`}
          type="button"
          style={
            isCompleted
              ? { borderColor: accent, backgroundColor: accent, color: '#fff' }
              : isMulti && currentSteps > 0
                ? { borderColor: accent, backgroundColor: `${accent}18`, color: accent }
                : { borderColor: `${accent}66` }
          }
          aria-label={
            isMulti
              ? isCompleted
                ? `Reset ${habit.name}`
                : `Log step ${currentSteps + 1} of ${extras.targetCount} for ${habit.name}`
              : `${isCompleted ? 'Mark incomplete' : 'Complete'} ${habit.name}`
          }
          aria-pressed={isCompleted}
        >
          {isCompleted ? '✓' : isMulti && currentSteps > 0 ? currentSteps : '✓'}
        </button>

        <span
          className="habit-emoji-badge"
          style={{ backgroundColor: soft }}
          aria-hidden="true"
        >
          {habit.icon || '🌱'}
        </span>

        <button
          type="button"
          className="habit-body habit-body-btn"
          onClick={() => setDetailHabitId(habit.id)}
          title="View 30-day history & habit details"
        >
          <span className="habit-name">{habit.name}</span>
          <div className="habit-meta">
            {isMulti && (
              <span className="habit-step-pill" style={{ color: accent }}>
                {currentSteps}/{extras.targetCount}
              </span>
            )}
            {scheduleLabel !== 'Every day' && (
              <span className="habit-schedule-tag">{scheduleLabel}</span>
            )}
            {streaks.current > 0 && (
              <span className="habit-streak-tag" title={`Best streak: ${streaks.best} days`}>
                🔥 {streaks.current}d
              </span>
            )}
            {extras.note && <span className="habit-cue-dot" title={extras.note}>💬</span>}
            {isBonus && <span className="habit-bonus-tag">Rest day</span>}
          </div>
        </button>

        <div className="habit-row-actions">
          {isMulti && currentSteps > 0 && (
            <button
              type="button"
              className="row-action-btn"
              onClick={() => handleHabitStep(habit, -1)}
              title="Decrease step count"
              aria-label={`Decrease count for ${habit.name}`}
            >
              −
            </button>
          )}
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
          {!isBonus && activeHabits.length > 1 && (
            <>
              <button
                type="button"
                className="row-action-btn row-order-btn"
                disabled={activeIdx <= 0}
                onClick={() => moveHabitOrder(habit.id, -1)}
                title="Move up"
                aria-label={`Move ${habit.name} up`}
              >
                ↑
              </button>
              <button
                type="button"
                className="row-action-btn row-order-btn"
                disabled={activeIdx >= activeHabits.length - 1}
                onClick={() => moveHabitOrder(habit.id, 1)}
                title="Move down"
                aria-label={`Move ${habit.name} down`}
              >
                ↓
              </button>
            </>
          )}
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

  function renderRoutineGroupedHabits() {
    if (!groupByRoutine || habitFilter !== 'all') {
      return <div className="habit-list">{filteredScheduled.map((h) => renderHabitRow(h, false))}</div>
    }

    const groups = HABIT_ROUTINES.map((r) => ({
      ...r,
      items: filteredScheduled.filter(
        (h) => getHabitExtras(localState.habitExtras, h.id).routine === r.value
      ),
    })).filter((g) => g.items.length > 0)

    if (groups.length <= 1) {
      return <div className="habit-list">{filteredScheduled.map((h) => renderHabitRow(h, false))}</div>
    }

    return (
      <div className="routine-groups">
        {groups.map((group) => {
          const doneInGroup = group.items.filter((h) => selectedCompletedIds.has(h.id)).length
          return (
            <div key={group.value} className="routine-group">
              <div className="routine-group-head">
                <span>
                  {group.icon} {group.label}
                </span>
                <span className="routine-group-count">
                  {doneInGroup}/{group.items.length}
                </span>
              </div>
              <div className="habit-list">
                {group.items.map((habit) => renderHabitRow(habit, false))}
              </div>
            </div>
          )
        })}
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
  const isSelectedShielded = shieldSet.has(selectedDate)
  const canUseShieldOnSelected =
    !isSelectedShielded && selectedDayCompletions.length === 0 && shields.available > 0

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
            className={`header-icon-btn${ambientSound !== 'off' ? ' is-playing' : ''}`}
            onClick={() => handleAmbientChange(ambientSound === 'off' ? 'ocean' : 'off')}
            title={
              ambientSound === 'off'
                ? 'Play Ocean Waves ambient audio'
                : `Ambient: ${ambientSound} (click to stop)`
            }
            aria-label="Toggle ambient ocean waves"
          >
            🌊
          </button>

          <button
            type="button"
            className="header-icon-btn"
            onClick={toggleSound}
            title={soundEnabled ? 'Mute chime effects' : 'Enable chime effects'}
            aria-label={soundEnabled ? 'Mute chime effects' : 'Enable chime effects'}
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
                    setShortcutsOpen(true)
                  }}
                >
                  <span>⌨️ Keyboard shortcuts</span>
                  <span className="dropdown-count">?</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="dropdown-item"
                  onClick={() => {
                    setMenuOpen(false)
                    downloadExportFile(habits, completions, 'json', {
                      journals: localState.journals,
                      shieldedDates: localState.shieldedDates,
                      islandPrefs: localState.islandPrefs,
                    })
                    pushToast('Exported island backup as JSON', 'success')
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
                      setLocalState(resetDemoLocalState())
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
          biome={localState.islandPrefs.biome}
          weather={localState.islandPrefs.weather}
          activeCompanions={activeCompanions}
          burstTrigger={burstTrigger}
          streak={islandStats.currentStreak}
          onPostcardSaved={() => pushToast('Island postcard saved as PNG 📸', 'success')}
        />
      </section>

      <nav className="view-tabs view-tabs-4" aria-label="Dashboard sections">
        <button
          type="button"
          className={`view-tab${activeTab === 'today' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('today')}
        >
          🌱 Daily
        </button>
        <button
          type="button"
          className={`view-tab${activeTab === 'studio' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('studio')}
        >
          🎨 Sanctuary
        </button>
        <button
          type="button"
          className={`view-tab${activeTab === 'insights' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('insights')}
        >
          📈 Insights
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
              ambientSound={ambientSound}
              onAmbientChange={handleAmbientChange}
              onCompleteHabit={() => {
                if (!selectedCompletedIds.has(focusHabit.id)) {
                  void toggleCompletionForDate(focusHabit, selectedDate, false)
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
                const isShielded = shieldSet.has(dateStr) && doneCount === 0
                const isSelected = dateStr === selectedDate
                const isToday = dateStr === todayKey

                return (
                  <button
                    key={dateStr}
                    type="button"
                    className={`week-day-btn${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}${isPerfect ? ' is-perfect' : ''}`}
                    onClick={() => setSelectedDate(dateStr)}
                    aria-pressed={isSelected}
                    title={`${formatMonthDay(dateStr)}: ${doneCount}/${sched.length} done${isShielded ? ' (Shielded)' : ''}`}
                  >
                    <span className="week-day-letter">{WEEKDAY_SHORT[dow]}</span>
                    <span className="week-day-num">{dayNum}</span>
                    <span
                      className={`week-day-dot${isPerfect ? ' is-perfect' : isShielded ? ' is-shielded' : doneCount > 0 ? ' is-partial' : ''}`}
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
                      : 'Tap a habit title for its 30-day calendar, or check it off.'}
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

            {scheduledForSelected.length > 0 && (
              <div className="filter-bar">
                <div className="filter-chips" role="group" aria-label="Filter habits">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'morning', label: '🌅 Morning' },
                      { id: 'afternoon', label: '☀️ Afternoon' },
                      { id: 'evening', label: '🌙 Evening' },
                      { id: 'pending', label: 'Pending' },
                      { id: 'done', label: 'Done' },
                    ] as { id: HabitFilter; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`filter-chip${habitFilter === f.id ? ' is-active' : ''}`}
                      onClick={() => setHabitFilter(f.id)}
                      aria-pressed={habitFilter === f.id}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                {habitFilter === 'all' && (
                  <button
                    type="button"
                    className="group-toggle-btn"
                    onClick={() => setGroupByRoutine((g) => !g)}
                  >
                    {groupByRoutine ? 'Flat list' : 'Group by routine'}
                  </button>
                )}
              </div>
            )}

            {activeHabits.length === 0 ? (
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
            ) : scheduledForSelected.length === 0 ? (
              <p className="empty-state">
                No habits scheduled for {formatReadableDate(selectedDate, todayKey)} — enjoy a restful day!
              </p>
            ) : filteredScheduled.length === 0 ? (
              <p className="empty-state">
                No habits match this filter right now.
              </p>
            ) : (
              renderRoutineGroupedHabits()
            )}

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
                placeholder="Quick add a daily habit (or press N to customize)…"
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
                title="Customize icon, routine, target count & schedule"
              >
                + Customize
              </button>
            </form>
          </section>

          <JournalCard
            dateStr={selectedDate}
            todayKey={todayKey}
            entry={localState.journals[selectedDate]}
            onChangeMood={handleChangeMood}
            onChangeNote={handleChangeNote}
            isShielded={isSelectedShielded}
            canUseShield={canUseShieldOnSelected}
            availableShields={shields.available}
            onToggleShield={handleToggleShieldForSelected}
          />
        </>
      )}

      {activeTab === 'studio' && (
        <StudioView
          prefs={localState.islandPrefs}
          totalCompletions={completions.length}
          ambientSound={ambientSound}
          availableShields={shields.available}
          nextShieldIn={shields.nextShieldIn}
          shieldedCount={localState.shieldedDates.length}
          onChangeBiome={handleChangeBiome}
          onChangeWeather={handleChangeWeather}
          onToggleCompanion={handleToggleCompanion}
          onChangeAmbient={handleAmbientChange}
        />
      )}

      {activeTab === 'insights' && (
        <InsightsView
          habits={habits}
          completions={completions}
          shieldedDates={localState.shieldedDates}
          journals={localState.journals}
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
          initialExtras={
            editingHabit ? getHabitExtras(localState.habitExtras, editingHabit.id) : undefined
          }
          onClose={() => setHabitModalOpen(false)}
          onSave={saveHabit}
          onArchive={handleArchiveHabit}
        />
      )}

      {detailHabit && (
        <HabitDetailModal
          habit={detailHabit}
          extras={getHabitExtras(localState.habitExtras, detailHabit.id)}
          completions={completions}
          shieldedDates={localState.shieldedDates}
          todayKey={todayKey}
          onClose={() => setDetailHabitId(null)}
          onEdit={() => {
            setEditingHabit(detailHabit)
            setHabitModalOpen(true)
          }}
          onStartFocus={() => setFocusHabitId(detailHabit.id)}
          onToggleDate={(dateStr, isDone) =>
            void toggleCompletionForDate(detailHabit, dateStr, isDone)
          }
        />
      )}

      <ArchiveModal
        open={archiveOpen}
        archivedHabits={archivedHabits}
        onClose={() => setArchiveOpen(false)}
        onRestore={handleRestoreHabit}
        onDeletePermanent={handleDeleteHabitPermanent}
      />

      {shortcutsOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shortcuts-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShortcutsOpen(false)
          }}
        >
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <div>
                <h2 id="shortcuts-title" className="modal-title">
                  Keyboard shortcuts
                </h2>
                <p className="modal-subtitle">Navigate your island effortlessly.</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShortcutsOpen(false)}
                aria-label="Close shortcuts"
              >
                ✕
              </button>
            </div>
            <ul className="shortcuts-list">
              <li>
                <span>Plant a new habit</span>
                <kbd>N</kbd>
              </li>
              <li>
                <span>Switch tabs (Daily / Sanctuary / Insights / Milestones)</span>
                <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd>
              </li>
              <li>
                <span>Previous / Next day</span>
                <kbd>←</kbd> <kbd>→</kbd>
              </li>
              <li>
                <span>Toggle this shortcut guide</span>
                <kbd>?</kbd>
              </li>
            </ul>
          </div>
        </div>
      )}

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
