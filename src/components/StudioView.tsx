import type {
  AmbientSound,
  CompanionId,
  IslandBiome,
  IslandPreferences,
  IslandWeather,
} from '../types'
import {
  AMBIENT_SOUNDS,
  ISLAND_BIOMES,
  ISLAND_COMPANIONS,
  ISLAND_WEATHER_MODES,
} from '../lib/habits'

type StudioViewProps = {
  prefs: IslandPreferences
  totalCompletions: number
  ambientSound: AmbientSound
  availableShields: number
  nextShieldIn: number
  shieldedCount: number
  onChangeBiome: (biome: IslandBiome) => void
  onChangeWeather: (weather: IslandWeather) => void
  onToggleCompanion: (id: CompanionId) => void
  onChangeAmbient: (sound: AmbientSound) => void
}

export function StudioView({
  prefs,
  totalCompletions,
  ambientSound,
  availableShields,
  nextShieldIn,
  shieldedCount,
  onChangeBiome,
  onChangeWeather,
  onToggleCompanion,
  onChangeAmbient,
}: StudioViewProps) {
  return (
    <div className="insights-stack">
      <section className="panel-card" aria-labelledby="biome-heading">
        <div className="panel-header-row">
          <div>
            <h2 id="biome-heading" className="section-title">
              Island biome & season
            </h2>
            <p className="section-caption">
              Change the landscape palette and seasonal drift on your live island above.
            </p>
          </div>
        </div>

        <div className="biome-grid">
          {ISLAND_BIOMES.map((b) => {
            const active = prefs.biome === b.id
            return (
              <button
                key={b.id}
                type="button"
                className={`biome-card${active ? ' is-active' : ''}`}
                onClick={() => onChangeBiome(b.id)}
                aria-pressed={active}
              >
                <div className="biome-top">
                  <span className="biome-emoji" aria-hidden="true">
                    {b.emoji}
                  </span>
                  <span className="biome-dot" style={{ backgroundColor: b.swatch }} />
                </div>
                <strong className="biome-name">{b.name}</strong>
                <span className="biome-desc">{b.description}</span>
              </button>
            )
          })}
        </div>
      </section>

      <div className="insights-two-col">
        <section className="panel-card" aria-labelledby="weather-heading">
          <h2 id="weather-heading" className="section-title">
            Weather & atmosphere
          </h2>
          <p className="section-caption">Layer gentle weather effects across the island sky.</p>
          <div className="studio-pill-group">
            {ISLAND_WEATHER_MODES.map((w) => (
              <button
                key={w.id}
                type="button"
                className={`studio-choice-pill${prefs.weather === w.id ? ' is-active' : ''}`}
                onClick={() => onChangeWeather(w.id)}
                aria-pressed={prefs.weather === w.id}
              >
                <span>{w.icon}</span>
                <span>{w.label}</span>
              </button>
            ))}
          </div>

          <h3 className="studio-subheading">Ambient soundscape</h3>
          <p className="section-caption">Synthesized island audio for calm focus sessions.</p>
          <div className="studio-pill-group">
            {AMBIENT_SOUNDS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`studio-choice-pill${ambientSound === s.id ? ' is-active' : ''}`}
                onClick={() => onChangeAmbient(s.id)}
                aria-pressed={ambientSound === s.id}
              >
                <span>{s.icon}</span>
                <span>{s.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel-card" aria-labelledby="shields-heading">
          <h2 id="shields-heading" className="section-title">
            Streak shields
          </h2>
          <p className="section-caption">
            Earn 1 shield every 7 habit check-ins (max 3 held). Use one on any missed day to protect your island streak.
          </p>

          <div className="shield-reserve-row">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className={`shield-slot${idx < availableShields ? ' is-filled' : ''}`}
              >
                <span>🛡️</span>
                <strong>{idx < availableShields ? 'Ready' : 'Empty'}</strong>
              </div>
            ))}
          </div>

          <p className="shield-meta-note">
            {availableShields >= 3
              ? 'Your shield reserve is full!'
              : `${nextShieldIn} more check-in${nextShieldIn === 1 ? '' : 's'} until your next Streak Shield.`}
            {shieldedCount > 0 ? ` (${shieldedCount} rest day${shieldedCount === 1 ? '' : 's'} protected so far)` : ''}
          </p>
        </section>
      </div>

      <section className="panel-card" aria-labelledby="companions-heading">
        <div className="panel-header-row">
          <div>
            <h2 id="companions-heading" className="section-title">
              Island wildlife companions
            </h2>
            <p className="section-caption">
              Consistent check-ins attract gentle creatures to live on your island. Toggle any unlocked companion below.
            </p>
          </div>
          <span className="completion-count">
            {ISLAND_COMPANIONS.filter((c) => totalCompletions >= c.minCompletions).length} /{' '}
            {ISLAND_COMPANIONS.length} befriended
          </span>
        </div>

        <div className="companions-grid">
          {ISLAND_COMPANIONS.map((comp) => {
            const unlocked = totalCompletions >= comp.minCompletions
            const enabled = unlocked && prefs.enabledCompanions.includes(comp.id)
            const progressPct = Math.min(100, Math.round((totalCompletions / comp.minCompletions) * 100))

            return (
              <div
                key={comp.id}
                className={`companion-card${unlocked ? ' is-unlocked' : ''}${enabled ? ' is-visible' : ''}`}
              >
                <div className="companion-top">
                  <span className="companion-emoji" aria-hidden="true">
                    {comp.emoji}
                  </span>
                  {unlocked ? (
                    <button
                      type="button"
                      className={`companion-toggle${enabled ? ' is-on' : ''}`}
                      onClick={() => onToggleCompanion(comp.id)}
                      aria-pressed={enabled}
                    >
                      {enabled ? 'Visiting' : 'Resting'}
                    </button>
                  ) : (
                    <span className="milestone-status">
                      {totalCompletions}/{comp.minCompletions}
                    </span>
                  )}
                </div>
                <strong className="companion-name">{comp.name}</strong>
                <p className="companion-desc">{comp.description}</p>
                {!unlocked && (
                  <div className="milestone-bar">
                    <div className="milestone-fill" style={{ width: `${progressPct}%` }} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
