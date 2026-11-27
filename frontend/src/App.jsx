import React, { useEffect, useState, useCallback, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import VintageStage from './components/VintageStage'
import ParticleCanvas from './components/ParticleCanvas'
import TimeTunnel3D from './components/TimeTunnel3D'
import FuturisticDashboard from './components/FuturisticDashboard'

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

export default function App() {
  // Stages: 'reveal' -> 'ready' -> 'storm' -> 'shatter' -> 'portal' -> 'tunnel' -> 'warp_exit' -> 'futuristic'
  const [stage, setStage] = useState('reveal')
  const [url, setUrl] = useState('https://stripe.com')
  const [errorMsg, setErrorMsg] = useState('')
  const [buttonRect, setButtonRect] = useState(null)
  const [apiResult, setApiResult] = useState(null)
  const [apiError, setApiError] = useState(null)
  const [apiSettled, setApiSettled] = useState(false)
  const [showRawJson, setShowRawJson] = useState(false)
  const skipResolverRef = useRef(null)

  useEffect(() => {
    if (stage === 'reveal') {
      const timer = setTimeout(() => setStage('ready'), 1950)
      return () => clearTimeout(timer)
    }
  }, [stage])

  const handleStart = useCallback(async () => {
    const trimmed = url.trim()
    if (!trimmed) {
      setErrorMsg('Please enter a valid website URL (e.g., https://stripe.com)')
      return
    }
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    setErrorMsg('')
    setApiResult(null)
    setApiError(null)
    setApiSettled(false)

    setStage('storm')

    const apiPromise = fetch(`${API_BASE}/link-analysis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: normalized }),
    })
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw data
        return data
      })
      .catch((err) => ({ __isError: true, payload: err }))
      .finally(() => setApiSettled(true))

    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    await wait(650)  // Storm clouds & dual lightning bolts
    setStage('shatter')
    await wait(680)  // Button & screen pixels shatter & fall
    setStage('portal')
    await wait(1200) // Black-hole portal sucks letters, URL box, pixels & user camera in
    setStage('tunnel')

    const minTunnelWait = new Promise((resolve) => {
      const t = setTimeout(resolve, 2100)
      skipResolverRef.current = () => {
        clearTimeout(t)
        resolve()
      }
    })

    const [response] = await Promise.all([apiPromise, minTunnelWait])
    skipResolverRef.current = null

    if (response && response.__isError) {
      setApiError(
        response.payload?.error
          ? response.payload
          : { error: 'NETWORK_ERROR', message: 'Could not reach the Link Analysis API server.' }
      )
    } else {
      setApiResult(response)
    }

    setStage('warp_exit')
    await wait(440)
    setStage('futuristic')
  }, [url])

  const handleSkipTunnel = useCallback(() => {
    if (apiSettled && skipResolverRef.current) {
      skipResolverRef.current()
    }
  }, [apiSettled])

  const handleReset = useCallback(() => {
    setApiResult(null)
    setApiError(null)
    setApiSettled(false)
    setStage('reveal')
  }, [])

  const showVintage = stage !== 'tunnel' && stage !== 'warp_exit' && stage !== 'futuristic'
  const showTunnel = stage === 'tunnel' || stage === 'warp_exit'
  const domainPreview = url.replace(/^https?:\/\//i, '').replace(/\/.*$/, '')

  return (
    <div className="relative min-h-screen w-full bg-[#070B14] overflow-x-hidden">
      <AnimatePresence mode="sync">
        {showVintage && (
          <motion.div
            key="vintage-layer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 2.35, rotate: 8 }}
            transition={{ duration: 0.72, ease: [0.65, 0, 0.35, 1] }}
            className="relative z-10 origin-center"
          >
            <VintageStage
              stage={stage}
              url={url}
              setUrl={setUrl}
              errorMsg={errorMsg}
              showRawJson={showRawJson}
              setShowRawJson={setShowRawJson}
              onStart={handleStart}
              onButtonRectChange={setButtonRect}
            />
            <ParticleCanvas stage={stage} buttonRect={buttonRect} />
          </motion.div>
        )}

        {showTunnel && (
          <motion.div
            key="tunnel-layer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: 'easeInOut' }}
            className="fixed inset-0 w-screen h-screen z-30"
          >
            <TimeTunnel3D
              accelerating={stage === 'warp_exit'}
              domain={domainPreview}
              canSkip={apiSettled}
              onSkip={handleSkipTunnel}
            />
          </motion.div>
        )}

        {stage === 'futuristic' && (
          <motion.div
            key="futuristic-layer"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-20"
          >
            <FuturisticDashboard
              result={apiResult}
              error={apiError}
              submittedUrl={url}
              showRawJson={showRawJson}
              onReset={handleReset}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hyperspace Warp Flash Bridge */}
      <AnimatePresence>
        {stage === 'warp_exit' && (
          <motion.div
            key="warp-flash"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.95 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: 'easeInOut' }}
            className="fixed inset-0 z-50 pointer-events-none bg-[radial-gradient(circle_at_center,#C3F5FF_0%,#00E5FF_40%,#070B14_100%)]"
          />
        )}
      </AnimatePresence>
    </div>
  )
}
