import type { JournalEntry, MoodLevel } from '../types'
import { MOOD_OPTIONS } from '../lib/habits'
import { formatReadableDate } from '../lib/dates'

type JournalCardProps = {
  dateStr: string
  todayKey: string
  entry: JournalEntry | undefined
  onChangeMood: (mood: MoodLevel | null) => void
  onChangeNote: (note: string) => void
  isShielded: boolean
  canUseShield: boolean
  availableShields: number
  onToggleShield: () => void
}

export function JournalCard({
  dateStr,
  todayKey,
  entry,
  onChangeMood,
  onChangeNote,
  isShielded,
  canUseShield,
  availableShields,
  onToggleShield,
}: JournalCardProps) {
  const dayLabel = formatReadableDate(dateStr, todayKey)

  return (
    <section className="panel-card journal-card" aria-labelledby="journal-heading">
      <div className="panel-header-row">
        <div>
          <h2 id="journal-heading" className="section-title">
            Daily reflection · {dayLabel}
          </h2>
          <p className="section-caption">
            Log your energy and a quick note to remember what worked.
          </p>
        </div>

        {(isShielded || canUseShield) && (
          <button
            type="button"
            className={`shield-action-btn${isShielded ? ' is-shielded' : ''}`}
            onClick={onToggleShield}
            title={
              isShielded
                ? 'Remove streak shield from this day'
                : `Use 1 of ${availableShields} streak shield(s) to protect your streak on this rest day`
            }
          >
            <span>🛡️</span>
            <span>
              {isShielded
                ? 'Rest day shielded'
                : `Shield day (${availableShields} left)`}
            </span>
          </button>
        )}
      </div>

      <div className="mood-row" role="group" aria-label="How did you feel?">
        {MOOD_OPTIONS.map((m) => {
          const active = entry?.mood === m.value
          return (
            <button
              key={m.value}
              type="button"
              className={`mood-pill${active ? ' is-active' : ''}`}
              style={
                active
                  ? { borderColor: m.color, backgroundColor: `${m.color}18`, color: m.color }
                  : undefined
              }
              onClick={() => onChangeMood(active ? null : m.value)}
              aria-pressed={active}
            >
              <span>{m.emoji}</span>
              <span>{m.label}</span>
            </button>
          )
        })}
      </div>

      <textarea
        className="journal-textarea"
        rows={2}
        placeholder="What helped you show up today, or what deserves gentle care tomorrow?"
        aria-label={`Reflection note for ${dayLabel}`}
        value={entry?.note ?? ''}
        onChange={(e) => onChangeNote(e.target.value)}
        maxLength={500}
      />
    </section>
  )
}
