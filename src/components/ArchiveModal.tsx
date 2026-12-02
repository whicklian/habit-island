import { useEffect } from 'react'
import type { Habit } from '../types'
import { formatScheduleLabel } from '../lib/dates'

type ArchiveModalProps = {
  open: boolean
  archivedHabits: Habit[]
  onClose: () => void
  onRestore: (habit: Habit) => Promise<void>
  onDeletePermanent: (habit: Habit) => Promise<void>
}

export function ArchiveModal({
  open,
  archivedHabits,
  onClose,
  onRestore,
  onDeletePermanent,
}: ArchiveModalProps) {
  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="archive-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-card modal-card-sm">
        <div className="modal-header">
          <div>
            <h2 id="archive-modal-title" className="modal-title">
              Archived habits
            </h2>
            <p className="modal-subtitle">
              Past completion history stays safe when a habit is archived.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close archived habits"
          >
            ✕
          </button>
        </div>

        {archivedHabits.length === 0 ? (
          <p className="empty-state">No archived habits right now.</p>
        ) : (
          <div className="archive-list">
            {archivedHabits.map((habit) => (
              <div key={habit.id} className="archive-row">
                <div className="archive-info">
                  <span className="archive-name">
                    {habit.icon || '🌱'} {habit.name}
                  </span>
                  <span className="archive-meta">
                    {formatScheduleLabel(habit.schedule)}
                  </span>
                </div>
                <div className="archive-actions">
                  <button
                    type="button"
                    className="ghost-btn-sm"
                    onClick={() => void onRestore(habit)}
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    className="danger-ghost-btn-sm"
                    onClick={() => void onDeletePermanent(habit)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
