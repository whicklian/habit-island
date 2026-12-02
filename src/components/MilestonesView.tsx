import type { IslandStage, Milestone } from '../types'
import { ISLAND_STAGES } from '../lib/habits'

type MilestonesViewProps = {
  currentStage: IslandStage
  points: number
  milestones: Milestone[]
}

const STAGE_EMOJIS = ['🏝️', '🌱', '🌳', '🏮', '⛵', '🏡', '🌸', '🌊', '🗼']

export function MilestonesView({
  currentStage,
  points,
  milestones,
}: MilestonesViewProps) {
  const unlockedCount = milestones.filter((m) => m.unlocked).length

  return (
    <div className="insights-stack">
      <section className="panel-card" aria-labelledby="badges-heading">
        <div className="panel-header-row">
          <div>
            <h2 id="badges-heading" className="section-title">
              Island milestones
            </h2>
            <p className="section-caption">
              Quiet celebrations earned simply by showing up.
            </p>
          </div>
          <span className="completion-count">
            {unlockedCount} / {milestones.length} unlocked
          </span>
        </div>

        <div className="milestones-grid">
          {milestones.map((m) => {
            const pct = Math.round((m.progress / Math.max(1, m.target)) * 100)
            return (
              <article
                key={m.id}
                className={`milestone-card${m.unlocked ? ' is-unlocked' : ''}`}
              >
                <div className="milestone-top">
                  <span className="milestone-icon" aria-hidden="true">
                    {m.icon}
                  </span>
                  <span className={`milestone-status${m.unlocked ? ' is-unlocked' : ''}`}>
                    {m.unlocked ? 'Unlocked' : `${m.progress}/${m.target}`}
                  </span>
                </div>
                <h3 className="milestone-title">{m.title}</h3>
                <p className="milestone-desc">{m.description}</p>
                <div className="milestone-bar">
                  <div className="milestone-fill" style={{ width: `${pct}%` }} />
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section className="panel-card" aria-labelledby="evolution-heading">
        <div className="panel-header-row">
          <div>
            <h2 id="evolution-heading" className="section-title">
              Island evolution guide
            </h2>
            <p className="section-caption">
              Daily completions + long-term streaks raise your island vitality ({points} pts today).
            </p>
          </div>
        </div>

        <ol className="evolution-list">
          {ISLAND_STAGES.map((stage) => {
            const reached = currentStage.level >= stage.level
            const isCurrent = currentStage.level === stage.level
            return (
              <li
                key={stage.level}
                className={`evolution-row${reached ? ' is-reached' : ''}${isCurrent ? ' is-current' : ''}`}
              >
                <span className="evolution-badge" aria-hidden="true">
                  {STAGE_EMOJIS[stage.level] ?? '🌿'}
                </span>
                <div className="evolution-copy">
                  <div className="evolution-title-line">
                    <strong>
                      Stage {stage.level} · {stage.title}
                    </strong>
                    <span className="evolution-pts">
                      {stage.minPoints === 0 ? 'Start' : `${stage.minPoints}+ pts`}
                    </span>
                  </div>
                  <p>{stage.subtitle}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
