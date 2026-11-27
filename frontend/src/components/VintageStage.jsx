import React, { useEffect, useRef, useState } from 'react'
import { Globe, Sparkles } from 'lucide-react'

const TITLE_CHARS = 'LINK ANALYZER'.split('')

export default function VintageStage({
  stage,
  url,
  setUrl,
  errorMsg,
  onStart,
  onButtonRectChange,
}) {
  const [visibleLetters, setVisibleLetters] = useState(0)
  const [hoveredLetter, setHoveredLetter] = useState(null)
  const [showInput, setShowInput] = useState(false)
  const [stageTilt, setStageTilt] = useState({ rx: 0, ry: 0 })
  const [suctionVectors, setSuctionVectors] = useState({ letters: [], url: null, sub: null })

  const buttonRef = useRef(null)
  const letterRefs = useRef([])
  const urlBoxRef = useRef(null)
  const subtitleRef = useRef(null)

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

  // 3D mouse-parallax tilt on vintage stage
  useEffect(() => {
    const onMove = (e) => {
      if (stage !== 'reveal' && stage !== 'ready') return
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1
      setStageTilt({ rx: -ny * 4.5, ry: nx * 5.5 })
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => window.removeEventListener('mousemove', onMove)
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
        className={`fixed inset-6 border border-vintage-gold/15 rounded-xl pointer-events-none z-10 transition-all duration-700 ${
          isPortal ? 'scale-0 opacity-0 rotate-12' : 'scale-100 opacity-100'
        }`}
      >
        <div className="absolute -top-px -left-px w-6 h-6 border-t-2 border-l-2 border-vintage-gold/50 rounded-tl-xl" />
        <div className="absolute -top-px -right-px w-6 h-6 border-t-2 border-r-2 border-vintage-gold/50 rounded-tr-xl" />
        <div className="absolute -bottom-px -left-px w-6 h-6 border-b-2 border-l-2 border-vintage-gold/50 rounded-bl-xl" />
        <div className="absolute -bottom-px -right-px w-6 h-6 border-b-2 border-r-2 border-vintage-gold/50 rounded-br-xl" />
      </div>

      {/* 3D Mouse-Parallax Content Stage */}
      <div
        className="relative z-20 w-full max-w-3xl flex flex-col items-center text-center gap-8 transition-transform duration-150 ease-out"
        style={{
          transform: isPortal
            ? 'none'
            : `perspective(1200px) rotateX(${stageTilt.rx}deg) rotateY(${stageTilt.ry}deg)`,
        }}
      >
        {/* Hanging Letters Suspended from Golden Threads */}
        <div
          className="relative flex flex-col items-center w-full"
          style={{ transform: isPortal ? 'none' : 'translateZ(36px)' }}
        >
          <div className="flex items-start justify-center flex-wrap gap-x-1 md:gap-x-2">
            {TITLE_CHARS.map((ch, idx) => {
              const isVisible = idx < visibleLetters
              const isSpace = ch === ' '
              const isHovered = hoveredLetter === idx
              const vec = suctionVectors.letters[idx] || { dx: 0, dy: 0 }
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
                  onMouseEnter={() => setHoveredLetter(idx)}
                  onMouseLeave={() => setHoveredLetter(null)}
                  style={portalStyle}
                  className={`flex flex-col items-center cursor-default ${
                    isVisible && !isPortal
                      ? 'hanging-letter-wrap'
                      : isPortal
                      ? ''
                      : 'opacity-0 -translate-y-12'
                  }`}
                >
                  <div
                    className={`w-px h-10 md:h-14 bg-gradient-to-b from-vintage-gold/10 via-vintage-gold/60 to-vintage-gold transition-opacity duration-200 ${
                      isSpace || isPortal ? 'opacity-0' : ''
                    }`}
                  />
                  <span
                    className={`font-display font-bold text-3xl sm:text-5xl md:text-[56px] text-vintage-gold tracking-wider select-none transition-transform duration-200 drop-shadow-[0_2px_14px_rgba(233,195,73,0.3)] ${
                      isSpace ? 'w-4 md:w-6' : ''
                    }`}
                    style={{
                      transform:
                        isHovered && (stage === 'reveal' || stage === 'ready')
                          ? 'rotateY(22deg) scale(1.14)'
                          : 'rotateY(0deg) scale(1)',
                    }}
                  >
                    {isSpace ? '\u00A0' : ch}
                  </span>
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
            className={`font-body text-sm sm:text-base text-dark-on-surface-variant max-w-lg text-pretty mt-4 transition-opacity duration-500 ${
              showInput ? 'opacity-100' : 'opacity-0'
            }`}
          >
            Inscribe any website address below to distill competitors, search demand, SEO blueprints, and audience intelligence.
          </p>
        </div>

        {/* Circular-Rectangle URL Input Box + Preset Pills */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onStart()
          }}
          className="w-full flex flex-col items-center gap-6"
        >
          <div
            ref={urlBoxRef}
            className={`w-full max-w-xl transition-all duration-500 ease-out ${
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
              <Globe className="w-5 h-5 text-vintage-gold absolute left-5 pointer-events-none" />
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://stripe.com"
                disabled={stage !== 'ready' && stage !== 'reveal'}
                className="w-full rounded-full bg-dark-surface-container-high/90 border border-vintage-gold/45 pl-12 pr-6 py-4 font-mono text-sm sm:text-base text-vintage-cream placeholder:text-dark-outline focus:border-vintage-gold focus:outline-none focus:ring-2 focus:ring-vintage-gold/40 shadow-lg transition-all"
              />
            </div>

            {/* Quick-Try Preset Domain Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-3">
              <span className="font-mono text-xs text-dark-outline">Try:</span>
              {['https://stripe.com', 'https://linear.app', 'https://notion.so'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setUrl(preset)}
                  className="px-3 py-1 rounded-full border border-vintage-gold/35 bg-vintage-espresso/90 font-mono text-xs text-vintage-gold hover:border-vintage-gold hover:bg-vintage-gold/10 transition-colors cursor-pointer"
                >
                  {preset.replace('https://', '')}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && !isStormOrLater && (
            <p className="text-sm text-rose-300 bg-rose-950/60 border border-rose-500/40 px-4 py-1.5 rounded-full">
              {errorMsg}
            </p>
          )}

          {/* Pixel-Clustered "Let's Start" Button */}
          <div
            className="relative pt-2 flex items-center justify-center min-h-[60px]"
            style={{ transform: 'translateZ(48px)' }}
          >
            <button
              ref={buttonRef}
              type="submit"
              disabled={!isReady}
              className={`inline-flex items-center justify-center gap-2.5 px-9 py-3.5 rounded-full bg-dark-tertiary-container text-vintage-espresso font-body font-semibold text-base tracking-wide transition-all duration-500 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vintage-gold active:scale-95 cursor-pointer ${
                isReady
                  ? 'amber-aura scale-100 opacity-100'
                  : stage === 'reveal'
                  ? 'scale-95 opacity-0 pointer-events-none'
                  : 'opacity-0 scale-50 pointer-events-none'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Let&apos;s Start</span>
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}
