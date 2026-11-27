import React, { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  History,
  Orbit,
  Radar,
  SearchCheck,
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
    el.style.transform = `perspective(1000px) rotateX(${(-py * 4.5).toFixed(2)}deg) rotateY(${(
      px * 4.5
    ).toFixed(2)}deg) translateZ(6px)`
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

const PLATFORM_TABS = ['All', 'Google', 'LinkedIn', 'Instagram', 'Facebook', 'X']

export default function FuturisticDashboard({ result, error, submittedUrl, onReset }) {
  const [activePlatform, setActivePlatform] = useState('All')
  const [selectedRivalIdx, setSelectedRivalIdx] = useState(0)
  const [serviceFilter, setServiceFilter] = useState('All')
  const [copiedSeo, setCopiedSeo] = useState(false)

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

  return (
    <section className="relative min-h-screen w-full cyber-grid text-dark-on-surface font-futuristic overflow-x-hidden pb-16">
      {/* Ambient Neon Orbs */}
      <div className="fixed -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-cyber-cyan/10 blur-3xl pointer-events-none" />
      <div className="fixed -bottom-40 -right-40 w-[560px] h-[560px] rounded-full bg-cyber-violet/15 blur-3xl pointer-events-none" />

      {/* Sticky Futuristic Header */}
      <header className="sticky top-0 z-20 w-full border-b border-cyber-cyan/15 bg-space-black/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 grid grid-cols-1 md:grid-cols-3 items-center gap-4">
          <div className="hidden md:flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyber-cyan" />
            <span className="font-mono text-xs text-dark-outline truncate">{domainLabel}</span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="flex items-center justify-center gap-2.5"
          >
            <Orbit className="w-6 h-6 text-cyber-cyan" />
            <span className="font-mono text-lg font-semibold tracking-[0.22em] text-dark-primary">
              LINK ANALYZER
            </span>
          </motion.div>

          <div className="flex justify-center md:justify-end">
            <button
              type="button"
              onClick={() => {
                onReset()
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full bg-space-glass border border-cyber-cyan/40 text-cyber-cyan font-body text-sm transition-all hover:bg-cyber-cyan/10 hover:border-cyber-cyan active:scale-95 cursor-pointer"
            >
              <History className="w-4 h-4" />
              <span>Analyze Another URL</span>
            </button>
          </div>
        </div>
      </header>

      {/* Morphed Main Container */}
      <motion.main
        initial={{ opacity: 0, scale: 0.5, borderRadius: '999px' }}
        animate={{ opacity: 1, scale: 1, borderRadius: '24px' }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6"
      >
        {error ? (
          <div className="p-8 rounded-3xl bg-rose-950/35 border border-rose-500/40 backdrop-blur-xl shadow-2xl text-center max-w-2xl mx-auto my-8">
            <AlertTriangle className="w-12 h-12 text-rose-400 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-rose-200 mb-2">
              {error.error || 'ANALYSIS_FAILED'}
            </h2>
            <p className="text-rose-100/85 mb-4">{error.message}</p>
            <p className="font-mono text-xs text-dark-outline mb-6 break-all">
              Target: {submittedUrl}
            </p>
            <button
              type="button"
              onClick={onReset}
              className="px-6 py-2.5 rounded-full bg-rose-500 hover:bg-rose-400 text-space-black font-semibold transition-all cursor-pointer"
            >
              Return &amp; Try Another URL
            </button>
          </div>
        ) : result ? (
          <>
            {/* Executive Summary & Real Backend Telemetry Strip */}
            <HoloCard className="rounded-2xl bg-space-glass/75 backdrop-blur-xl border border-cyber-cyan/20 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 flex flex-col gap-1.5">
                <span className="font-mono text-xs text-cyber-cyan uppercase tracking-wider">
                  Domain Intelligence Brief • {result.brand.category}
                </span>
                <h2 className="font-headline text-3xl sm:text-4xl font-bold text-white">
                  {result.brand.name}
                </h2>
                <p className="font-body text-sm sm:text-base text-dark-on-surface-variant text-pretty mt-1">
                  {result.brand.summary}
                </p>
              </div>

              <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-space-black/60 border border-dark-outline-variant/40 p-3.5">
                  <div className="font-mono text-[11px] text-dark-outline uppercase">AI Model</div>
                  <div className="font-mono text-sm text-cyber-cyan font-semibold mt-0.5 truncate">
                    {result.metadata.model_used}
                  </div>
                </div>
                <div className="rounded-xl bg-space-black/60 border border-dark-outline-variant/40 p-3.5">
                  <div className="font-mono text-[11px] text-dark-outline uppercase">Extractor</div>
                  <div className="font-mono text-sm text-emerald-300 font-semibold mt-0.5">
                    {result.metadata.extraction_method}
                  </div>
                </div>
                <div className="rounded-xl bg-space-black/60 border border-dark-outline-variant/40 p-3.5">
                  <div className="font-mono text-[11px] text-dark-outline uppercase">Input Tokens</div>
                  <div className="font-mono text-sm text-dark-secondary font-semibold mt-0.5 tabular-nums">
                    ~{result.metadata.input_tokens_estimated}
                  </div>
                </div>
                <div className="rounded-xl bg-space-black/60 border border-dark-outline-variant/40 p-3.5">
                  <div className="font-mono text-[11px] text-dark-outline uppercase">Speed &amp; Cache</div>
                  <div className="font-mono text-sm text-vintage-gold font-semibold mt-0.5 flex items-center gap-1 tabular-nums">
                    <Zap className="w-3.5 h-3.5" />
                    {result.metadata.cached ? 'CACHE HIT' : 'LIVE'} ({result.metadata.execution_time_seconds}s)
                  </div>
                </div>
              </div>
            </HoloCard>

            {/* ROW 1: 1. Competitors & Brand + 2. Top 5 Search Queries */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <HoloCard className="lg:col-span-7 h-full">
                <article className="rounded-2xl bg-space-glass/75 backdrop-blur-xl border border-cyber-cyan/20 p-6 flex flex-col gap-5 h-full">
                  <header className="flex items-center justify-between border-b border-dark-outline-variant/30 pb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-dark-primary">
                        1. Competitors &amp; Brand
                      </h3>
                      <p className="font-mono text-xs text-dark-outline">
                        Competitive advantages, positioning gaps &amp; rival comparison
                      </p>
                    </div>
                    <Radar className="w-6 h-6 text-cyber-cyan shrink-0" />
                  </header>

                  <p className="text-sm text-dark-on-surface-variant">
                    {result.analysis.competitor_analysis.brand_overview}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-xl bg-space-black/55 border border-cyber-cyan/15 p-4 space-y-2">
                      <span className="font-mono text-xs text-cyber-cyan uppercase">
                        Competitive Advantages
                      </span>
                      <ul className="space-y-1.5 text-sm text-dark-on-surface-variant">
                        {result.analysis.competitor_analysis.brand_competitive_advantages.map(
                          (item, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 text-cyber-cyan shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          )
                        )}
                      </ul>
                    </div>

                    <div className="rounded-xl bg-space-black/55 border border-cyber-violet/25 p-4 space-y-2">
                      <span className="font-mono text-xs text-dark-secondary uppercase">
                        Positioning Opportunities
                      </span>
                      <ul className="space-y-1.5 text-sm text-dark-on-surface-variant">
                        {result.analysis.competitor_analysis.opportunities_to_improve_positioning.map(
                          (item, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <TrendingUp className="w-4 h-4 text-dark-secondary shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          )
                        )}
                      </ul>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <span className="font-mono text-xs text-dark-outline uppercase">
                      Identified Competitors (Click to inspect)
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {result.analysis.competitor_analysis.competitors.map((comp, i) => {
                        const selected = selectedRivalIdx === i
                        return (
                          <div
                            key={i}
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedRivalIdx(i)}
                            onKeyDown={(e) => e.key === 'Enter' && setSelectedRivalIdx(i)}
                            className={`rounded-xl bg-space-black/60 border p-3.5 flex flex-col gap-1.5 transition-all cursor-pointer ${
                              selected
                                ? 'border-cyber-cyan bg-cyber-cyan/5'
                                : 'border-dark-outline-variant/40 hover:border-cyber-cyan/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-semibold text-sm text-white truncate">
                                {comp.competitor_name}
                              </span>
                              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-cyber-cyan/15 text-cyber-cyan border border-cyber-cyan/30 shrink-0">
                                {comp.source === 'live_web_search' ? 'Live' : 'AI'}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-dark-secondary">
                              {comp.main_service}
                            </span>
                            <p className="text-xs text-dark-on-surface-variant">
                              <strong className="text-emerald-300">Strengths:</strong>{' '}
                              {comp.strengths.slice(0, 2).join(', ')}
                            </p>
                            <p className="text-xs text-dark-on-surface-variant">
                              <strong className="text-rose-300">Gaps:</strong>{' '}
                              {comp.weaknesses_or_gaps.slice(0, 2).join(', ')}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </article>
              </HoloCard>

              {/* 2. Top 5 Search Queries */}
              <HoloCard className="lg:col-span-5 h-full">
                <article className="rounded-2xl bg-space-glass/75 backdrop-blur-xl border border-cyber-cyan/20 p-6 flex flex-col gap-4 h-full">
                  <header className="flex items-center justify-between border-b border-dark-outline-variant/30 pb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-dark-primary">
                        2. Top 5 Search Queries
                      </h3>
                      <p className="font-mono text-xs text-dark-outline">
                        Platform-tailored customer discovery intent
                      </p>
                    </div>
                    <SearchCheck className="w-6 h-6 text-cyber-cyan shrink-0" />
                  </header>

                  <div className="inline-flex flex-wrap gap-1 p-1 rounded-full bg-space-black/70 border border-dark-outline-variant/40">
                    {PLATFORM_TABS.map((platform) => {
                      const active = activePlatform === platform
                      return (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => setActivePlatform(platform)}
                          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40'
                              : 'text-dark-on-surface-variant hover:text-white'
                          }`}
                        >
                          {platform}
                        </button>
                      )
                    })}
                  </div>

                  <ol className="flex flex-col gap-2.5 flex-1">
                    {filteredQueries.map((item, idx) => (
                      <li
                        key={idx}
                        className="p-3.5 rounded-xl bg-space-black/55 border border-dark-outline-variant/35 hover:border-cyber-cyan/40 transition-colors flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-sm text-white">
                            <span className="font-mono text-xs text-cyber-cyan mr-2">
                              0{idx + 1}
                            </span>
                            &ldquo;{item.query}&rdquo;
                          </span>
                          <div className="flex gap-1 shrink-0">
                            {item.platforms.map((p) => (
                              <span
                                key={p}
                                className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-cyber-violet/20 text-dark-secondary border border-cyber-violet/40"
                              >
                                {p}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="text-xs text-dark-outline">
                          Intent: <span className="text-dark-on-surface-variant">{item.intent}</span>{' '}
                          • Audience:{' '}
                          <span className="text-cyber-cyan/80">{item.target_audience}</span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </article>
              </HoloCard>
            </div>

            {/* ROW 2: 3. SEO Blueprint + 4. Top 5 Services */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <HoloCard className="lg:col-span-6 h-full">
                <article className="rounded-2xl bg-space-glass/75 backdrop-blur-xl border border-cyber-violet/30 p-6 flex flex-col gap-4 h-full">
                  <header className="flex items-center justify-between border-b border-dark-outline-variant/30 pb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-dark-secondary">
                        3. SEO Blueprint
                      </h3>
                      <p className="font-mono text-xs text-dark-outline">
                        Recommended title, meta description, keywords &amp; content
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={copySeoMeta}
                      className="px-3.5 py-1 rounded-full border border-cyber-cyan/40 text-cyber-cyan font-mono text-xs hover:bg-cyber-cyan/10 transition-colors cursor-pointer"
                    >
                      {copiedSeo ? 'Copied!' : 'Copy Meta'}
                    </button>
                  </header>

                  <div className="rounded-xl bg-space-black/60 border border-dark-outline-variant/40 p-4 space-y-3">
                    <div>
                      <span className="font-mono text-[11px] text-cyber-cyan uppercase">
                        Recommended SEO Title
                      </span>
                      <p className="font-mono text-sm text-white mt-0.5">
                        {result.analysis.seo_improvements.seo_title.recommended_title}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-dark-outline-variant/30">
                      <span className="font-mono text-[11px] text-cyber-cyan uppercase">
                        Meta Description
                      </span>
                      <p className="text-sm text-dark-on-surface-variant mt-0.5">
                        {result.analysis.seo_improvements.meta_description.recommended_meta_description}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="font-mono text-xs text-dark-outline uppercase">
                      Primary &amp; Long-Tail Keywords
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="px-3 py-1 rounded-full bg-cyber-cyan/20 border border-cyber-cyan/40 font-mono text-xs text-cyber-cyan font-semibold">
                        {result.analysis.seo_improvements.keyword_recommendations.primary_keyword}
                      </span>
                      {result.analysis.seo_improvements.keyword_recommendations.secondary_keywords.map(
                        (k, i) => (
                          <span
                            key={`s-${i}`}
                            className="px-3 py-1 rounded-full bg-space-black/70 border border-dark-outline-variant/40 font-mono text-xs text-dark-on-surface-variant"
                          >
                            {k}
                          </span>
                        )
                      )}
                      {result.analysis.seo_improvements.keyword_recommendations.long_tail_keywords.map(
                        (k, i) => (
                          <span
                            key={`l-${i}`}
                            className="px-3 py-1 rounded-full bg-cyber-violet/15 border border-cyber-violet/40 font-mono text-xs text-dark-secondary"
                          >
                            {k}
                          </span>
                        )
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="font-mono text-xs text-dark-outline uppercase">
                      Supporting Content Ideas
                    </span>
                    <ul className="space-y-1.5 text-sm text-dark-on-surface-variant">
                      {result.analysis.seo_improvements.additional_support_content.map((c, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <FileText className="w-4 h-4 text-cyber-cyan shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-white">{c.content_type}:</strong> {c.topic}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              </HoloCard>

              {/* 4. Top 5 Services */}
              <HoloCard className="lg:col-span-6 h-full">
                <article className="rounded-2xl bg-space-glass/75 backdrop-blur-xl border border-cyber-cyan/20 p-6 flex flex-col gap-4 h-full">
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-dark-outline-variant/30 pb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-dark-primary">
                        4. Top 5 Services
                      </h3>
                      <p className="font-mono text-xs text-dark-outline">
                        Extracted on-site offerings vs. AI-inferred expansions
                      </p>
                    </div>
                    <div className="inline-flex gap-1 p-1 rounded-full bg-space-black/70 border border-dark-outline-variant/40">
                      {['All', 'Extracted', 'AI-Suggested'].map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setServiceFilter(f)}
                          className={`px-3 py-1 rounded-full font-mono text-xs transition-colors cursor-pointer ${
                            serviceFilter === f
                              ? 'bg-cyber-cyan/20 text-cyber-cyan'
                              : 'text-dark-outline hover:text-white'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </header>

                  <div className="flex flex-col gap-2.5 flex-1">
                    {filteredServices.map((svc, i) => {
                      const isExtracted = svc.source_type === 'extracted'
                      return (
                        <div
                          key={i}
                          className="p-3.5 rounded-xl bg-space-black/55 border border-dark-outline-variant/35 hover:border-cyber-cyan/40 transition-colors flex flex-col gap-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm text-white">
                              {svc.service_name}
                            </span>
                            <span
                              className={`font-mono text-[10px] px-2.5 py-0.5 rounded-full border uppercase shrink-0 ${
                                isExtracted
                                  ? 'bg-cyber-cyan/15 border-cyber-cyan/40 text-cyber-cyan'
                                  : 'bg-cyber-violet/20 border-cyber-violet/50 text-dark-secondary'
                              }`}
                            >
                              {isExtracted ? 'Extracted' : 'Inferred'}
                            </span>
                          </div>
                          <p className="text-xs text-dark-on-surface-variant">{svc.description}</p>
                          <div className="font-mono text-[11px] text-dark-outline">
                            {svc.target_industry} • {svc.target_customer}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </article>
              </HoloCard>
            </div>

            {/* ROW 3: 5. Target Audience */}
            <HoloCard>
              <article className="rounded-2xl bg-space-glass/75 backdrop-blur-xl border border-cyber-cyan/20 p-6 flex flex-col gap-5">
                <header className="flex items-center justify-between border-b border-dark-outline-variant/30 pb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-dark-primary">
                      5. Target Audience Identification
                    </h3>
                    <p className="font-mono text-xs text-dark-outline">
                      Customer personas, industries, pain points &amp; marketing segments
                    </p>
                  </div>
                  <Users className="w-6 h-6 text-cyber-cyan shrink-0" />
                </header>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-xl bg-space-black/60 border border-dark-outline-variant/40 p-4 space-y-2">
                    <span className="font-mono text-xs text-cyber-cyan uppercase">
                      Primary &amp; Secondary
                    </span>
                    <div className="text-sm text-white">
                      <strong>Primary:</strong>{' '}
                      {result.analysis.target_audience.primary_audience.join(', ')}
                    </div>
                    <div className="text-xs text-dark-on-surface-variant">
                      <strong>Secondary:</strong>{' '}
                      {result.analysis.target_audience.secondary_audience.join(', ')}
                    </div>
                  </div>

                  <div className="rounded-xl bg-space-black/60 border border-dark-outline-variant/40 p-4 space-y-2">
                    <span className="font-mono text-xs text-dark-secondary uppercase">
                      Industries &amp; Geo
                    </span>
                    <div className="text-sm text-white">
                      {result.analysis.target_audience.industry_segments.join(', ')}
                    </div>
                    <div className="font-mono text-xs text-dark-outline">
                      Types: {result.analysis.target_audience.business_types.join(', ')} • Geo:{' '}
                      {result.analysis.target_audience.geographic_focus || 'Global'}
                    </div>
                  </div>

                  <div className="rounded-xl bg-space-black/60 border border-dark-outline-variant/40 p-4 space-y-2">
                    <span className="font-mono text-xs text-vintage-gold uppercase">
                      Customer Challenges
                    </span>
                    <ul className="text-xs text-dark-on-surface-variant space-y-1 list-disc pl-4">
                      {result.analysis.target_audience.customer_needs_and_challenges
                        .slice(0, 3)
                        .map((need, i) => (
                          <li key={i}>{need}</li>
                        ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-space-black/60 border border-dark-outline-variant/40 p-4 space-y-2">
                    <span className="font-mono text-xs text-emerald-300 uppercase">
                      Marketing Segments
                    </span>
                    <ul className="text-xs text-dark-on-surface-variant space-y-1 list-disc pl-4">
                      {result.analysis.target_audience.recommended_marketing_segments
                        .slice(0, 3)
                        .map((seg, i) => (
                          <li key={i}>{seg}</li>
                        ))}
                    </ul>
                  </div>
                </div>
              </article>
            </HoloCard>
          </>
        ) : null}
      </motion.main>
    </section>
  )
}
