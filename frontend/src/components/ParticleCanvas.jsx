import React, { useEffect, useRef } from 'react'

/**
 * HTML5 Canvas 2D Physics Engine handling:
 * 1. 3D mouse-parallax golden dust motes in the vintage atelier
 * 2. 240 amber cluster sparks assembling the "Let's Start" button
 * 3. Dual jagged lightning bolts & whole-screen pixel shatter under gravity
 * 4. Black-hole singularity portal with 6 swirling accretion arcs & spiral suction
 */
export default function ParticleCanvas({ stage, buttonRect }) {
  const canvasRef = useRef(null)
  const stageRef = useRef(stage)
  const rectRef = useRef(buttonRect)
  const mouseRef = useRef({ nx: 0, ny: 0 })

  useEffect(() => {
    stageRef.current = stage
  }, [stage])

  useEffect(() => {
    rectRef.current = buttonRect
  }, [buttonRect])

  useEffect(() => {
    const onMove = (e) => {
      mouseRef.current = {
        nx: (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1,
        ny: (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1,
      }
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    let W = window.innerWidth
    let H = window.innerHeight

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = window.innerWidth
      H = window.innerHeight
      canvas.width = W * dpr
      canvas.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    handleResize()
    window.addEventListener('resize', handleResize)

    // 3D depth dust motes in vintage room
    const dust = Array.from({ length: 65 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      z: 0.3 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -0.15 - Math.random() * 0.25,
      size: 1 + Math.random() * 2.2,
      alpha: 0.15 + Math.random() * 0.35,
    }))

    // 240 amber cluster sparks for button assembly
    const clusterSparks = Array.from({ length: 240 }, (_, i) => {
      const angle = Math.random() * Math.PI * 2
      const dist = 200 + Math.random() * 520
      return {
        x: W / 2 + Math.cos(angle) * dist,
        y: H * 0.65 + Math.sin(angle) * dist,
        relX: (i % 24) / 23,
        relY: Math.floor(i / 24) / 9,
        size: 1.6 + Math.random() * 2.8,
        alpha: 0.55 + Math.random() * 0.45,
        speed: 0.055 + Math.random() * 0.055,
        color: Math.random() > 0.25 ? '#F4CD52' : '#E9C349',
      }
    })

    let wallPixels = []
    let bolts = []
    let stormStart = 0
    let lightningFired = false
    let shatterFired = false
    let portalProgress = 0
    let portalAngle = 0

    const makeLightning = (x1, y1, x2, y2) => {
      const pts = [{ x: x1, y: y1 }]
      for (let i = 1; i < 12; i++) {
        const t = i / 12
        const jitter = (1 - Math.abs(t - 0.5) * 1.4) * 65
        pts.push({
          x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter,
          y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 20,
        })
      }
      pts.push({ x: x2, y: y2 })
      return pts
    }

    let animId
    const loop = (now) => {
      ctx.clearRect(0, 0, W, H)
      const curStage = stageRef.current
      const { nx, ny } = mouseRef.current
      const rect = rectRef.current || {
        left: W / 2 - 90,
        top: H * 0.65 - 26,
        width: 180,
        height: 52,
      }
      const bx = rect.left + rect.width / 2
      const by = rect.top + rect.height / 2

      // 1. Vintage dust motes + amber cluster sparks
      if (curStage === 'reveal' || curStage === 'ready') {
        stormStart = 0
        lightningFired = false
        shatterFired = false
        portalProgress = 0
        wallPixels = []
        bolts = []

        for (let i = 0; i < dust.length; i++) {
          const d = dust[i]
          d.x += d.vx
          d.y += d.vy
          if (d.y < -10) d.y = H + 10
          if (d.x < -10) d.x = W + 10
          if (d.x > W + 10) d.x = -10
          const px = d.x - nx * 28 * d.z
          const py = d.y - ny * 20 * d.z
          ctx.beginPath()
          ctx.arc(px, py, d.size * d.z, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(233, 195, 73, ${d.alpha})`
          ctx.fill()
        }

        for (let i = 0; i < clusterSparks.length; i++) {
          const p = clusterSparks[i]
          const tx = rect.left + p.relX * rect.width
          const ty = rect.top + p.relY * rect.height
          p.x += (tx - p.x) * p.speed
          p.y += (ty - p.y) * p.speed
          if (curStage === 'ready' && Math.hypot(tx - p.x, ty - p.y) < 3) {
            p.alpha *= 0.92
          }
          if (p.alpha > 0.03) {
            ctx.beginPath()
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
            ctx.fillStyle = p.color
            ctx.globalAlpha = p.alpha
            ctx.shadowBlur = 12
            ctx.shadowColor = '#E9C349'
            ctx.fill()
          }
        }
        ctx.globalAlpha = 1
        ctx.shadowBlur = 0
      }

      // 2. Storm, Lightning, Shatter & Black-Hole Portal Suction
      if (curStage === 'storm' || curStage === 'shatter' || curStage === 'portal') {
        if (!stormStart) stormStart = now
        const stormElapsed = now - stormStart

        // Fire dual jagged lightning bolts around 300ms into storm
        if (curStage === 'storm' && stormElapsed > 280 && !lightningFired) {
          lightningFired = true
          bolts = [
            { pts: makeLightning(bx + (Math.random() - 0.5) * 180, 0, bx, by), alpha: 1 },
            { pts: makeLightning(bx - 130, 20, bx, by), alpha: 0.78 },
          ]
        }

        // Initialize button + whole-screen shatter pixels on shatter stage
        if ((curStage === 'shatter' || curStage === 'portal') && !shatterFired) {
          shatterFired = true
          const palette = ['#281D17', '#332721', '#1B110B', '#E9C349', '#F3DED4', '#00E5FF']
          const nextWall = []
          for (let i = 0; i < 160; i++) {
            const angle = Math.random() * Math.PI * 2
            const spd = 4 + Math.random() * 11
            nextWall.push({
              x: bx + (Math.random() - 0.5) * rect.width * 0.7,
              y: by + (Math.random() - 0.5) * rect.height * 0.7,
              vx: Math.cos(angle) * spd,
              vy: Math.sin(angle) * spd - 2.5,
              size: 2.5 + Math.random() * 3.5,
              color: Math.random() > 0.35 ? '#F4CD52' : '#00E5FF',
              alpha: 1,
            })
          }
          const cols = 26
          const rows = 14
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              if (Math.random() > 0.5) continue
              nextWall.push({
                x: (c / cols) * W + Math.random() * 24,
                y: (r / rows) * H + Math.random() * 24,
                vx: (Math.random() - 0.5) * 5,
                vy: Math.random() * 3,
                size: 4 + Math.random() * 5.5,
                color: palette[Math.floor(Math.random() * palette.length)],
                alpha: 0.9,
              })
            }
          }
          wallPixels = nextWall
        }

        const cx = W / 2
        const cy = H / 2

        // Draw Black-Hole Singularity Portal
        if (curStage === 'portal') {
          portalProgress = Math.min(1, portalProgress + 0.014)
          const easeIn = portalProgress * portalProgress
          const maxR = Math.hypot(W, H) * 0.65
          const baseR = Math.min(W, H) * 0.24
          const pr =
            portalProgress < 0.68
              ? (portalProgress / 0.68) * baseR
              : baseR + ((portalProgress - 0.68) / 0.32) * maxR
          portalAngle += 0.095 + portalProgress * 0.08

          if (portalProgress > 0.55) {
            const bgAlpha = Math.min(1, (portalProgress - 0.55) / 0.45)
            ctx.fillStyle = `rgba(7, 11, 20, ${bgAlpha})`
            ctx.fillRect(0, 0, W, H)
          }

          const grad = ctx.createRadialGradient(cx, cy, Math.max(2, pr * 0.12), cx, cy, Math.max(8, pr * 1.45))
          grad.addColorStop(0, 'rgba(3, 5, 10, 0.98)')
          grad.addColorStop(0.28, 'rgba(0, 229, 255, 0.72)')
          grad.addColorStop(0.58, 'rgba(132, 85, 239, 0.45)')
          grad.addColorStop(1, 'rgba(7, 11, 20, 0)')
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(cx, cy, pr * 1.45, 0, Math.PI * 2)
          ctx.fill()

          ctx.fillStyle = '#03050A'
          ctx.beginPath()
          ctx.arc(cx, cy, Math.max(4, pr * 0.26 * (1 - easeIn * 0.35)), 0, Math.PI * 2)
          ctx.fill()

          for (let r = 0; r < 6; r++) {
            ctx.beginPath()
            const ringR = pr * (0.28 + r * 0.16)
            const startA = portalAngle * (r % 2 === 0 ? 1.1 : -1.4) + r * 0.9
            ctx.arc(cx, cy, ringR, startA, startA + Math.PI * 1.25)
            ctx.strokeStyle = r % 2 === 0 ? 'rgba(0, 229, 255, 0.85)' : 'rgba(132, 85, 239, 0.85)'
            ctx.lineWidth = 2.2
            ctx.stroke()
          }
        }

        // Animate shattering / falling / portal-sucked pixels
        for (let i = wallPixels.length - 1; i >= 0; i--) {
          const p = wallPixels[i]
          if (curStage === 'shatter' || curStage === 'storm') {
            p.vy += 0.34
            p.x += p.vx
            p.y += p.vy
          } else {
            const dx = cx - p.x
            const dy = cy - p.y
            const dist = Math.max(Math.hypot(dx, dy), 1)
            const pull = 12 + Math.min(26, 2400 / (dist + 40))
            const swirl = 7 + Math.min(18, 1600 / (dist + 40))
            p.x += (dx / dist) * pull - (dy / dist) * swirl
            p.y += (dy / dist) * pull + (dx / dist) * swirl
            if (dist < 28) p.alpha -= 0.18
          }

          if (p.alpha > 0.02) {
            ctx.fillStyle = p.color
            ctx.globalAlpha = Math.max(0, p.alpha)
            ctx.fillRect(p.x, p.y, p.size, p.size)
            ctx.globalAlpha = 1
          } else {
            wallPixels.splice(i, 1)
          }
        }

        // Render active lightning bolts
        for (let b = bolts.length - 1; b >= 0; b--) {
          const bolt = bolts[b]
          ctx.beginPath()
          bolt.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)))
          ctx.strokeStyle = `rgba(0, 229, 255, ${bolt.alpha})`
          ctx.lineWidth = 4
          ctx.shadowBlur = 26
          ctx.shadowColor = '#00E5FF'
          ctx.stroke()
          ctx.strokeStyle = `rgba(255, 255, 255, ${bolt.alpha})`
          ctx.lineWidth = 1.5
          ctx.stroke()
          bolt.alpha -= 0.045
          if (bolt.alpha <= 0) bolts.splice(b, 1)
        }
        ctx.shadowBlur = 0
      }

      animId = requestAnimationFrame(loop)
    }

    animId = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-30"
      aria-hidden="true"
    />
  )
}
