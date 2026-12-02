import { useEffect, useMemo, useRef } from 'react'
import type {
  CompanionId,
  IslandBiome,
  IslandStage,
  IslandWeather,
  ResolvedTimeOfDay,
  TimeOfDay,
} from '../types'
import { ISLAND_BIOMES } from '../lib/habits'
import { getTodayKey } from '../lib/dates'

type IslandProps = {
  stage: IslandStage
  nextStage: IslandStage | null
  progressToNext: number
  points: number
  isPerfectDay: boolean
  timeOfDay: TimeOfDay
  onTimeOfDayChange: (mode: TimeOfDay) => void
  biome: IslandBiome
  weather: IslandWeather
  activeCompanions: CompanionId[]
  burstTrigger: number
  streak: number
  onPostcardSaved?: () => void
}

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  life: number
  maxLife: number
  kind: 'sparkle' | 'petal'
}

type SkyPalette = {
  skyTop: string
  skyMid: string
  skyBottom: string
  sunColor: string
  sunGlow: string
  oceanTop: string
  oceanBottom: string
  waveHighlight: string
  cloudColor: string
  isDark: boolean
}

type BiomePalette = {
  sand: string
  rock: string
  grassDark: string
  grassLight: string
  treeDark: string
  treeLight: string
  blossomDark: string
  blossomLight: string
  roof: string
  flowerColors: [string, string, string]
}

const SKY_PALETTES: Record<ResolvedTimeOfDay, SkyPalette> = {
  dawn: {
    skyTop: '#8db4d2',
    skyMid: '#f4c7b8',
    skyBottom: '#fce8cc',
    sunColor: '#ffe0a3',
    sunGlow: 'rgba(255, 198, 138, 0.35)',
    oceanTop: '#7cc2c6',
    oceanBottom: '#5a9ea8',
    waveHighlight: 'rgba(255, 238, 214, 0.45)',
    cloudColor: 'rgba(255, 240, 232, 0.84)',
    isDark: false,
  },
  day: {
    skyTop: '#a8dff0',
    skyMid: '#d5f1ee',
    skyBottom: '#eef9f4',
    sunColor: '#fff3b8',
    sunGlow: 'rgba(255, 241, 178, 0.4)',
    oceanTop: '#7fd1cf',
    oceanBottom: '#58b3b8',
    waveHighlight: 'rgba(255, 255, 255, 0.42)',
    cloudColor: 'rgba(255, 255, 255, 0.88)',
    isDark: false,
  },
  sunset: {
    skyTop: '#566494',
    skyMid: '#cf7d76',
    skyBottom: '#f7c188',
    sunColor: '#ffd485',
    sunGlow: 'rgba(255, 176, 102, 0.42)',
    oceanTop: '#6c8aa3',
    oceanBottom: '#435e7a',
    waveHighlight: 'rgba(255, 206, 148, 0.45)',
    cloudColor: 'rgba(255, 209, 184, 0.78)',
    isDark: false,
  },
  night: {
    skyTop: '#132238',
    skyMid: '#1e3954',
    skyBottom: '#2d5369',
    sunColor: '#f5f2d8',
    sunGlow: 'rgba(222, 238, 255, 0.22)',
    oceanTop: '#1c4459',
    oceanBottom: '#122c3d',
    waveHighlight: 'rgba(186, 224, 240, 0.22)',
    cloudColor: 'rgba(142, 179, 204, 0.22)',
    isDark: true,
  },
}

function getBiomePalette(biome: IslandBiome, isDark: boolean): BiomePalette {
  if (biome === 'sakura') {
    return isDark
      ? {
          sand: '#9b8d83',
          rock: '#574d54',
          grassDark: '#2c6652',
          grassLight: '#3f846a',
          treeDark: '#a05a78',
          treeLight: '#c47c9b',
          blossomDark: '#b36688',
          blossomLight: '#d892b0',
          roof: '#7d536d',
          flowerColors: ['#f7b2cb', '#ffe3ec', '#ffd166'],
        }
      : {
          sand: '#eddcc2',
          rock: '#8d7d82',
          grassDark: '#4da46e',
          grassLight: '#7ad091',
          treeDark: '#d87699',
          treeLight: '#f6a8c4',
          blossomDark: '#e483a7',
          blossomLight: '#fcc1d7',
          roof: '#9e5d7a',
          flowerColors: ['#f9b0ca', '#ffffff', '#ffd6a5'],
        }
  }
  if (biome === 'autumn') {
    return isDark
      ? {
          sand: '#948369',
          rock: '#52473e',
          grassDark: '#695c32',
          grassLight: '#8a7840',
          treeDark: '#8c3d2b',
          treeLight: '#ba6338',
          blossomDark: '#9e6224',
          blossomLight: '#c98836',
          roof: '#7a3c2e',
          flowerColors: ['#f2a65a', '#e06d53', '#ffd166'],
        }
      : {
          sand: '#e5caa0',
          rock: '#85705c',
          grassDark: '#938c3c',
          grassLight: '#bdae52',
          treeDark: '#bf5434',
          treeLight: '#e38142',
          blossomDark: '#d98a2b',
          blossomLight: '#f2ba49',
          roof: '#9e4735',
          flowerColors: ['#f29e4c', '#d95d39', '#ffe169'],
        }
  }
  if (biome === 'winter') {
    return isDark
      ? {
          sand: '#8c99a6',
          rock: '#4e5a66',
          grassDark: '#7c94a8',
          grassLight: '#a9c0d4',
          treeDark: '#1c4a4a',
          treeLight: '#2f6c68',
          blossomDark: '#6d90ab',
          blossomLight: '#a8cbe0',
          roof: '#a6bfd4',
          flowerColors: ['#d8f1ff', '#ffffff', '#9fd3f0'],
        }
      : {
          sand: '#d4e2ec',
          rock: '#7b8c99',
          grassDark: '#c5dbe8',
          grassLight: '#edf6fc',
          treeDark: '#276461',
          treeLight: '#428781',
          blossomDark: '#8ebcd6',
          blossomLight: '#d5eefc',
          roof: '#e7f2fa',
          flowerColors: ['#bce3fa', '#ffffff', '#8cc2e8'],
        }
  }
  // emerald default
  return isDark
    ? {
        sand: '#9e9278',
        rock: '#524b47',
        grassDark: '#215c46',
        grassLight: '#2f7a5b',
        treeDark: '#143c32',
        treeLight: '#1f5443',
        blossomDark: '#9e5b78',
        blossomLight: '#c27a98',
        roof: '#8c4e43',
        flowerColors: ['#f4978e', '#ffd166', '#f7a8c4'],
      }
    : {
        sand: '#ebd7ae',
        rock: '#8b7765',
        grassDark: '#3ea162',
        grassLight: '#65c97f',
        treeDark: '#236e4d',
        treeLight: '#379362',
        blossomDark: '#e688a7',
        blossomLight: '#f9b8cd',
        roof: '#c96b55',
        flowerColors: ['#f4978e', '#ffd166', '#f7a8c4'],
      }
}

