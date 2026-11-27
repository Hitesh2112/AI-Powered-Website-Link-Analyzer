import React, { useEffect, useRef, useState } from 'react'
import { Globe, Sparkles } from 'lucide-react'

const TITLE_CHARS = 'LINK ANALYZER'.split('')

export default function VintageStage({
  stage,
  url,
  setUrl,
  errorMsg,
  showRawJson = false,
  setShowRawJson,
  onStart,
  onButtonRectChange,
}) {
  const [visibleLetters, setVisibleLetters] = useState(0)
  const [showInput, setShowInput] = useState(false)
  const [stageTilt, setStageTilt] = useState({ rx: 0, ry: 0 })
  const [suctionVectors, setSuctionVectors] = useState({ letters: [], url: null, sub: null })
  const [letterPhysics, setLetterPhysics] = useState(() =>
    TITLE_CHARS.map(() => ({ x: 0, y: 0, rot: 0, glow: 0 }))
  )

  const buttonRef = useRef(null)
  const letterRefs = useRef([])
  const urlBoxRef = useRef(null)
  const subtitleRef = useRef(null)
  const mousePosRef = useRef({ x: -9999, y: -9999 })
  const physStateRef = useRef(
    TITLE_CHARS.map(() => ({ x: 0, y: 0, rot: 0, vx: 0, vy: 0, vrot: 0, glow: 0 }))
  )

  // Staggered L->R hanging letter reveal
  useEffect(() => {
    if (stage === 'reveal') {
      setVisibleLetters(0)
      setShowInput(false)
      setSuctionVectors({ letters: [], url: null, sub: null })

      const timers = TITLE_CHARS.map((_, idx) =>
        setTimeout(() => setVisibleLetters(idx + 1), 120 + idx * 105)
      )
      const inputTimer = setTimeout(() => setShowInput(true), 1150)
      return () => {
        timers.forEach(clearTimeout)
        clearTimeout(inputTimer)
      }
    } else if (stage === 'ready') {
      setVisibleLetters(TITLE_CHARS.length)
      setShowInput(true)
    }
  }, [stage])

  // Track button bounding box for particle clustering
  useEffect(() => {
    const updateRect = () => {
      if (buttonRef.current) {
        onButtonRectChange(buttonRef.current.getBoundingClientRect())
      }
    }
    updateRect()
    window.addEventListener('resize', updateRect)
    return () => window.removeEventListener('resize', updateRect)
  }, [stage, showInput, onButtonRectChange])

  // Track mouse for both 3D room tilt and bell-like hanging letter proximity physics
  useEffect(() => {
    const onMove = (e) => {
      mousePosRef.current = { x: e.clientX, y: e.clientY }
      if (stage === 'reveal' || stage === 'ready') {
        const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1
        const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1
        setStageTilt({ rx: -ny * 3.5, ry: nx * 4.5 })
      }
    }
    const onLeave = () => {
      mousePosRef.current = { x: -9999, y: -9999 }
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    window.addEventListener('mouseleave', onLeave)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseleave', onLeave)
    }
  }, [stage])

  // Real spring-pendulum physics for hanging letters/bells when cursor approaches
  useEffect(() => {
    if (stage !== 'reveal' && stage !== 'ready') return
    let rafId
    const PROXIMITY_RADIUS = 175

    const tick = () => {
      const mx = mousePosRef.current.x
      const my = mousePosRef.current.y
      const states = physStateRef.current
      let changed = false

      for (let i = 0; i < TITLE_CHARS.length; i++) {
        if (TITLE_CHARS[i] === ' ') continue
        const el = letterRefs.current[i]
        const st = states[i]
        let targetX = 0
        let targetY = 0
        let targetRot = 0
        let targetGlow = 0

        if (el && mx > -1000) {
          const r = el.getBoundingClientRect()
          const lx = r.left + r.width / 2
          const ly = r.top + r.height / 2
          const dx = mx - lx
          const dy = my - ly
          const dist = Math.hypot(dx, dy)

          if (dist < PROXIMITY_RADIUS) {
            const influence = Math.pow(1 - dist / PROXIMITY_RADIUS, 1.35)
            // Move gently in the direction of the cursor & swing like a suspended bell
            targetX = Math.max(-18, Math.min(18, dx * 0.22 * influence))
            targetY = Math.max(-10, Math.min(12, dy * 0.14 * influence))
            targetRot = Math.max(-16, Math.min(16, -dx * 0.16 * influence))
            targetGlow = influence
          }
        }

        // Spring-damper integration
        const stiffness = 0.14
        const damping = 0.76
        st.vx = (st.vx + (targetX - st.x) * stiffness) * damping
        st.vy = (st.vy + (targetY - st.y) * stiffness) * damping
        st.vrot = (st.vrot + (targetRot - st.rot) * stiffness) * damping
        st.x += st.vx
        st.y += st.vy
        st.rot += st.vrot
        st.glow += (targetGlow - st.glow) * 0.18

        if (
          Math.abs(st.vx) > 0.01 ||
          Math.abs(st.vy) > 0.01 ||
          Math.abs(st.vrot) > 0.01 ||
          Math.abs(st.x) > 0.05 ||
          st.glow > 0.01
        ) {
          changed = true
        }
      }

      if (changed) {
        setLetterPhysics(
          states.map((s) => ({
            x: Number(s.x.toFixed(2)),
            y: Number(s.y.toFixed(2)),
            rot: Number(s.rot.toFixed(2)),
            glow: Number(s.glow.toFixed(2)),
          }))
        )
      }
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [stage])

  // Compute exact pixel vectors toward screen center when portal opens
  useEffect(() => {
    if (stage === 'portal') {
      const cx = window.innerWidth / 2
      const cy = window.innerHeight / 2
      const letters = TITLE_CHARS.map((_, idx) => {
        const el = letterRefs.current[idx]
        if (!el) return { dx: 0, dy: 0 }
        const r = el.getBoundingClientRect()
        return {
          dx: cx - (r.left + r.width / 2),
          dy: cy - (r.top + r.height / 2),
        }
      })
      const urlR = urlBoxRef.current ? urlBoxRef.current.getBoundingClientRect() : null
      const subR = subtitleRef.current ? subtitleRef.current.getBoundingClientRect() : null
      setSuctionVectors({
        letters,
        url: urlR
          ? { dx: cx - (urlR.left + urlR.width / 2), dy: cy - (urlR.top + urlR.height / 2) }
          : { dx: 0, dy: 0 },
        sub: subR
          ? { dx: cx - (subR.left + subR.width / 2), dy: cy - (subR.top + subR.height / 2) }
          : { dx: 0, dy: 0 },
      })
    }
  }, [stage])

  const isPortal = stage === 'portal'
  const isStormOrLater = stage === 'storm' || stage === 'shatter' || stage === 'portal'
  const isReady = stage === 'ready'

  return (
    <main
      className={`stage-3d relative min-h-screen w-full flex flex-col items-center justify-center px-6 py-12 overflow-hidden vintage-vignette select-none transition-opacity duration-700 ${
        isPortal ? 'opacity-95' : 'opacity-100'
      }`}
    >
      <div className="film-grain fixed inset-0 pointer-events-none opacity-60 z-0" />
      <div
        className={`storm-clouds fixed inset-0 pointer-events-none z-10 transition-opacity duration-700 ${
          isStormOrLater ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Ornate Vintage Frame with Corner Brackets */}
      <div
        className={`fixed inset-5 sm:inset-7 border border-vintage-gold/15 rounded-2xl pointer-events-none z-10 transition-all duration-700 ${
          isPortal ? 'scale-0 opacity-0 rotate-12' : 'scale-100 opacity-100'
        }`}
      >
        <div className="absolute -top-px -left-px w-7 h-7 border-t-2 border-l-2 border-vintage-gold/55 rounded-tl-2xl" />
        <div className="absolute -top-px -right-px w-7 h-7 border-t-2 border-r-2 border-vintage-gold/55 rounded-tr-2xl" />
        <div className="absolute -bottom-px -left-px w-7 h-7 border-b-2 border-l-2 border-vintage-gold/55 rounded-bl-2xl" />
        <div className="absolute -bottom-px -right-px w-7 h-7 border-b-2 border-r-2 border-vintage-gold/55 rounded-br-2xl" />
      </div>

      {/* 3D Mouse-Parallax Content Stage */}
      <div
        className="relative z-20 w-full max-w-5xl flex flex-col items-center text-center gap-10 transition-transform duration-150 ease-out"
        style={{
          transform: isPortal
            ? 'none'
            : `perspective(1200px) rotateX(${stageTilt.rx}deg) rotateY(${stageTilt.ry}deg)`,
        }}
      >
        {/* Wall-Hanging Brass Rod + Bell-Suspended Letters */}
        <div
          className="relative flex flex-col items-center w-full"
          style={{ transform: isPortal ? 'none' : 'translateZ(36px)' }}
        >
          {/* Horizontal Brass Mounting Rod */}
          <div
            className={`w-full max-w-3xl h-[2px] bg-gradient-to-r from-transparent via-vintage-gold/65 to-transparent rounded-full transition-opacity duration-500 ${
              isPortal ? 'opacity-0' : 'opacity-100'
            }`}
          />

          <div className="flex items-start justify-center flex-wrap gap-x-1.5 sm:gap-x-2.5 md:gap-x-3.5 px-2">
            {TITLE_CHARS.map((ch, idx) => {
              const isVisible = idx < visibleLetters
              const isSpace = ch === ' '
              const vec = suctionVectors.letters[idx] || { dx: 0, dy: 0 }
              const phys = letterPhysics[idx] || { x: 0, y: 0, rot: 0, glow: 0 }

              const portalStyle = isPortal
                ? {
                    transform: `translate(${vec.dx}px, ${vec.dy}px) rotate(${
                      (idx % 2 === 0 ? 1 : -1) * 540
                    }deg) scale(0.02)`,
                    opacity: 0,
                    transition: `transform 1.0s cubic-bezier(0.55, 0, 0.85, 0.35) ${
                      idx * 30
                    }ms, opacity 0.8s ease ${idx * 30 + 160}ms`,
                  }
                : undefined

              return (
                <div
                  key={idx}
                  ref={(el) => {
                    letterRefs.current[idx] = el
                  }}
                  style={portalStyle}
                  className={`flex flex-col items-center cursor-default ${
                    isVisible && !isPortal
                      ? 'hanging-letter-wrap'
                      : isPortal
                      ? ''
                      : 'opacity-0 -translate-y-14'
                  }`}
                >
                  {/* Inner spring-physics container for cursor bell-sway */}
                  <div
                    className="flex flex-col items-center origin-top"
                    style={
                      !isPortal
                        ? {
                            transform: `translate3d(${phys.x}px, ${phys.y}px, 0) rotate(${phys.rot}deg)`,
                          }
                        : undefined
                    }
                  >
                    {/* Hanging Golden Thread */}
                    <div
                      className={`w-px h-10 sm:h-12 md:h-16 bg-gradient-to-b from-vintage-gold/25 via-vintage-gold/70 to-vintage-gold transition-opacity duration-200 ${
                        isSpace || isPortal ? 'opacity-0' : ''
                      }`}
                    />
                    {/* Ornate Brass Bell / Bead Finial */}
                    {!isSpace && !isPortal && (
                      <div
                        className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#FFF3C4] to-[#B8860B] -mt-0.5 mb-1 transition-transform"
                        style={{
                          boxShadow: `0 0 ${8 + phys.glow * 16}px rgba(233, 195, 73, ${
                            0.45 + phys.glow * 0.55
                          })`,
                          transform: `scale(${1 + phys.glow * 0.25})`,
                        }}
                      />
                    )}
                    {/* Sculpted Large Cinzel Decorative Letter */}
                    <span
                      className={`font-display font-black text-4xl sm:text-6xl md:text-[74px] leading-none tracking-wider select-none bg-gradient-to-b from-[#FFF5CC] via-[#E9C349] to-[#B6831B] bg-clip-text text-transparent ${
                        isSpace ? 'w-5 sm:w-8 md:w-10' : ''
                      }`}
                      style={{
                        filter: `drop-shadow(0 6px ${14 + phys.glow * 14}px rgba(233, 195, 73, ${
                          0.25 + phys.glow * 0.4
                        }))`,
                      }}
                    >
                      {isSpace ? '\u00A0' : ch}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          <p
            ref={subtitleRef}
            style={
              isPortal && suctionVectors.sub
                ? {
                    transform: `translate(${suctionVectors.sub.dx}px, ${suctionVectors.sub.dy}px) scale(0.05) rotate(-180deg)`,
                    opacity: 0,
                    transition:
                      'transform 0.9s cubic-bezier(0.55, 0, 0.85, 0.35) 100ms, opacity 0.7s ease 180ms',
                  }
                : undefined
            }
            className={`font-body text-base sm:text-lg text-dark-on-surface-variant max-w-xl text-pretty mt-6 transition-opacity duration-500 ${
              showInput ? 'opacity-100' : 'opacity-0'
            }`}
          >
            Inscribe any website address below to distill competitors, search demand, SEO blueprints, and audience intelligence.
          </p>
        </div>

        {/* Elevated Editorial Control Panel for URL Input & Button */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onStart()
          }}
          className="w-full max-w-2xl flex flex-col items-center gap-7"
        >
          <div
            ref={urlBoxRef}
            className={`w-full transition-all duration-500 ease-out ${
              showInput ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
            style={
              isPortal && suctionVectors.url
                ? {
                    transform: `translate(${suctionVectors.url.dx}px, ${suctionVectors.url.dy}px) scale(0.04) rotate(240deg)`,
                    opacity: 0,
                    transition:
                      'transform 0.95s cubic-bezier(0.55, 0, 0.85, 0.35) 50ms, opacity 0.75s ease 200ms',
                  }
                : { transform: 'translateZ(24px)' }
            }
          >
            <div className="relative flex items-center">
              <Globe className="w-5 h-5 text-vintage-gold absolute left-6 pointer-events-none" />
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://stripe.com"
                disabled={stage !== 'ready' && stage !== 'reveal'}
                className="w-full rounded-full bg-dark-surface-container-high/90 border-2 border-vintage-gold/45 pl-14 pr-7 py-4.5 py-4 font-mono text-base sm:text-lg text-vintage-cream placeholder:text-dark-outline focus:border-vintage-gold focus:outline-none focus:ring-2 focus:ring-vintage-gold/40 shadow-[0_12px_36px_rgba(0,0,0,0.5)] transition-all"
              />
            </div>

            {/* Quick-Try Preset Domain Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-4">
              <span className="font-mono text-xs text-dark-outline">Try:</span>
              {['https://stripe.com', 'https://linear.app', 'https://notion.so'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setUrl(preset)}
                  className="px-3.5 py-1 rounded-full border border-vintage-gold/35 bg-vintage-espresso/90 font-mono text-xs text-vintage-gold hover:border-vintage-gold hover:bg-vintage-gold/10 transition-colors cursor-pointer"
                >
                  {preset.replace('https://', '')}
                </button>
              ))}
            </div>

            {/* Raw JSON Output Toggle */}
            {setShowRawJson && (
              <div className="flex items-center justify-center pt-4">
                <button
                  type="button"
                  role="switch"
                  aria-checked={showRawJson}
                  onClick={() => setShowRawJson((v) => !v)}
                  className={`inline-flex items-center gap-3 px-4 py-1.5 rounded-full border transition-all cursor-pointer ${
                    showRawJson
                      ? 'border-vintage-gold bg-vintage-gold/15 text-vintage-gold'
                      : 'border-vintage-gold/25 bg-vintage-espresso/75 text-dark-outline hover:border-vintage-gold/50'
                  }`}
                >
                  <span className="font-mono text-xs tracking-wide">
                    Include Raw JSON View
                  </span>
                  <span
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                      showRawJson ? 'bg-vintage-gold justify-end' : 'bg-[#332721] justify-start'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full transition-transform ${
                        showRawJson ? 'bg-vintage-espresso' : 'bg-vintage-gold/60'
                      }`}
                    />
                  </span>
                </button>
              </div>
            )}
          </div>

          {errorMsg && !isStormOrLater && (
            <p className="text-sm text-rose-300 bg-rose-950/60 border border-rose-500/40 px-4 py-1.5 rounded-full">
              {errorMsg}
            </p>
          )}

          {/* Pixel-Clustered "Let's Start" Button */}
          <div
            className="relative pt-1 flex items-center justify-center min-h-[64px]"
            style={{ transform: 'translateZ(48px)' }}
          >
            <button
              ref={buttonRef}
              type="submit"
              disabled={!isReady}
              className={`inline-flex items-center justify-center gap-3 px-11 py-4 rounded-full bg-gradient-to-r from-[#F4CD52] via-[#E9C349] to-[#D4A024] text-vintage-espresso font-headline font-bold text-base sm:text-lg tracking-wider uppercase transition-all duration-500 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vintage-gold active:scale-95 cursor-pointer ${
                isReady
                  ? 'amber-aura scale-100 opacity-100'
                  : stage === 'reveal'
                  ? 'scale-95 opacity-0 pointer-events-none'
                  : 'opacity-0 scale-50 pointer-events-none'
              }`}
            >
              <Sparkles className="w-5 h-5" />
              <span>Let&apos;s Start</span>
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}
