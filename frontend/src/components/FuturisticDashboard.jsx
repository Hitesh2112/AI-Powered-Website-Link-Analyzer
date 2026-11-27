import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileText,
  History,
  Orbit,
  Radar,
  SearchCheck,
  Sparkles,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react'

function HoloCard({ children, className = '' }) {
  const cardRef = useRef(null)

  const handleMove = (e) => {
    const el = cardRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width - 0.5
    const py = (e.clientY - r.top) / r.height - 0.5
    el.style.transform = `perspective(1000px) rotateX(${(-py * 3.5).toFixed(2)}deg) rotateY(${(
      px * 3.5
    ).toFixed(2)}deg) translateZ(5px)`
  }

  const handleLeave = () => {
    if (cardRef.current) {
      cardRef.current.style.transform =
        'perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)'
    }
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`holo-card ${className}`}
    >
      {children}
    </div>
  )
}

const BASE_SECTIONS = [
  { id: 'competitors', code: '01', label: 'Competitors & Brand', icon: Radar, accent: '#00F0FF' },
  { id: 'queries', code: '02', label: 'Search Queries', icon: SearchCheck, accent: '#FF2A85' },
  { id: 'seo', code: '03', label: 'SEO Blueprint', icon: TrendingUp, accent: '#A855F7' },
  { id: 'services', code: '04', label: 'Top 5 Services', icon: Briefcase, accent: '#FFD166' },
  { id: 'audience', code: '05', label: 'Target Audience', icon: Users, accent: '#34D399' },
]

const RAW_JSON_SECTION = {
  id: 'raw_json',
  code: '06',
  label: 'Raw JSON',
  icon: Code2,
  accent: '#38BDF8',
}