const STARS = [
  { x: 46, y: 34, r: 1.3, p: 0.4 },
  { x: 112, y: 52, r: 1.1, p: 1.9 },
  { x: 168, y: 24, r: 1.6, p: 2.8 },
  { x: 232, y: 46, r: 1.0, p: 0.8 },
  { x: 306, y: 28, r: 1.4, p: 3.7 },
  { x: 365, y: 54, r: 1.2, p: 1.2 },
  { x: 422, y: 32, r: 1.5, p: 4.5 },
  { x: 492, y: 48, r: 1.1, p: 2.2 },
  { x: 528, y: 26, r: 1.3, p: 5.1 },
  { x: 84, y: 82, r: 1.0, p: 3.1 },
  { x: 266, y: 74, r: 1.2, p: 5.6 },
  { x: 396, y: 78, r: 1.0, p: 0.3 },
]

const TIME_MODES: { value: TimeOfDay; label: string; icon: string }[] = [
  { value: 'auto', label: 'Auto', icon: '◔' },
  { value: 'dawn', label: 'Dawn', icon: '🌅' },
  { value: 'day', label: 'Day', icon: '☀️' },
  { value: 'sunset', label: 'Sunset', icon: '🌇' },
  { value: 'night', label: 'Night', icon: '🌙' },
]

function resolveTimeOfDay(mode: TimeOfDay): ResolvedTimeOfDay {
  if (mode !== 'auto') return mode
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 9) return 'dawn'
  if (hour >= 9 && hour < 17) return 'day'
  if (hour >= 17 && hour < 20) return 'sunset'
  return 'night'
}

