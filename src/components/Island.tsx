import { useEffect, useMemo, useRef } from 'react'
import type { IslandStage, ResolvedTimeOfDay, TimeOfDay } from '../types'

type IslandProps = {
  stage: IslandStage
  nextStage: IslandStage | null
  progressToNext: number
  points: number
  isPerfectDay: boolean
  timeOfDay: TimeOfDay
  onTimeOfDayChange: (mode: TimeOfDay) => void
  burstTrigger: number
  streak: number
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

type Palette = {
  skyTop: string
  skyMid: string
  skyBottom: string
  sunColor: string
  sunGlow: string
  oceanTop: string
  oceanBottom: string
  waveHighlight: string
  cloudColor: string
  sand: string
  rock: string
  grassDark: string
  grassLight: string
  treeDark: string
  treeLight: string
  isDark: boolean
}

const PALETTES: Record<ResolvedTimeOfDay, Palette> = {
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
    sand: '#e8cfa6',
    rock: '#8d7a6c',
    grassDark: '#3f9c63',
    grassLight: '#68c47e',
    treeDark: '#266d4f',
    treeLight: '#3d9165',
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
    sand: '#ebd7ae',
    rock: '#8b7765',
    grassDark: '#3ea162',
    grassLight: '#65c97f',
    treeDark: '#236e4d',
    treeLight: '#379362',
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
    sand: '#d8b489',
    rock: '#786258',
    grassDark: '#347d54',
    grassLight: '#529c68',
    treeDark: '#1e5440',
    treeLight: '#2f7254',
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
    sand: '#9e9278',
    rock: '#524b47',
    grassDark: '#215c46',
    grassLight: '#2f7a5b',
    treeDark: '#143c32',
    treeLight: '#1f5443',
    isDark: true,
  },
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
  burstTrigger,
  streak,
}: IslandProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const particlesRef = useRef<Particle[]>([])
  const lastBurstRef = useRef<number>(burstTrigger)

  const resolvedMode = useMemo(() => resolveTimeOfDay(timeOfDay), [timeOfDay])

  function spawnCelebration(originX = 280, originY = 185, count = 24) {
    const colors = ['#f7b267', '#f4845f', '#72d59b', '#ffe08a', '#f7a8c4', '#ffffff']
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
    const palette = PALETTES[resolvedMode]
    const level = stage.level

    let rafId = 0

    function drawCloud(x: number, y: number, scale: number) {
      if (!ctx) return
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(scale, scale)
      ctx.fillStyle = palette.cloudColor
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

      // Trunk
      ctx.fillStyle = palette.isDark ? '#4d3a2f' : '#7b553d'
      ctx.beginPath()
      ctx.moveTo(-4, 0)
      ctx.lineTo(-2.5, -trunkH)
      ctx.lineTo(2.5, -trunkH)
      ctx.lineTo(4.5, 0)
      ctx.closePath()
      ctx.fill()

      // Canopy shadow
      ctx.fillStyle = darkColor
      ctx.beginPath()
      ctx.arc(0, -trunkH - canopyR * 0.45, canopyR, 0, Math.PI * 2)
      ctx.arc(-canopyR * 0.55, -trunkH - canopyR * 0.15, canopyR * 0.72, 0, Math.PI * 2)
      ctx.arc(canopyR * 0.55, -trunkH - canopyR * 0.15, canopyR * 0.72, 0, Math.PI * 2)
      ctx.fill()

      // Canopy highlight
      ctx.fillStyle = lightColor
      ctx.beginPath()
      ctx.arc(-canopyR * 0.18, -trunkH - canopyR * 0.62, canopyR * 0.74, 0, Math.PI * 2)
      ctx.fill()

      ctx.restore()
    }

    function drawLantern(x: number, y: number, glowPulse: number) {
      if (!ctx) return
      // Post
      ctx.fillStyle = '#5c4334'
      ctx.fillRect(x - 1.5, y - 16, 3, 16)
      // Lantern box
      ctx.fillStyle = palette.isDark || resolvedMode === 'sunset' ? '#ffe08a' : '#f7d58b'
      ctx.fillRect(x - 3.5, y - 22, 7, 7)
      // Roof cap
      ctx.fillStyle = '#3f322c'
      ctx.beginPath()
      ctx.moveTo(x - 6, y - 22)
      ctx.lineTo(x, y - 26)
      ctx.lineTo(x + 6, y - 22)
      ctx.closePath()
      ctx.fill()

      // Warm glow halo
      const haloAlpha = palette.isDark ? 0.42 + glowPulse * 0.12 : resolvedMode === 'sunset' ? 0.28 : 0.12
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

      // 1. Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.72)
      skyGrad.addColorStop(0, palette.skyTop)
      skyGrad.addColorStop(0.58, palette.skyMid)
      skyGrad.addColorStop(1, palette.skyBottom)
      ctx.fillStyle = skyGrad
      ctx.fillRect(0, 0, W, H)

      // 2. Perfect Day Rainbow or Night Aurora
      if (isPerfectDay) {
        if (palette.isDark) {
          // Soft aurora ribbon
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
          // Delicate pastel rainbow arc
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

      // 3. Stars (night) or Sun/Moon
      if (palette.isDark) {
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
      const sunR = palette.isDark ? 19 : 24

      const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 2.8)
      halo.addColorStop(0, palette.sunGlow)
      halo.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(sunX, sunY, sunR * 2.8, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = palette.sunColor
      ctx.beginPath()
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2)
      ctx.fill()

      if (palette.isDark) {
        // Crescent cut
        ctx.fillStyle = palette.skyTop
        ctx.beginPath()
        ctx.arc(sunX + 7, sunY - 4, sunR * 0.82, 0, Math.PI * 2)
        ctx.fill()
      }

      // 4. Drifting clouds
      const c1 = ((65 + t * 6.5) % (W + 120)) - 60
      const c2 = ((320 + t * 4.2) % (W + 140)) - 70
      const c3 = ((200 + t * 3.1) % (W + 120)) - 60
      drawCloud(c1, 68, 0.92)
      drawCloud(c2, 50, 0.72)
      drawCloud(c3, 98, 0.62)

      // 5. Distant horizon silhouette islands
      ctx.fillStyle = palette.isDark ? 'rgba(30, 62, 79, 0.55)' : 'rgba(116, 178, 174, 0.34)'
      ctx.beginPath()
      ctx.ellipse(90, 206, 68, 14, 0, Math.PI, 0)
      ctx.ellipse(478, 206, 56, 11, 0, Math.PI, 0)
      ctx.fill()

      // 6. Ocean
      const oceanY = 204
      const oceanGrad = ctx.createLinearGradient(0, oceanY, 0, H)
      oceanGrad.addColorStop(0, palette.oceanTop)
      oceanGrad.addColorStop(1, palette.oceanBottom)
      ctx.fillStyle = oceanGrad
      ctx.fillRect(0, oceanY, W, H - oceanY)

      // Sun/moon shimmer on water
      ctx.fillStyle = palette.waveHighlight
      for (let i = 0; i < 6; i++) {
        const y = oceanY + 12 + i * 14
        const w = 34 - i * 3 + Math.sin(t * 2 + i) * 5
        ctx.fillRect(sunX - w / 2, y, w, 2.2)
      }

      // Gentle ocean wave lines
      ctx.strokeStyle = palette.waveHighlight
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

      // 7. Shore foam ring around island
      const foamExpand = Math.sin(t * 1.7) * 2.5
      ctx.strokeStyle = palette.isDark ? 'rgba(182, 228, 240, 0.25)' : 'rgba(255, 255, 255, 0.65)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(280, 232, 168 + foamExpand, 36 + foamExpand * 0.35, 0, 0, Math.PI * 2)
      ctx.stroke()

      // 8. Base island cliff & sandy beach (Level 0+)
      ctx.fillStyle = palette.rock
      ctx.beginPath()
      ctx.ellipse(280, 236, 158, 34, 0, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = palette.sand
      ctx.beginPath()
      ctx.ellipse(280, 227, 154, 32, 0, 0, Math.PI * 2)
      ctx.fill()

      // Small beach stones
      ctx.fillStyle = palette.isDark ? '#665f5a' : '#a89684'
      ctx.beginPath()
      ctx.ellipse(158, 236, 9, 5, -0.2, 0, Math.PI * 2)
      ctx.ellipse(171, 240, 5, 3, 0.1, 0, Math.PI * 2)
      ctx.ellipse(398, 238, 8, 4.5, 0.2, 0, Math.PI * 2)
      ctx.fill()

      // 9. Level 1+: Lush emerald meadow & hills
      if (level >= 1) {
        ctx.fillStyle = palette.grassDark
        ctx.beginPath()
        ctx.ellipse(280, 221, 138, 29, 0, 0, Math.PI * 2)
        ctx.fill()

        // Gentle hillside contour
        ctx.fillStyle = palette.grassLight
        ctx.beginPath()
        ctx.ellipse(274, 215, 122, 24, -0.02, 0, Math.PI * 2)
        ctx.fill()

        // Elevated back ridge for cottage/waterfall depth
        ctx.fillStyle = palette.grassDark
        ctx.beginPath()
        ctx.ellipse(260, 200, 74, 22, 0, Math.PI, 0)
        ctx.fill()
        ctx.fillStyle = palette.grassLight
        ctx.beginPath()
        ctx.ellipse(260, 202, 66, 18, 0, Math.PI, 0)
        ctx.fill()

        // Swaying grass tufts
        ctx.strokeStyle = palette.isDark ? '#429a70' : '#2f8a52'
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

      // 10. Level 7+: Waterfall & Freshwater Lagoon (drawn behind trees/cottage foreground)
      if (level >= 7) {
        // Rocky spring cliff on back-left
        ctx.fillStyle = palette.rock
        ctx.beginPath()
        ctx.moveTo(205, 198)
        ctx.quadraticCurveTo(222, 160, 244, 168)
        ctx.lineTo(256, 198)
        ctx.closePath()
        ctx.fill()

        // Waterfall stream
        const wfGrad = ctx.createLinearGradient(226, 170, 232, 214)
        wfGrad.addColorStop(0, palette.isDark ? '#6dc2d6' : '#c8f5ff')
        wfGrad.addColorStop(1, palette.isDark ? '#3a8ea6' : '#74d6e8')
        ctx.fillStyle = wfGrad
        ctx.beginPath()
        ctx.moveTo(227, 170)
        ctx.lineTo(237, 170)
        ctx.lineTo(242, 214)
        ctx.lineTo(223, 214)
        ctx.closePath()
        ctx.fill()

        // Animated water streaks
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'
        ctx.lineWidth = 1.4
        for (let s = 0; s < 3; s++) {
          const offset = ((t * 36 + s * 14) % 38)
          ctx.beginPath()
          ctx.moveTo(229 + s * 3.5, 172 + offset)
          ctx.lineTo(229 + s * 3.5, Math.min(212, 179 + offset))
          ctx.stroke()
        }

        // Lagoon pond
        ctx.fillStyle = palette.isDark ? '#2c7e94' : '#6fd1df'
        ctx.beginPath()
        ctx.ellipse(234, 217, 24, 8, 0, 0, Math.PI * 2)
        ctx.fill()

        // Mist puffs
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
        const mistR = 4 + Math.sin(t * 3) * 1.2
        ctx.beginPath()
        ctx.arc(227, 213, mistR, 0, Math.PI * 2)
        ctx.arc(237, 214, mistR * 0.85, 0, Math.PI * 2)
        ctx.fill()
      }

      // 11. Level 8: Coastal Lighthouse on far-left promontory
      if (level >= 8) {
        const lx = 154
        const ly = 212
        // Rotating light beam
        const beamAngle = -0.25 + Math.sin(t * 0.9) * 0.35
        ctx.save()
        ctx.translate(lx, ly - 54)
        ctx.rotate(beamAngle)
        const beamGrad = ctx.createLinearGradient(0, 0, 120, 0)
        beamGrad.addColorStop(0, palette.isDark ? 'rgba(255, 236, 158, 0.5)' : 'rgba(255, 239, 173, 0.24)')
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

        // Tower body
        ctx.fillStyle = palette.isDark ? '#d8d5c9' : '#fbfaf5'
        ctx.beginPath()
        ctx.moveTo(lx - 9, ly)
        ctx.lineTo(lx - 6, ly - 48)
        ctx.lineTo(lx + 6, ly - 48)
        ctx.lineTo(lx + 9, ly)
        ctx.closePath()
        ctx.fill()

        // Red lighthouse stripes
        ctx.fillStyle = '#cf5c4c'
        ctx.fillRect(lx - 7.8, ly - 18, 15.6, 8)
        ctx.fillRect(lx - 6.8, ly - 36, 13.6, 8)

        // Lantern room & cap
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

      // 12. Level 4+: Wooden Harbor Pier & Bobbing Rowboat
      if (level >= 4) {
        const pierY = 236
        // Pier pilings
        ctx.fillStyle = palette.isDark ? '#4d392b' : '#73533d'
        for (const px of [414, 434, 454]) {
          ctx.fillRect(px, pierY, 4, 16)
        }
        // Pier planks
        ctx.fillStyle = palette.isDark ? '#6e523d' : '#9d7454'
        ctx.fillRect(402, pierY - 4, 60, 6)

        // Gently bobbing rowboat
        const bobY = Math.sin(t * 2.2) * 2.6
        const bobRot = Math.sin(t * 1.6) * 0.045
        ctx.save()
        ctx.translate(486, 250 + bobY)
        ctx.rotate(bobRot)
        // Hull
        ctx.fillStyle = palette.isDark ? '#9e5c45' : '#cf6e50'
        ctx.beginPath()
        ctx.moveTo(-18, 0)
        ctx.quadraticCurveTo(0, 12, 18, 0)
        ctx.lineTo(14, -4)
        ctx.lineTo(-14, -4)
        ctx.closePath()
        ctx.fill()
        // Little mast & cream sail
        ctx.fillStyle = '#634634'
        ctx.fillRect(-1, -24, 2, 20)
        ctx.fillStyle = palette.isDark ? '#dcd8c8' : '#fffdf7'
        ctx.beginPath()
        ctx.moveTo(1, -23)
        ctx.lineTo(13, -8)
        ctx.lineTo(1, -8)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }

      // 13. Level 5+: Cozy Island Cottage with chimney wisps
      if (level >= 5) {
        const cx = 312
        const cy = 207

        // Chimney
        ctx.fillStyle = palette.isDark ? '#694e45' : '#8f695b'
        ctx.fillRect(cx + 12, cy - 42, 7, 16)

        // Gentle chimney smoke puffs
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

        // Walls
        ctx.fillStyle = palette.isDark ? '#c5beaf' : '#faf5ea'
        ctx.fillRect(cx - 22, cy - 26, 44, 26)

        // Roof
        ctx.fillStyle = palette.isDark ? '#8c4e43' : '#c96b55'
        ctx.beginPath()
        ctx.moveTo(cx - 28, cy - 25)
        ctx.lineTo(cx, cy - 45)
        ctx.lineTo(cx + 28, cy - 25)
        ctx.closePath()
        ctx.fill()

        // Door
        ctx.fillStyle = '#734e38'
        ctx.beginPath()
        ctx.roundRect(cx - 5, cy - 15, 10, 15, [5, 5, 0, 0])
        ctx.fill()

        // Warm windows
        const winLit = palette.isDark || resolvedMode === 'sunset' || resolvedMode === 'dawn'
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

      // 14. Level 2+: Primary Swaying Tree
      const sway1 = Math.sin(t * 1.5) * 0.03
      const sway2 = Math.sin(t * 1.8 + 1.2) * 0.035

      if (level >= 2) {
        drawTree(268, 206, 32, 24, sway1, palette.treeDark, palette.treeLight)
      }

      // 15. Level 3+: Second grove tree, wildflowers & warm lanterns
      if (level >= 3) {
        drawTree(206, 214, 24, 18, sway2, palette.treeDark, palette.treeLight)

        // Stepping stones path
        ctx.fillStyle = palette.isDark ? '#8b887e' : '#d8d4c5'
        ctx.beginPath()
        ctx.ellipse(294, 220, 6, 3, 0, 0, Math.PI * 2)
        ctx.ellipse(310, 226, 7, 3.2, 0.1, 0, Math.PI * 2)
        ctx.ellipse(327, 230, 6, 2.8, 0.15, 0, Math.PI * 2)
        ctx.fill()

        // Wildflowers
        const flowers: [number, number, string][] = [
          [246, 226, '#f4978e'],
          [256, 231, '#ffd166'],
          [346, 224, '#f7a8c4'],
          [358, 228, '#ffd166'],
          [184, 224, '#f4978e'],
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

      // 16. Level 6+: Blooming Cherry Blossom Tree + Butterflies / Fireflies
      if (level >= 6) {
        drawTree(
          376,
          213,
          26,
          20,
          sway2 * 0.9,
          palette.isDark ? '#9e5b78' : '#e688a7',
          palette.isDark ? '#c27a98' : '#f9b8cd'
        )

        // Drifting petals or glowing fireflies
        for (let i = 0; i < 6; i++) {
          const px = 190 + ((i * 42 + t * (palette.isDark ? 8 : 16)) % 220)
          const py = 165 + Math.sin(t * 2.2 + i * 1.7) * 24 + (i % 3) * 12
          if (palette.isDark) {
            // Fireflies
            const glow = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.8 + i))
            ctx.fillStyle = `rgba(255, 238, 138, ${glow.toFixed(2)})`
            ctx.beginPath()
            ctx.arc(px, py, 2.2, 0, Math.PI * 2)
            ctx.fill()
          } else {
            // Butterflies / drifting petals
            const wing = Math.abs(Math.sin(t * 7 + i)) * 3.2
            ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#f7a8c4'
            ctx.beginPath()
            ctx.ellipse(px - 2, py, 2.8, Math.max(1.2, wing), -0.3, 0, Math.PI * 2)
            ctx.ellipse(px + 2, py, 2.8, Math.max(1.2, wing), 0.3, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      }

      // 17. Level 7+: Gliding seabirds
      if (level >= 7 && !palette.isDark) {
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

      // 18. Celebration particles (on habit completion or canvas click)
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
  }, [stage.level, resolvedMode, isPerfectDay])

  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 560
    const y = ((e.clientY - rect.top) / rect.height) * 310
    spawnCelebration(x, y, 14)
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
        <div className="stage-progress-bar" role="progressbar" aria-valuenow={Math.round(progressToNext * 100)} aria-valuemin={0} aria-valuemax={100}>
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