function SyntaxHighlightedJson({ data }) {
  const formatted = JSON.stringify(data, null, 2)
  const lines = formatted.split('\n')

  const colorizeLine = (line) => {
    // Match JSON key-value or value tokens cleanly without raw HTML injection
    const keyValMatch = line.match(/^(\s*)"([^"]+)":\s*(.*)$/)
    if (keyValMatch) {
      const [, indent, key, rest] = keyValMatch
      return (
        <>
          <span>{indent}</span>
          <span className="text-[#00F0FF]">&quot;{key}&quot;</span>
          <span className="text-slate-400">: </span>
          {colorizeValue(rest)}
        </>
      )
    }
    return colorizeValue(line)
  }

  const colorizeValue = (val) => {
    const trimmed = val.trim()
    if (trimmed.startsWith('"')) {
      return <span className="text-[#FFD166]">{val}</span>
    }
    if (/^(true|false|null),?$/.test(trimmed)) {
      return <span className="text-[#D0BCFF] font-semibold">{val}</span>
    }
    if (/^-?\d+(\.\d+)?,?$/.test(trimmed)) {
      return <span className="text-[#FF2A85]">{val}</span>
    }
    return <span className="text-slate-300">{val}</span>
  }

  return (
    <div className="rounded-2xl bg-[#040711] border border-[#00F0FF]/25 overflow-hidden shadow-inner">
      <div className="max-h-[460px] overflow-auto p-4 sm:p-5 font-mono text-xs sm:text-sm leading-relaxed">
        {lines.map((line, i) => (
          <div key={i} className="flex hover:bg-white/[0.03] px-2 rounded">
            <span className="select-none w-10 shrink-0 text-right pr-4 text-slate-600 tabular-nums">
              {i + 1}
            </span>
            <span className="whitespace-pre-wrap break-all">{colorizeLine(line)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const PLATFORM_TABS = ['All', 'Google', 'LinkedIn', 'Instagram', 'Facebook', 'X']

export default function FuturisticDashboard({
  result,
  error,
  submittedUrl,
  showRawJson = false,
  onReset,
}) {
  const [sectionIdx, setSectionIdx] = useState(0)
  const [direction, setDirection] = useState(1)
  const [activePlatform, setActivePlatform] = useState('All')
  const [selectedRivalIdx, setSelectedRivalIdx] = useState(0)
  const [serviceFilter, setServiceFilter] = useState('All')
  const [copiedSeo, setCopiedSeo] = useState(false)
  const [copiedJson, setCopiedJson] = useState(false)

  const sections = showRawJson ? [...BASE_SECTIONS, RAW_JSON_SECTION] : BASE_SECTIONS

  const goToSection = (nextIdx) => {
    if (nextIdx === sectionIdx || nextIdx < 0 || nextIdx >= sections.length) return
    setDirection(nextIdx > sectionIdx ? 1 : -1)
    setSectionIdx(nextIdx)
  }

  // Keyboard arrow navigation between the 5 sections
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') goToSection(sectionIdx + 1)
      if (e.key === 'ArrowLeft') goToSection(sectionIdx - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const domainLabel = (result?.website || submittedUrl || '')
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')

  const copySeoMeta = () => {
    if (!result) return
    const seo = result.analysis.seo_improvements
    const text = `Title: ${seo.seo_title.recommended_title}\nDescription: ${seo.meta_description.recommended_meta_description}`
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {})
    setCopiedSeo(true)
    setTimeout(() => setCopiedSeo(false), 1800)
  }

  const filteredQueries = result
    ? result.analysis.target_search_queries.filter((q) =>
        activePlatform === 'All' ? true : q.platforms.includes(activePlatform)
      )
    : []

  const filteredServices = result
    ? result.analysis.top_services.filter((s) => {
        if (serviceFilter === 'All') return true
        if (serviceFilter === 'Extracted') return s.source_type === 'extracted'
        return s.source_type === 'inferred'
      })
    : []

  const activeSec = sections[sectionIdx] || sections[0]
  const totalSectionsLabel = String(sections.length).padStart(2, '0')

  const copyRawJson = () => {
    if (!result) return
    if (navigator.clipboard) {
      navigator.clipboard.writeText(JSON.stringify(result, null, 2)).catch(() => {})
    }
    setCopiedJson(true)
    setTimeout(() => setCopiedJson(false), 1800)
  }

  const downloadRawJson = () => {
    if (!result) return
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    const href = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = href
    a.download = `${domainLabel || 'link-analysis'}-report.json`
    a.click()
    URL.revokeObjectURL(href)
  }

  return (
    <section className="relative min-h-screen w-full cyber-grid text-slate-100 font-futuristic overflow-x-hidden flex flex-col">
      {/* Cosmic / Cyberpunk Ambient Orbs & Starlight */}
      <div className="fixed -top-44 -left-44 w-[560px] h-[560px] rounded-full bg-[#00F0FF]/12 blur-3xl pointer-events-none" />
      <div className="fixed top-1/3 -right-44 w-[540px] h-[540px] rounded-full bg-[#FF2A85]/10 blur-3xl pointer-events-none" />
      <div className="fixed -bottom-44 left-1/3 w-[560px] h-[560px] rounded-full bg-[#8455EF]/15 blur-3xl pointer-events-none" />

      {/* Top Cyberpunk HUD Header (Centered Title) */}
      <header className="sticky top-0 z-30 w-full border-b border-[#00F0FF]/20 bg-[#050814]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 grid grid-cols-1 md:grid-cols-3 items-center gap-4">
          <div className="hidden md:flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#00F0FF] animate-pulse" />
            <span className="font-mono text-xs text-[#00F0FF]/80 truncate max-w-[260px]">
              NODE // {domainLabel || 'TARGET'}
            </span>
          </div>

          <div className="flex items-center justify-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00F0FF] to-[#8455EF] flex items-center justify-center shadow-[0_0_20px_rgba(0,240,255,0.45)] shrink-0">
              <Orbit className="w-5 h-5 text-[#050814]" />
            </div>
            <h1 className="font-headline text-2xl sm:text-3xl font-extrabold tracking-[0.16em] bg-gradient-to-r from-[#E0F2FE] via-[#00F0FF] to-[#D0BCFF] bg-clip-text text-transparent whitespace-nowrap">
              LINK ANALYZER
            </h1>
          </div>

          <div className="flex justify-center md:justify-end">
            <button
              type="button"
              onClick={() => {
                onReset()
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F172A] border border-[#00F0FF]/45 text-[#00F0FF] text-sm font-semibold transition-all hover:bg-[#00F0FF]/15 hover:shadow-[0_0_22px_rgba(0,240,255,0.35)] active:scale-95 cursor-pointer"
            >
              <History className="w-4 h-4" />
              <span>Analyze Another URL</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6">
        {error ? (
          <div className="p-10 rounded-3xl bg-rose-950/40 border border-rose-500/50 backdrop-blur-xl shadow-2xl text-center max-w-2xl mx-auto my-12">
            <AlertTriangle className="w-14 h-14 text-rose-400 mx-auto mb-4" />
            <h2 className="font-headline text-2xl sm:text-3xl font-bold text-rose-200 mb-3">
              {error.error || 'ANALYSIS_FAILED'}
            </h2>
            <p className="text-lg text-rose-100/90 mb-5">{error.message}</p>
            <p className="font-mono text-sm text-slate-400 mb-7 break-all">
              Target: {submittedUrl}
            </p>
            <button
              type="button"
              onClick={onReset}
              className="px-8 py-3 rounded-full bg-rose-500 hover:bg-rose-400 text-[#050814] font-bold text-base transition-all cursor-pointer"
            >
              Return &amp; Try Another URL
            </button>
          </div>
        ) : result ? (
          <>
            {/* Executive Summary & 2x2 Telemetry Grid */}
            <div className="rounded-2xl bg-[#0B1224]/85 border border-[#00F0FF]/25 backdrop-blur-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-[0_0_40px_rgba(0,240,255,0.08)]">
              <div className="lg:col-span-7 space-y-2">
                <span className="inline-block px-3 py-0.5 rounded-full text-xs font-mono font-semibold bg-[#00F0FF]/15 text-[#00F0FF] border border-[#00F0FF]/40">
                  Domain Intelligence Brief • {result.brand.category}
                </span>
                <h2 className="font-headline text-4xl sm:text-5xl font-extrabold text-white tracking-tight">
                  {result.brand.name}
                </h2>
                <p className="text-base sm:text-lg text-slate-200/90 max-w-3xl leading-relaxed">
                  {result.brand.summary}
                </p>
              </div>

              <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#050814]/80 border border-slate-800 p-3.5">
                  <div className="font-mono text-[11px] text-slate-400 uppercase">AI Model</div>
                  <div className="font-mono text-sm text-[#00F0FF] font-semibold mt-0.5 truncate">
                    {result.metadata.model_used}
                  </div>
                </div>
                <div className="rounded-xl bg-[#050814]/80 border border-slate-800 p-3.5">
                  <div className="font-mono text-[11px] text-slate-400 uppercase">Extractor</div>
                  <div className="font-mono text-sm text-emerald-300 font-semibold mt-0.5">
                    {result.metadata.extraction_method}
                  </div>
                </div>
                <div className="rounded-xl bg-[#050814]/80 border border-slate-800 p-3.5">
                  <div className="font-mono text-[11px] text-slate-400 uppercase">Input Tokens</div>
                  <div className="font-mono text-sm text-[#D0BCFF] font-semibold mt-0.5 tabular-nums">
                    ~{result.metadata.input_tokens_estimated}
                  </div>
                </div>
                <div className="rounded-xl bg-[#050814]/80 border border-slate-800 p-3.5">
                  <div className="font-mono text-[11px] text-slate-400 uppercase">Speed &amp; Cache</div>
                  <div className="font-mono text-sm text-[#FFD166] font-semibold mt-0.5 flex items-center gap-1 tabular-nums">
                    <Zap className="w-3.5 h-3.5" />
                    {result.metadata.cached ? 'CACHE HIT' : 'LIVE'} ({result.metadata.execution_time_seconds}s)
                  </div>
                </div>
              </div>
            </div>

            {/* Cyberpunk Mission Navigation Bar */}
            <nav
              aria-label="Analysis Sections"
              className={`grid grid-cols-2 gap-2.5 ${
                sections.length === 6 ? 'sm:grid-cols-3 lg:grid-cols-6' : 'sm:grid-cols-5'
              }`}
            >
              {sections.map((sec, idx) => {
                const Icon = sec.icon
                const active = idx === sectionIdx
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => goToSection(idx)}
                    className={`relative px-4 py-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                      active
                        ? 'bg-[#0F1A33] border-[#00F0FF] shadow-[0_0_24px_rgba(0,240,255,0.22)]'
                        : 'bg-[#090F1E]/80 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <Icon
                      className="w-5 h-5 shrink-0"
                      style={{ color: active ? sec.accent : '#94A3B8' }}
                    />
                    <div className="min-w-0">
                      <div
                        className="font-mono text-[11px] font-semibold tracking-wider"
                        style={{ color: active ? sec.accent : '#64748B' }}
                      >
                        SEC {sec.code}
                      </div>
                      <div
                        className={`text-sm font-semibold truncate ${
                          active ? 'text-white' : 'text-slate-300'
                        }`}
                      >
                        {sec.label}
                      </div>
                    </div>
                  </button>
                )
              })}
            </nav>

            {/* Animated Single-Section Stage (Directional Slide + Depth Blur) */}
            <div className="relative min-h-[460px]">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={activeSec.id}
                  custom={direction}
                  initial={{ opacity: 0, x: direction * 64, scale: 0.97, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, x: -direction * 64, scale: 0.97, filter: 'blur(6px)' }}
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                >
                  <HoloCard className="rounded-3xl bg-[#0B1224]/90 border border-[#00F0FF]/30 backdrop-blur-xl p-6 sm:p-10 shadow-[0_0_50px_rgba(0,240,255,0.1)]">
                    {/* Section Header */}
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5 mb-7">
                      <div className="flex items-center gap-3.5">
                        <span
                          className="font-mono text-sm font-bold px-3 py-1 rounded-lg border"
                          style={{
                            color: activeSec.accent,
                            borderColor: `${activeSec.accent}55`,
                            backgroundColor: `${activeSec.accent}15`,
                          }}
                        >
                          SECTION {activeSec.code} / {totalSectionsLabel}
                        </span>
                        <h3 className="font-headline text-3xl sm:text-4xl font-extrabold text-white">
                          {activeSec.label}
                        </h3>
                      </div>
                      <activeSec.icon
                        className="w-8 h-8"
                        style={{ color: activeSec.accent }}
                      />
                    </div>

                    {/* SECTION 1: COMPETITORS & BRAND */}
                    {activeSec.id === 'competitors' && (
                      <div className="space-y-8">
                        <p className="text-lg text-slate-200 leading-relaxed">
                          {result.analysis.competitor_analysis.brand_overview}
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          <div className="rounded-2xl bg-[#050814]/75 border border-[#00F0FF]/30 p-6 space-y-3">
                            <h4 className="font-mono text-sm font-bold text-[#00F0FF] uppercase tracking-wider">
                              Brand Competitive Advantages
                            </h4>
                            <ul className="space-y-2.5 text-base text-slate-200">
                              {result.analysis.competitor_analysis.brand_competitive_advantages.map(
                                (item, i) => (
                                  <li key={i} className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-5 h-5 text-[#00F0FF] shrink-0 mt-0.5" />
                                    <span>{item}</span>
                                  </li>
                                )
                              )}
                            </ul>
                          </div>

                          <div className="rounded-2xl bg-[#050814]/75 border border-[#FF2A85]/35 p-6 space-y-3">
                            <h4 className="font-mono text-sm font-bold text-[#FF2A85] uppercase tracking-wider">
                              Market Positioning Opportunities
                            </h4>
                            <ul className="space-y-2.5 text-base text-slate-200">
                              {result.analysis.competitor_analysis.opportunities_to_improve_positioning.map(
                                (item, i) => (
                                  <li key={i} className="flex items-start gap-2.5">
                                    <Sparkles className="w-5 h-5 text-[#FF2A85] shrink-0 mt-0.5" />
                                    <span>{item}</span>
                                  </li>
                                )
                              )}
                            </ul>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <h4 className="font-mono text-sm text-slate-400 uppercase tracking-wider">
                            Identified Competitors (Click to highlight)
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {result.analysis.competitor_analysis.competitors.map((comp, i) => {
                              const selected = selectedRivalIdx === i
                              return (
                                <div
                                  key={i}
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => setSelectedRivalIdx(i)}
                                  onKeyDown={(e) => e.key === 'Enter' && setSelectedRivalIdx(i)}
                                  className={`rounded-2xl bg-[#050814]/80 border p-5 space-y-3 transition-all cursor-pointer ${
                                    selected
                                      ? 'border-[#00F0FF] shadow-[0_0_24px_rgba(0,240,255,0.2)]'
                                      : 'border-slate-800 hover:border-[#00F0FF]/50'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-headline text-xl sm:text-2xl font-bold text-white">
                                      {comp.competitor_name}
                                    </span>
                                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-[#00F0FF]/15 text-[#00F0FF] border border-[#00F0FF]/40">
                                      {comp.source === 'live_web_search' ? 'Live Web' : 'AI'}
                                    </span>
                                  </div>
                                  <div className="font-mono text-xs text-[#D0BCFF]">
                                    {comp.main_service} • {comp.target_market}
                                  </div>
                                  <p className="text-sm text-slate-200">
                                    <strong className="text-emerald-300">Strengths:</strong>{' '}
                                    {comp.strengths.join(', ')}
                                  </p>
                                  <p className="text-sm text-slate-300">
                                    <strong className="text-rose-300">Gaps:</strong>{' '}
                                    {comp.weaknesses_or_gaps.join(', ')}
                                  </p>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SECTION 2: TOP 5 SEARCH QUERIES */}
                    {activeSec.id === 'queries' && (
                      <div className="space-y-6">
                        <div className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-full bg-[#050814]/80 border border-slate-800">
                          {PLATFORM_TABS.map((platform) => {
                            const active = activePlatform === platform
                            return (
                              <button
                                key={platform}
                                type="button"
                                onClick={() => setActivePlatform(platform)}
                                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#FF2A85]/25 text-[#FF2A85] border border-[#FF2A85]/50'
                                    : 'text-slate-300 hover:text-white'
                                }`}
                              >
                                {platform}
                              </button>
                            )
                          })}
                        </div>

                        <ol className="space-y-3.5">
                          {filteredQueries.map((item, idx) => (
                            <li
                              key={idx}
                              className="p-5 rounded-2xl bg-[#050814]/80 border border-slate-800 hover:border-[#FF2A85]/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                            >
                              <div className="space-y-1.5">
                                <div className="text-lg sm:text-xl font-semibold text-white">
                                  <span className="font-mono text-base text-[#FF2A85] mr-3">
                                    0{idx + 1}
                                  </span>
                                  &ldquo;{item.query}&rdquo;
                                </div>
                                <p className="text-sm sm:text-base text-slate-300">
                                  {item.business_relevance}
                                </p>
                                <div className="font-mono text-xs text-[#00F0FF]">
                                  Target Audience: {item.target_audience}
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {item.platforms.map((p) => (
                                  <span
                                    key={p}
                                    className="font-mono text-xs px-3 py-1 rounded-full bg-[#8455EF]/25 text-[#D0BCFF] border border-[#8455EF]/50"
                                  >
                                    {p}
                                  </span>
                                ))}
                                <span className="font-mono text-xs px-3 py-1 rounded-full bg-slate-800 text-slate-200">
                                  {item.intent}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* SECTION 3: SEO BLUEPRINT */}
                    {activeSec.id === 'seo' && (
                      <div className="space-y-7">
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={copySeoMeta}
                            className="px-5 py-2 rounded-full border border-[#A855F7]/50 bg-[#A855F7]/15 text-[#D0BCFF] font-mono text-sm font-semibold hover:bg-[#A855F7]/25 transition-colors cursor-pointer"
                          >
                            {copiedSeo ? 'Copied Title & Meta!' : 'Copy SEO Title & Meta'}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          <div className="rounded-2xl bg-[#050814]/80 border border-[#A855F7]/35 p-6 space-y-2">
                            <span className="font-mono text-xs font-bold text-[#A855F7] uppercase tracking-wider">
                              Recommended SEO Title
                            </span>
                            <p className="text-xl font-bold text-white">
                              {result.analysis.seo_improvements.seo_title.recommended_title}
                            </p>
                            <p className="font-mono text-xs text-slate-400">
                              Structure: {result.analysis.seo_improvements.seo_title.title_structure}
                            </p>
                          </div>

                          <div className="rounded-2xl bg-[#050814]/80 border border-[#00F0FF]/30 p-6 space-y-2">
                            <span className="font-mono text-xs font-bold text-[#00F0FF] uppercase tracking-wider">
                              Recommended Meta Description
                            </span>
                            <p className="text-base sm:text-lg text-slate-200 leading-relaxed">
                              {result.analysis.seo_improvements.meta_description.recommended_meta_description}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-2xl bg-[#050814]/80 border border-slate-800 p-6 space-y-3">
                          <span className="font-mono text-xs font-bold text-slate-400 uppercase tracking-wider">
                            Keyword Intelligence
                          </span>
                          <div className="flex flex-wrap gap-2">
                            <span className="px-4 py-1.5 rounded-full bg-[#00F0FF]/20 border border-[#00F0FF]/50 font-mono text-sm text-[#00F0FF] font-bold">
                              Primary: {result.analysis.seo_improvements.keyword_recommendations.primary_keyword}
                            </span>
                            {result.analysis.seo_improvements.keyword_recommendations.secondary_keywords.map(
                              (k, i) => (
                                <span
                                  key={`s-${i}`}
                                  className="px-3.5 py-1.5 rounded-full bg-slate-800/90 border border-slate-700 font-mono text-sm text-slate-200"
                                >
                                  {k}
                                </span>
                              )
                            )}
                            {result.analysis.seo_improvements.keyword_recommendations.long_tail_keywords.map(
                              (k, i) => (
                                <span
                                  key={`l-${i}`}
                                  className="px-3.5 py-1.5 rounded-full bg-[#A855F7]/20 border border-[#A855F7]/45 font-mono text-sm text-[#D0BCFF]"
                                >
                                  {k}
                                </span>
                              )
                            )}
                          </div>
                        </div>

                        <div className="space-y-3">
                          <span className="font-mono text-xs font-bold text-slate-400 uppercase tracking-wider">
                            Supporting Content Recommendations
                          </span>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {result.analysis.seo_improvements.additional_support_content.map(
                              (c, i) => (
                                <div
                                  key={i}
                                  className="rounded-2xl bg-[#050814]/80 border border-slate-800 p-5 space-y-2"
                                >
                                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#A855F7] uppercase">
                                    <FileText className="w-4 h-4" />
                                    <span>{c.content_type}</span>
                                  </div>
                                  <div className="text-base font-bold text-white">{c.topic}</div>
                                  <p className="text-sm text-slate-300">{c.purpose}</p>
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SECTION 4: TOP 5 SERVICES */}
                    {activeSec.id === 'services' && (
                      <div className="space-y-6">
                        <div className="inline-flex gap-1.5 p-1.5 rounded-full bg-[#050814]/80 border border-slate-800">
                          {['All', 'Extracted', 'AI-Suggested'].map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setServiceFilter(f)}
                              className={`px-4 py-1.5 rounded-full font-mono text-sm font-semibold transition-colors cursor-pointer ${
                                serviceFilter === f
                                  ? 'bg-[#FFD166]/20 text-[#FFD166] border border-[#FFD166]/50'
                                  : 'text-slate-300 hover:text-white'
                              }`}
                            >
                              {f}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {filteredServices.map((svc, i) => {
                            const isExtracted = svc.source_type === 'extracted'
                            return (
                              <div
                                key={i}
                                className="p-6 rounded-2xl bg-[#050814]/80 border border-slate-800 hover:border-[#FFD166]/45 transition-colors space-y-2.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="font-headline text-xl sm:text-2xl font-bold text-white">
                                    {svc.service_name}
                                  </h4>
                                  <span
                                    className={`font-mono text-xs px-3 py-0.5 rounded-full border uppercase font-semibold ${
                                      isExtracted
                                        ? 'bg-[#00F0FF]/15 border-[#00F0FF]/45 text-[#00F0FF]'
                                        : 'bg-[#FFD166]/15 border-[#FFD166]/45 text-[#FFD166]'
                                    }`}
                                  >
                                    {isExtracted ? 'Extracted' : 'Inferred'}
                                  </span>
                                </div>
                                <p className="text-base text-slate-200">{svc.description}</p>
                                <div className="font-mono text-xs text-[#D0BCFF]">
                                  Industry: {svc.target_industry} • Customer: {svc.target_customer}
                                </div>
                                <div className="text-sm text-emerald-300">
                                  <strong>Benefit:</strong> {svc.main_benefit}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* SECTION 5: TARGET AUDIENCE */}
                    {activeSec.id === 'audience' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="rounded-2xl bg-[#050814]/80 border border-[#34D399]/35 p-6 space-y-3">
                          <span className="font-mono text-xs font-bold text-[#34D399] uppercase tracking-wider">
                            Primary &amp; Secondary Audience
                          </span>
                          <div className="text-base sm:text-lg text-white">
                            <strong className="text-[#34D399]">Primary:</strong>{' '}
                            {result.analysis.target_audience.primary_audience.join(', ')}
                          </div>
                          <div className="text-base text-slate-300">
                            <strong className="text-slate-100">Secondary:</strong>{' '}
                            {result.analysis.target_audience.secondary_audience.join(', ')}
                          </div>
                        </div>

                        <div className="rounded-2xl bg-[#050814]/80 border border-[#00F0FF]/30 p-6 space-y-3">
                          <span className="font-mono text-xs font-bold text-[#00F0FF] uppercase tracking-wider">
                            Industries, Business Types &amp; Geo
                          </span>
                          <div className="text-base sm:text-lg text-white">
                            {result.analysis.target_audience.industry_segments.join(', ')}
                          </div>
                          <div className="font-mono text-sm text-[#D0BCFF]">
                            Types: {result.analysis.target_audience.business_types.join(', ')} • Geo:{' '}
                            {result.analysis.target_audience.geographic_focus || 'Global'}
                          </div>
                        </div>

                        <div className="rounded-2xl bg-[#050814]/80 border border-[#FF2A85]/30 p-6 space-y-3">
                          <span className="font-mono text-xs font-bold text-[#FF2A85] uppercase tracking-wider">
                            Customer Needs &amp; Challenges
                          </span>
                          <ul className="text-base text-slate-200 space-y-2 list-disc pl-5">
                            {result.analysis.target_audience.customer_needs_and_challenges.map(
                              (need, i) => (
                                <li key={i}>{need}</li>
                              )
                            )}
                          </ul>
                        </div>

                        <div className="rounded-2xl bg-[#050814]/80 border border-[#FFD166]/30 p-6 space-y-3">
                          <span className="font-mono text-xs font-bold text-[#FFD166] uppercase tracking-wider">
                            Recommended Marketing Segments
                          </span>
                          <ul className="text-base text-slate-200 space-y-2 list-disc pl-5">
                            {result.analysis.target_audience.recommended_marketing_segments.map(
                              (seg, i) => (
                                <li key={i}>{seg}</li>
                              )
                            )}
                          </ul>
                        </div>
                      </div>
                    )}
                    {/* SECTION 6: RAW JSON VIEWER */}
                    {activeSec.id === 'raw_json' && (
                      <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-sm sm:text-base text-slate-300">
                            Complete structured JSON payload returned by <code className="font-mono text-[#00F0FF]">POST /link-analysis</code>.
                          </p>
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={copyRawJson}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#00F0FF]/45 bg-[#00F0FF]/10 text-[#00F0FF] font-mono text-xs font-semibold hover:bg-[#00F0FF]/20 transition-colors cursor-pointer"
                            >
                              {copiedJson ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                              <span>{copiedJson ? 'Copied JSON!' : 'Copy JSON'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={downloadRawJson}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#8455EF]/45 bg-[#8455EF]/15 text-[#D0BCFF] font-mono text-xs font-semibold hover:bg-[#8455EF]/25 transition-colors cursor-pointer"
                            >
                              <Download className="w-4 h-4" />
                              <span>Download .json</span>
                            </button>
                          </div>
                        </div>
                        <SyntaxHighlightedJson data={result} />
                      </div>
                    )}
                  </HoloCard>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Bottom Section Pager Controls */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={sectionIdx === 0}
                onClick={() => goToSection(sectionIdx - 1)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0F172A] border border-slate-700 text-slate-200 font-semibold text-sm hover:border-[#00F0FF] disabled:opacity-35 disabled:pointer-events-none transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous Section</span>
              </button>

              <span className="font-mono text-xs text-slate-400 hidden sm:inline">
                Use ← / → arrow keys or click tabs above
              </span>

              <button
                type="button"
                disabled={sectionIdx === sections.length - 1}
                onClick={() => goToSection(sectionIdx + 1)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#00F0FF] to-[#8455EF] text-[#050814] font-bold text-sm hover:brightness-110 disabled:opacity-35 disabled:pointer-events-none transition-all cursor-pointer"
              >
                <span>Next Section</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : null}
      </main>
    </section>
  )
}