export function Island({
  stage,
  nextStage,
  progressToNext,
  points,
  isPerfectDay,
  timeOfDay,
  onTimeOfDayChange,
  biome,
  weather,
  activeCompanions,
  burstTrigger,
  streak,
  onPostcardSaved,
}: IslandProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const particlesRef = useRef<Particle[]>([])
  const lastBurstRef = useRef<number>(burstTrigger)

  const resolvedMode = useMemo(() => resolveTimeOfDay(timeOfDay), [timeOfDay])

  function spawnCelebration(originX = 280, originY = 185, count = 24) {
    const colors =
      biome === 'winter'
        ? ['#d8f1ff', '#ffffff', '#9fd3f0', '#ffe08a']
        : biome === 'autumn'
          ? ['#f29e4c', '#d95d39', '#ffe169', '#f7b267']
          : ['#f7b267', '#f4845f', '#72d59b', '#ffe08a', '#f7a8c4', '#ffffff']
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7
      const speed = 1.1 + Math.random() * 2.4
      particlesRef.current.push({
        x: originX + (Math.random() - 0.5) * 90,
        y: originY + (Math.random() - 0.5) * 35,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.4,
        size: 2.5 + Math.random() * 3.5,
        color: colors[i % colors.length],
        life: 0,
        maxLife: 55 + Math.random() * 45,
        kind: i % 2 === 0 ? 'petal' : 'sparkle',
      })
    }
  }

  useEffect(() => {
    if (burstTrigger > lastBurstRef.current) {
      lastBurstRef.current = burstTrigger
      spawnCelebration(280, 175, isPerfectDay ? 38 : 20)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [burstTrigger, isPerfectDay])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = 560
    const H = 310
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = W * dpr
    canvas.height = H * dpr

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const sky = SKY_PALETTES[resolvedMode]
    const bp = getBiomePalette(biome, sky.isDark)
    const level = stage.level
    const companionSet = new Set(activeCompanions)

    let rafId = 0

    function drawCloud(x: number, y: number, scale: number) {
      if (!ctx) return
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(scale, scale)
      ctx.fillStyle = weather === 'rain' ? 'rgba(130, 150, 166, 0.72)' : sky.cloudColor
      ctx.beginPath()
      ctx.arc(0, 0, 16, 0, Math.PI * 2)
      ctx.arc(16, -5, 20, 0, Math.PI * 2)
      ctx.arc(36, -2, 16, 0, Math.PI * 2)
      ctx.arc(20, 6, 15, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    function drawTree(
      x: number,
      baseY: number,
      trunkH: number,
      canopyR: number,
      sway: number,
      darkColor: string,
      lightColor: string
    ) {
      if (!ctx) return
      ctx.save()
      ctx.translate(x, baseY)
      ctx.rotate(sway)

      ctx.fillStyle = sky.isDark ? '#4d3a2f' : '#7b553d'
      ctx.beginPath()
      ctx.moveTo(-4, 0)
      ctx.lineTo(-2.5, -trunkH)
      ctx.lineTo(2.5, -trunkH)
      ctx.lineTo(4.5, 0)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = darkColor
      ctx.beginPath()
      ctx.arc(0, -trunkH - canopyR * 0.45, canopyR, 0, Math.PI * 2)
      ctx.arc(-canopyR * 0.55, -trunkH - canopyR * 0.15, canopyR * 0.72, 0, Math.PI * 2)
      ctx.arc(canopyR * 0.55, -trunkH - canopyR * 0.15, canopyR * 0.72, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = lightColor
      ctx.beginPath()
      ctx.arc(-canopyR * 0.18, -trunkH - canopyR * 0.62, canopyR * 0.74, 0, Math.PI * 2)
      ctx.fill()

      // Winter snow cap on trees
      if (biome === 'winter') {
        ctx.fillStyle = 'rgba(240, 249, 255, 0.85)'
        ctx.beginPath()
        ctx.arc(0, -trunkH - canopyR * 0.72, canopyR * 0.65, Math.PI * 1.1, Math.PI * 1.9)
        ctx.fill()
      }

      ctx.restore()
    }

    function drawLantern(x: number, y: number, glowPulse: number) {
      if (!ctx) return
      ctx.fillStyle = '#5c4334'
      ctx.fillRect(x - 1.5, y - 16, 3, 16)
      ctx.fillStyle = sky.isDark || resolvedMode === 'sunset' ? '#ffe08a' : '#f7d58b'
      ctx.fillRect(x - 3.5, y - 22, 7, 7)
      ctx.fillStyle = '#3f322c'
      ctx.beginPath()
      ctx.moveTo(x - 6, y - 22)
      ctx.lineTo(x, y - 26)
      ctx.lineTo(x + 6, y - 22)
      ctx.closePath()
      ctx.fill()

      const haloAlpha = sky.isDark ? 0.42 + glowPulse * 0.12 : resolvedMode === 'sunset' ? 0.28 : 0.12
      const grad = ctx.createRadialGradient(x, y - 19, 2, x, y - 19, 22)
      grad.addColorStop(0, `rgba(255, 223, 132, ${haloAlpha})`)
      grad.addColorStop(1, 'rgba(255, 223, 132, 0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(x, y - 19, 22, 0, Math.PI * 2)
      ctx.fill()
    }

    function render(nowMs: number) {
      if (!ctx) return
      const t = reducedMotion ? 0 : nowMs / 1000

      ctx.save()
      ctx.scale(dpr, dpr)

      // 1. Sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.72)
      skyGrad.addColorStop(0, sky.skyTop)
      skyGrad.addColorStop(0.58, sky.skyMid)
      skyGrad.addColorStop(1, sky.skyBottom)
      ctx.fillStyle = skyGrad
      ctx.fillRect(0, 0, W, H)

      // 2. Perfect Day Rainbow or Night Aurora
      if (isPerfectDay) {
        if (sky.isDark) {
          ctx.save()
          ctx.globalAlpha = 0.28
          const auroraGrad = ctx.createLinearGradient(90, 20, 470, 120)
          auroraGrad.addColorStop(0, '#4ee2b8')
          auroraGrad.addColorStop(0.5, '#64c6f5')
          auroraGrad.addColorStop(1, '#a985f7')
          ctx.strokeStyle = auroraGrad
          ctx.lineWidth = 22
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(75, 92 + Math.sin(t * 0.7) * 6)
          ctx.bezierCurveTo(190, 24, 340, 110 + Math.cos(t * 0.6) * 8, 485, 48)
          ctx.stroke()
          ctx.restore()
        } else {
          const rainbowColors = [
            'rgba(244, 132, 114, 0.25)',
            'rgba(249, 198, 114, 0.25)',
            'rgba(143, 214, 148, 0.24)',
            'rgba(125, 198, 232, 0.24)',
            'rgba(167, 148, 224, 0.22)',
          ]
          rainbowColors.forEach((col, idx) => {
            ctx.strokeStyle = col
            ctx.lineWidth = 5
            ctx.beginPath()
            ctx.arc(280, 222, 185 - idx * 5, Math.PI * 1.08, Math.PI * 1.92)
            ctx.stroke()
          })
        }
      }

      // 3. Stars & Sun/Moon
      if (sky.isDark) {
        for (const star of STARS) {
          const twinkle = 0.45 + 0.55 * Math.sin(t * 1.9 + star.p)
          ctx.fillStyle = `rgba(255, 252, 232, ${twinkle.toFixed(2)})`
          ctx.beginPath()
          ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      const sunX = resolvedMode === 'dawn' ? 115 : resolvedMode === 'sunset' ? 445 : 450
      const sunY = resolvedMode === 'dawn' ? 128 : resolvedMode === 'sunset' ? 136 : 64
      const sunR = sky.isDark ? 19 : 24

      const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 2.8)
      halo.addColorStop(0, sky.sunGlow)
      halo.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(sunX, sunY, sunR * 2.8, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = sky.sunColor
      ctx.beginPath()
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2)
      ctx.fill()

      if (sky.isDark) {
        ctx.fillStyle = sky.skyTop
        ctx.beginPath()
        ctx.arc(sunX + 7, sunY - 4, sunR * 0.82, 0, Math.PI * 2)
        ctx.fill()
      }

      // 4. Clouds
      const c1 = ((65 + t * 6.5) % (W + 120)) - 60
      const c2 = ((320 + t * 4.2) % (W + 140)) - 70
      const c3 = ((200 + t * 3.1) % (W + 120)) - 60
      drawCloud(c1, 68, 0.92)
      drawCloud(c2, 50, 0.72)
      drawCloud(c3, 98, 0.62)

      // 5. Distant horizon islands
      ctx.fillStyle = sky.isDark ? 'rgba(30, 62, 79, 0.55)' : 'rgba(116, 178, 174, 0.34)'
      ctx.beginPath()
      ctx.ellipse(90, 206, 68, 14, 0, Math.PI, 0)
      ctx.ellipse(478, 206, 56, 11, 0, Math.PI, 0)
      ctx.fill()

      // 6. Ocean
      const oceanY = 204
      const oceanGrad = ctx.createLinearGradient(0, oceanY, 0, H)
      oceanGrad.addColorStop(0, sky.oceanTop)
      oceanGrad.addColorStop(1, sky.oceanBottom)
      ctx.fillStyle = oceanGrad
      ctx.fillRect(0, oceanY, W, H - oceanY)

      // Water shimmer
      ctx.fillStyle = sky.waveHighlight
      for (let i = 0; i < 6; i++) {
        const y = oceanY + 12 + i * 14
        const w = 34 - i * 3 + Math.sin(t * 2 + i) * 5
        ctx.fillRect(sunX - w / 2, y, w, 2.2)
      }

      // Ocean waves
      ctx.strokeStyle = sky.waveHighlight
      ctx.lineWidth = 1.6
      ctx.lineCap = 'round'
      for (let row = 0; row < 4; row++) {
        const wy = oceanY + 20 + row * 22
        const shift = Math.sin(t * 1.1 + row * 1.4) * 14
        ctx.beginPath()
        ctx.moveTo(28 + shift + row * 24, wy)
        ctx.quadraticCurveTo(56 + shift + row * 24, wy - 3, 84 + shift + row * 24, wy)
        ctx.moveTo(435 - shift - row * 14, wy + 6)
        ctx.quadraticCurveTo(465 - shift - row * 14, wy + 3, 495 - shift - row * 14, wy + 6)
        ctx.stroke()
      }

      // Companion: Lagoon Whale (gliding in ocean on left foreground!)
      if (companionSet.has('whale')) {
        const wx = 78 + Math.sin(t * 0.55) * 26
        const wy = 278 + Math.sin(t * 1.6) * 2.5
        ctx.save()
        ctx.translate(wx, wy)
        // Whale back
        ctx.fillStyle = sky.isDark ? '#4d7a99' : '#3a6c8c'
        ctx.beginPath()
        ctx.ellipse(0, 0, 22, 9, 0, Math.PI, 0)
        ctx.fill()
        // Tail fluke
        ctx.beginPath()
        ctx.moveTo(-20, 0)
        ctx.lineTo(-29, -8)
        ctx.lineTo(-23, 0)
        ctx.lineTo(-30, -2)
        ctx.closePath()
        ctx.fill()
        // Gentle water spout
        const spoutPhase = (t * 0.9) % 2.4
        if (spoutPhase < 1.1) {
          const spH = spoutPhase * 15
          ctx.strokeStyle = 'rgba(235, 250, 255, 0.72)'
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.moveTo(6, -8)
          ctx.quadraticCurveTo(4, -8 - spH, -2, -6 - spH)
          ctx.moveTo(6, -8)
          ctx.quadraticCurveTo(9, -8 - spH, 14, -6 - spH)
          ctx.stroke()
        }
        ctx.restore()
      }

      // 7. Shore foam ring
      const foamExpand = Math.sin(t * 1.7) * 2.5
      ctx.strokeStyle = sky.isDark ? 'rgba(182, 228, 240, 0.25)' : 'rgba(255, 255, 255, 0.65)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(280, 232, 168 + foamExpand, 36 + foamExpand * 0.35, 0, 0, Math.PI * 2)
      ctx.stroke()

      // 8. Base island cliff & sand
      ctx.fillStyle = bp.rock
      ctx.beginPath()
      ctx.ellipse(280, 236, 158, 34, 0, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = bp.sand
      ctx.beginPath()
      ctx.ellipse(280, 227, 154, 32, 0, 0, Math.PI * 2)
      ctx.fill()

      // Stones
      ctx.fillStyle = sky.isDark ? '#665f5a' : '#a89684'
      ctx.beginPath()
      ctx.ellipse(158, 236, 9, 5, -0.2, 0, Math.PI * 2)
      ctx.ellipse(171, 240, 5, 3, 0.1, 0, Math.PI * 2)
      ctx.ellipse(398, 238, 8, 4.5, 0.2, 0, Math.PI * 2)
      ctx.fill()

      // 9. Level 1+: Meadow & hills
      if (level >= 1) {
        ctx.fillStyle = bp.grassDark
        ctx.beginPath()
        ctx.ellipse(280, 221, 138, 29, 0, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = bp.grassLight
        ctx.beginPath()
        ctx.ellipse(274, 215, 122, 24, -0.02, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = bp.grassDark
        ctx.beginPath()
        ctx.ellipse(260, 200, 74, 22, 0, Math.PI, 0)
        ctx.fill()
        ctx.fillStyle = bp.grassLight
        ctx.beginPath()
        ctx.ellipse(260, 202, 66, 18, 0, Math.PI, 0)
        ctx.fill()

        // Grass tufts
        ctx.strokeStyle = bp.grassDark
        ctx.lineWidth = 1.6
        const tufts = [
          [194, 220],
          [236, 228],
          [320, 224],
          [358, 218],
        ]
        for (const [gx, gy] of tufts) {
          const bend = Math.sin(t * 2.1 + gx * 0.1) * 2
          ctx.beginPath()
          ctx.moveTo(gx, gy)
          ctx.quadraticCurveTo(gx - 2 + bend, gy - 6, gx - 4 + bend, gy - 9)
          ctx.moveTo(gx, gy)
          ctx.quadraticCurveTo(gx + 2 + bend, gy - 6, gx + 4 + bend, gy - 8)
          ctx.stroke()
        }
      }

      // 10. Level 7+: Waterfall & Lagoon
      if (level >= 7) {
        ctx.fillStyle = bp.rock
        ctx.beginPath()
        ctx.moveTo(205, 198)
        ctx.quadraticCurveTo(222, 160, 244, 168)
        ctx.lineTo(256, 198)
        ctx.closePath()
        ctx.fill()

        const wfGrad = ctx.createLinearGradient(226, 170, 232, 214)
        wfGrad.addColorStop(0, sky.isDark ? '#6dc2d6' : '#c8f5ff')
        wfGrad.addColorStop(1, sky.isDark ? '#3a8ea6' : '#74d6e8')
        ctx.fillStyle = wfGrad
        ctx.beginPath()
        ctx.moveTo(227, 170)
        ctx.lineTo(237, 170)
        ctx.lineTo(242, 214)
        ctx.lineTo(223, 214)
        ctx.closePath()
        ctx.fill()

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'
        ctx.lineWidth = 1.4
        for (let s = 0; s < 3; s++) {
          const offset = (t * 36 + s * 14) % 38
          ctx.beginPath()
          ctx.moveTo(229 + s * 3.5, 172 + offset)
          ctx.lineTo(229 + s * 3.5, Math.min(212, 179 + offset))
          ctx.stroke()
        }

        ctx.fillStyle = sky.isDark ? '#2c7e94' : '#6fd1df'
        ctx.beginPath()
        ctx.ellipse(234, 217, 24, 8, 0, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
        const mistR = 4 + Math.sin(t * 3) * 1.2
        ctx.beginPath()
        ctx.arc(227, 213, mistR, 0, Math.PI * 2)
        ctx.arc(237, 214, mistR * 0.85, 0, Math.PI * 2)
        ctx.fill()
      }

      // 11. Level 8: Lighthouse
      if (level >= 8) {
        const lx = 154
        const ly = 212
        const beamAngle = -0.25 + Math.sin(t * 0.9) * 0.35
        ctx.save()
        ctx.translate(lx, ly - 54)
        ctx.rotate(beamAngle)
        const beamGrad = ctx.createLinearGradient(0, 0, 120, 0)
        beamGrad.addColorStop(0, sky.isDark ? 'rgba(255, 236, 158, 0.5)' : 'rgba(255, 239, 173, 0.24)')
        beamGrad.addColorStop(1, 'rgba(255, 236, 158, 0)')
        ctx.fillStyle = beamGrad
        ctx.beginPath()
        ctx.moveTo(0, -3)
        ctx.lineTo(125, -26)
        ctx.lineTo(125, 26)
        ctx.lineTo(0, 3)
        ctx.closePath()
        ctx.fill()
        ctx.restore()

        ctx.fillStyle = sky.isDark ? '#d8d5c9' : '#fbfaf5'
        ctx.beginPath()
        ctx.moveTo(lx - 9, ly)
        ctx.lineTo(lx - 6, ly - 48)
        ctx.lineTo(lx + 6, ly - 48)
        ctx.lineTo(lx + 9, ly)
        ctx.closePath()
        ctx.fill()

        ctx.fillStyle = '#cf5c4c'
        ctx.fillRect(lx - 7.8, ly - 18, 15.6, 8)
        ctx.fillRect(lx - 6.8, ly - 36, 13.6, 8)

        ctx.fillStyle = '#ffe58a'
        ctx.fillRect(lx - 5, ly - 56, 10, 8)
        ctx.fillStyle = '#c44b3d'
        ctx.beginPath()
        ctx.moveTo(lx - 7, ly - 56)
        ctx.lineTo(lx, ly - 64)
        ctx.lineTo(lx + 7, ly - 56)
        ctx.closePath()
        ctx.fill()
      }

      // 12. Level 4+: Pier & Rowboat
      if (level >= 4) {
        const pierY = 236
        ctx.fillStyle = sky.isDark ? '#4d392b' : '#73533d'
        for (const px of [414, 434, 454]) {
          ctx.fillRect(px, pierY, 4, 16)
        }
        ctx.fillStyle = sky.isDark ? '#6e523d' : '#9d7454'
        ctx.fillRect(402, pierY - 4, 60, 6)

        const bobY = Math.sin(t * 2.2) * 2.6
        const bobRot = Math.sin(t * 1.6) * 0.045
        ctx.save()
        ctx.translate(486, 250 + bobY)
        ctx.rotate(bobRot)
        ctx.fillStyle = sky.isDark ? '#9e5c45' : '#cf6e50'
        ctx.beginPath()
        ctx.moveTo(-18, 0)
        ctx.quadraticCurveTo(0, 12, 18, 0)
        ctx.lineTo(14, -4)
        ctx.lineTo(-14, -4)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = '#634634'
        ctx.fillRect(-1, -24, 2, 20)
        ctx.fillStyle = sky.isDark ? '#dcd8c8' : '#fffdf7'
        ctx.beginPath()
        ctx.moveTo(1, -23)
        ctx.lineTo(13, -8)
        ctx.lineTo(1, -8)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }

      // 13. Level 5+: Island Cottage
      if (level >= 5) {
        const cx = 312
        const cy = 207

        ctx.fillStyle = sky.isDark ? '#694e45' : '#8f695b'
        ctx.fillRect(cx + 12, cy - 42, 7, 16)

        for (let i = 0; i < 3; i++) {
          const cycle = (t * 0.45 + i * 0.33) % 1
          const sy = cy - 44 - cycle * 28
          const sx = cx + 16 + Math.sin(cycle * 5 + i) * 5 + cycle * 6
          const alpha = (1 - cycle) * 0.38
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`
          ctx.beginPath()
          ctx.arc(sx, sy, 3 + cycle * 5.5, 0, Math.PI * 2)
          ctx.fill()
        }

        ctx.fillStyle = sky.isDark ? '#c5beaf' : '#faf5ea'
        ctx.fillRect(cx - 22, cy - 26, 44, 26)

        ctx.fillStyle = bp.roof
        ctx.beginPath()
        ctx.moveTo(cx - 28, cy - 25)
        ctx.lineTo(cx, cy - 45)
        ctx.lineTo(cx + 28, cy - 25)
        ctx.closePath()
        ctx.fill()

        ctx.fillStyle = '#734e38'
        ctx.beginPath()
        ctx.roundRect(cx - 5, cy - 15, 10, 15, [5, 5, 0, 0])
        ctx.fill()

        const winLit = sky.isDark || resolvedMode === 'sunset' || resolvedMode === 'dawn' || biome === 'winter'
        ctx.fillStyle = winLit ? '#ffe184' : '#9ad0d8'
        ctx.fillRect(cx - 16, cy - 18, 8, 8)
        ctx.fillRect(cx + 8, cy - 18, 8, 8)

        if (winLit) {
          const wGlow = ctx.createRadialGradient(cx, cy - 14, 4, cx, cy - 14, 34)
          wGlow.addColorStop(0, 'rgba(255, 224, 130, 0.25)')
          wGlow.addColorStop(1, 'rgba(255, 224, 130, 0)')
          ctx.fillStyle = wGlow
          ctx.beginPath()
          ctx.arc(cx, cy - 14, 34, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // 14. Level 2+: Primary Tree
      const sway1 = Math.sin(t * 1.5) * 0.03
      const sway2 = Math.sin(t * 1.8 + 1.2) * 0.035

      if (level >= 2) {
        drawTree(268, 206, 32, 24, sway1, bp.treeDark, bp.treeLight)
      }

      // Companion: Lantern Owl (perched near primary tree trunk/canopy)
      if (companionSet.has('owl') && level >= 2) {
        const ox = 256
        const oy = 178
        ctx.fillStyle = '#7d5f4a'
        ctx.beginPath()
        ctx.ellipse(ox, oy, 5, 6.5, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#e8dcc8'
        ctx.beginPath()
        ctx.ellipse(ox, oy + 2, 3, 4, 0, 0, Math.PI * 2)
        ctx.fill()
        // Blinking eyes
        const blink = Math.sin(t * 1.4) > 0.94
        ctx.fillStyle = '#ffe58a'
        if (!blink) {
          ctx.beginPath()
          ctx.arc(ox - 1.8, oy - 2, 1.3, 0, Math.PI * 2)
          ctx.arc(ox + 1.8, oy - 2, 1.3, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // 15. Level 3+: Second tree, stepping stones, wildflowers & lanterns
      if (level >= 3) {
        drawTree(206, 214, 24, 18, sway2, bp.treeDark, bp.treeLight)

        ctx.fillStyle = sky.isDark ? '#8b887e' : '#d8d4c5'
        ctx.beginPath()
        ctx.ellipse(294, 220, 6, 3, 0, 0, Math.PI * 2)
        ctx.ellipse(310, 226, 7, 3.2, 0.1, 0, Math.PI * 2)
        ctx.ellipse(327, 230, 6, 2.8, 0.15, 0, Math.PI * 2)
        ctx.fill()

        const [f1, f2, f3] = bp.flowerColors
        const flowers: [number, number, string][] = [
          [246, 226, f1],
          [256, 231, f2],
          [346, 224, f3],
          [358, 228, f2],
          [184, 224, f1],
        ]
        for (const [fx, fy, col] of flowers) {
          ctx.fillStyle = col
          ctx.beginPath()
          ctx.arc(fx, fy, 3.2, 0, Math.PI * 2)
          ctx.fill()
        }

        const glowPulse = Math.sin(t * 3)
        drawLantern(285, 223, glowPulse)
        drawLantern(368, 222, -glowPulse)
      }

      // 16. Level 6+: Blossom tree & butterflies/fireflies
      if (level >= 6) {
        drawTree(376, 213, 26, 20, sway2 * 0.9, bp.blossomDark, bp.blossomLight)

        for (let i = 0; i < 6; i++) {
          const px = 190 + ((i * 42 + t * (sky.isDark ? 8 : 16)) % 220)
          const py = 165 + Math.sin(t * 2.2 + i * 1.7) * 24 + (i % 3) * 12
          if (sky.isDark) {
            const glow = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.8 + i))
            ctx.fillStyle = `rgba(255, 238, 138, ${glow.toFixed(2)})`
            ctx.beginPath()
            ctx.arc(px, py, 2.2, 0, Math.PI * 2)
            ctx.fill()
          } else {
            const wing = Math.abs(Math.sin(t * 7 + i)) * 3.2
            ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#f7a8c4'
            ctx.beginPath()
            ctx.ellipse(px - 2, py, 2.8, Math.max(1.2, wing), -0.3, 0, Math.PI * 2)
            ctx.ellipse(px + 2, py, 2.8, Math.max(1.2, wing), 0.3, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      }

      // Wildlife Companions on the island ground
      if (companionSet.has('turtle')) {
        const tx = 216 + Math.sin(t * 0.45) * 6
        const ty = 243
        // Shell
        ctx.fillStyle = '#3f7d52'
        ctx.beginPath()
        ctx.ellipse(tx, ty, 7.5, 5, 0, Math.PI, 0)
        ctx.fill()
        // Head
        ctx.fillStyle = '#6db57d'
        ctx.beginPath()
        ctx.arc(tx + 8.5, ty - 2 + Math.sin(t * 2) * 0.6, 2.8, 0, Math.PI * 2)
        ctx.fill()
        // Little legs
        ctx.fillRect(tx - 5, ty - 1, 2.5, 2.5)
        ctx.fillRect(tx + 2.5, ty - 1, 2.5, 2.5)
      }

      if (companionSet.has('fox') && level >= 1) {
        const fx = 242 + Math.sin(t * 0.6) * 4
        const fy = 221
        // Fluffy tail
        ctx.fillStyle = '#e0723a'
        ctx.beginPath()
        ctx.ellipse(fx - 7, fy - 1, 6, 3, -0.3 + Math.sin(t * 3) * 0.1, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#fff5ea'
        ctx.beginPath()
        ctx.arc(fx - 11.5, fy - 2.5, 2.2, 0, Math.PI * 2)
        ctx.fill()
        // Body & head
        ctx.fillStyle = '#e0723a'
        ctx.beginPath()
        ctx.ellipse(fx, fy - 3, 5.5, 4.5, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(fx + 3.5, fy - 8, 3.8, 0, Math.PI * 2)
        ctx.fill()
        // Ears
        ctx.beginPath()
        ctx.moveTo(fx + 1, fy - 11)
        ctx.lineTo(fx + 2, fy - 15)
        ctx.lineTo(fx + 4, fy - 11)
        ctx.moveTo(fx + 4, fy - 11)
        ctx.lineTo(fx + 6, fy - 15)
        ctx.lineTo(fx + 7, fy - 10)
        ctx.fill()
      }

      if (companionSet.has('deer') && level >= 3) {
        const dx = 354
        const dy = 216
        ctx.fillStyle = sky.isDark ? '#8c6e56' : '#a87e5c'
        // Legs
        ctx.fillRect(dx - 5, dy - 7, 1.8, 8)
        ctx.fillRect(dx + 3, dy - 7, 1.8, 8)
        // Body
        ctx.beginPath()
        ctx.ellipse(dx, dy - 8, 7.5, 4, 0, 0, Math.PI * 2)
        ctx.fill()
        // Neck & head
        ctx.fillRect(dx + 4, dy - 16, 2.6, 8)
        ctx.beginPath()
        ctx.ellipse(dx + 6.5, dy - 16.5, 3.8, 2.5, -0.1, 0, Math.PI * 2)
        ctx.fill()
        // Antlers
        ctx.strokeStyle = '#634935'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(dx + 5, dy - 18)
        ctx.lineTo(dx + 3, dy - 24)
        ctx.moveTo(dx + 6, dy - 18)
        ctx.lineTo(dx + 8, dy - 24)
        ctx.stroke()
      }

      // 17. Level 7+: Gliding seabirds
      if (level >= 7 && !sky.isDark) {
        ctx.strokeStyle = 'rgba(65, 92, 98, 0.55)'
        ctx.lineWidth = 1.6
        for (let b = 0; b < 3; b++) {
          const bx = ((120 + b * 55 + t * 18) % (W + 80)) - 40
          const by = 64 + b * 14 + Math.sin(t * 2.5 + b) * 4
          const flap = Math.sin(t * 6 + b * 1.4) * 3.5
          ctx.beginPath()
          ctx.moveTo(bx - 7, by + flap)
          ctx.quadraticCurveTo(bx - 3, by - 4, bx, by)
          ctx.quadraticCurveTo(bx + 3, by - 4, bx + 7, by + flap)
          ctx.stroke()
        }
      }

      // 18. Biome ambient drift (sakura petals, autumn leaves, winter snow)
      if (biome === 'winter') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
        for (let i = 0; i < 24; i++) {
          const sx = (i * 29 + t * 14 + Math.sin(t + i) * 12) % W
          const sy = (i * 19 + t * (22 + (i % 4) * 6)) % H
          ctx.beginPath()
          ctx.arc(sx, sy, 1.5 + (i % 3) * 0.6, 0, Math.PI * 2)
          ctx.fill()
        }
      } else if (biome === 'sakura' || biome === 'autumn') {
        const driftColor = biome === 'sakura' ? 'rgba(249, 178, 204, 0.8)' : 'rgba(227, 129, 66, 0.82)'
        ctx.fillStyle = driftColor
        for (let i = 0; i < 12; i++) {
          const lx = (i * 53 + t * 20) % W
          const ly = (i * 31 + t * 18 + Math.sin(t * 2 + i) * 10) % (H - 40)
          ctx.beginPath()
          ctx.ellipse(lx, ly, 3.2, 1.6, t + i, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // 19. Weather overlays
      if (weather === 'rain') {
        ctx.strokeStyle = sky.isDark ? 'rgba(182, 224, 248, 0.35)' : 'rgba(116, 168, 198, 0.45)'
        ctx.lineWidth = 1.2
        for (let r = 0; r < 34; r++) {
          const rx = (r * 23 + t * 75) % (W + 40) - 20
          const ry = (r * 37 + t * 260) % H
          ctx.beginPath()
          ctx.moveTo(rx, ry)
          ctx.lineTo(rx - 4, ry + 13)
          ctx.stroke()
        }
        // Water rain ripples
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)'
        ctx.lineWidth = 1
        for (let rp = 0; rp < 5; rp++) {
          const phase = (t * 1.4 + rp * 0.4) % 1
          const rpx = 70 + rp * 105
          const rpy = 258 + (rp % 2) * 24
          ctx.globalAlpha = 1 - phase
          ctx.beginPath()
          ctx.ellipse(rpx, rpy, 3 + phase * 14, 1.5 + phase * 4, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.globalAlpha = 1
      } else if (weather === 'mist') {
        for (let m = 0; m < 16; m++) {
          const mx = 110 + ((m * 39 + t * 10) % 340)
          const my = 155 + Math.sin(t * 1.5 + m * 1.3) * 35
          const alpha = 0.25 + 0.45 * Math.abs(Math.sin(t * 2 + m))
          ctx.fillStyle = `rgba(255, 245, 176, ${alpha.toFixed(2)})`
          ctx.beginPath()
          ctx.arc(mx, my, 2.3, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // 20. Celebration burst particles
      if (particlesRef.current.length > 0) {
        const nextParticles: Particle[] = []
        for (const p of particlesRef.current) {
          p.life += 1
          p.x += p.vx
          p.y += p.vy
          p.vy += 0.032
          const alpha = Math.max(0, 1 - p.life / p.maxLife)
          if (alpha > 0) {
            ctx.save()
            ctx.globalAlpha = alpha
            ctx.fillStyle = p.color
            ctx.beginPath()
            if (p.kind === 'petal') {
              ctx.ellipse(p.x, p.y, p.size, p.size * 0.55, p.life * 0.12, 0, Math.PI * 2)
            } else {
              ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2)
            }
            ctx.fill()
            ctx.restore()
            nextParticles.push(p)
          }
        }
        particlesRef.current = nextParticles
      }

      ctx.restore()

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render)
      }
    }

    rafId = requestAnimationFrame(render)
    return () => cancelAnimationFrame(rafId)
  }, [stage.level, resolvedMode, isPerfectDay, biome, weather, activeCompanions])

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 560
    const y = ((e.clientY - rect.top) / rect.height) * 310
    spawnCelebration(x, y, 14)
  }

  function handleSavePostcard() {
    const source = canvasRef.current
    if (!source) return

    const out = document.createElement('canvas')
    out.width = 1200
    out.height = 800
    const ctx = out.getContext('2d')
    if (!ctx) return

    // Cream botanical card frame
    ctx.fillStyle = '#fbfdf8'
    ctx.fillRect(0, 0, out.width, out.height)
    ctx.strokeStyle = '#dce7db'
    ctx.lineWidth = 4
    ctx.strokeRect(20, 20, out.width - 40, out.height - 40)

    // Draw live island artwork
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(48, 48, 1104, 611, 24)
    ctx.clip()
    ctx.drawImage(source, 48, 48, 1104, 611)
    ctx.restore()

    // Footer typography
    const biomeInfo = ISLAND_BIOMES.find((b) => b.id === biome)
    ctx.fillStyle = '#23332b'
    ctx.font = '800 32px Manrope, sans-serif'
    ctx.fillText(`Habit Island · ${stage.title}`, 54, 718)

    ctx.fillStyle = '#6e7b73'
    ctx.font = '600 20px "DM Sans", sans-serif'
    ctx.fillText(
      `Stage ${stage.level} · ${biomeInfo?.name ?? 'Emerald Cove'} · ${streak}-day streak · ${getTodayKey()}`,
      54,
      754
    )

    const link = document.createElement('a')
    link.download = `habit-island-postcard-${getTodayKey()}.png`
    link.href = out.toDataURL('image/png')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    onPostcardSaved?.()
  }

  return (
    <div className="island-visual">
      <div className="island-toolbar">
        <div className="time-switcher" role="group" aria-label="Island atmosphere">
          {TIME_MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => onTimeOfDayChange(m.value)}
              className={`time-pill${timeOfDay === m.value ? ' is-active' : ''}`}
              aria-pressed={timeOfDay === m.value}
              title={`Sky: ${m.label}`}
            >
              <span aria-hidden="true">{m.icon}</span>
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="postcard-btn"
          onClick={handleSavePostcard}
          title="Download PNG postcard of your island"
        >
          📸 Postcard
        </button>
      </div>

      <div className="island-stage-frame">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="island-canvas"
          aria-label={`Interactive island illustration at stage ${stage.level}: ${stage.title}`}
          role="img"
        />
        {isPerfectDay && (
          <span className="perfect-day-badge" aria-live="polite">
            ✦ Perfect Day
          </span>
        )}
      </div>

      <div className="island-meta-row">
        <span className="growth-pill">
          Stage {stage.level} · {stage.title}
        </span>
        {streak > 0 && (
          <span className="streak-pill" title="Current island streak">
            🔥 {streak}-day streak
          </span>
        )}
        <span className="points-pill" title="Daily completions + vitality bonus">
          {points} vitality pts
        </span>
      </div>

      <div className="stage-progress-wrap">
        <div
          className="stage-progress-bar"
          role="progressbar"
          aria-valuenow={Math.round(progressToNext * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="stage-progress-fill"
            style={{ width: `${Math.round(progressToNext * 100)}%` }}
          />
        </div>
        <p className="stage-next-hint">
          {nextStage
            ? `Next unlock: ${nextStage.title} (${nextStage.minPoints - points} more pt${nextStage.minPoints - points === 1 ? '' : 's'})`
            : 'Sanctuary fully flourished — keep showing up to keep it glowing!'}
        </p>
      </div>
    </div>
  )
}
