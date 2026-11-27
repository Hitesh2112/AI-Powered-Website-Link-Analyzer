import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const TUNNEL_MESSAGES = [
  'Pulling through event horizon • Resolving domain...',
  'Extracting brand signals & core services...',
  'Scanning live industry competitors...',
  'Synthesizing SEO blueprint & audience personas...',
]

/**
 * Steerable Three.js 3D Cylindrical Time-Travel Tunnel with Entry Suction Surge
 */
function TunnelScene({ accelerating, warpBoost, mouseRef }) {
  const lettersGroupRef = useRef()
  const coreRef = useRef()
  const speedRef = useRef(0.92) // High entry suction velocity
  const fovRef = useRef(114)    // Wide entry FOV that settles into 72deg

  const curve = useMemo(() => {
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-4.5, 1.2, -18),
      new THREE.Vector3(4.5, -1.0, -38),
      new THREE.Vector3(0, 0, -60),
      new THREE.Vector3(0, 0, -90),
    ])
  }, [])

  const tubeGeometry = useMemo(() => {
    return new THREE.TubeGeometry(curve, 140, 3.2, 24, false)
  }, [curve])

  const titleTexture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 256
    const ctx = c.getContext('2d')
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.font = 'bold 74px "Cinzel Decorative", Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = '#00E5FF'
    ctx.shadowBlur = 24
    ctx.fillStyle = '#C3F5FF'
    ctx.fillText('LINK ANALYZER', c.width / 2, c.height / 2)
    const tex = new THREE.CanvasTexture(c)
    tex.needsUpdate = true
    return tex
  }, [])

  const starParticles = useMemo(() => {
    const count = 480
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const t = Math.random()
      const pt = curve.getPointAt(t)
      const angle = Math.random() * Math.PI * 2
      const radius = 0.8 + Math.random() * 2.1
      positions[i * 3] = pt.x + Math.cos(angle) * radius
      positions[i * 3 + 1] = pt.y + Math.sin(angle) * radius
      positions[i * 3 + 2] = pt.z
    }
    return positions
  }, [curve])

  useFrame(({ camera, clock }, delta) => {
    const elapsed = clock.getElapsedTime()
    // Entry suction surge for first 0.7s, then settle or accelerate on warp
    const isEntering = elapsed < 0.7
    const targetSpeed = accelerating ? 0.85 : warpBoost ? 0.56 : isEntering ? 0.88 : 0.25
    const targetFov = accelerating ? 98 : warpBoost ? 86 : isEntering ? 105 : 72

    speedRef.current += (targetSpeed - speedRef.current) * Math.min(1, delta * 4.2)
    fovRef.current += (targetFov - fovRef.current) * Math.min(1, delta * 4.5)
    if (Math.abs(camera.fov - fovRef.current) > 0.1) {
      camera.fov = fovRef.current
      camera.updateProjectionMatrix()
    }

    const t = (elapsed * speedRef.current) % 0.82
    const pos = curve.getPointAt(t)
    const lookAtPos = curve.getPointAt(Math.min(0.99, t + 0.06))

    const mx = mouseRef.current?.nx || 0
    const my = mouseRef.current?.ny || 0
    camera.position.set(pos.x + mx * 0.45, pos.y - my * 0.35, pos.z)
    camera.lookAt(lookAtPos.x + mx * 0.8, lookAtPos.y - my * 0.5, lookAtPos.z)

    if (lettersGroupRef.current) {
      const ahead = curve.getPointAt(Math.min(0.99, t + 0.08))
      lettersGroupRef.current.position.copy(ahead)
      lettersGroupRef.current.lookAt(camera.position)
      lettersGroupRef.current.rotation.z = Math.sin(elapsed * 3) * 0.12
    }

    if (coreRef.current) {
      coreRef.current.rotation.x += 0.04
      coreRef.current.rotation.y += 0.06
    }
  })

  return (
    <>
      <color attach="background" args={['#070B14']} />
      <fog attach="fog" args={['#070B14', 4, 34]} />
      <ambientLight intensity={0.85} />
      <pointLight position={[0, 0, -10]} intensity={3} color="#00E5FF" />

      <mesh geometry={tubeGeometry}>
        <meshBasicMaterial color="#00E5FF" wireframe transparent opacity={0.44} side={THREE.BackSide} />
      </mesh>

      <mesh geometry={tubeGeometry} scale={[0.96, 0.96, 1]}>
        <meshBasicMaterial color="#8455EF" wireframe transparent opacity={0.26} side={THREE.BackSide} />
      </mesh>

      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={starParticles.length / 3}
            array={starParticles}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial size={0.095} color="#C3F5FF" transparent opacity={0.92} />
      </points>

      <group ref={lettersGroupRef}>
        <sprite position={[0, 0.55, 0]} scale={[3.4, 0.85, 1]}>
          <spriteMaterial map={titleTexture} transparent opacity={0.96} />
        </sprite>
        <mesh ref={coreRef} position={[0, -0.35, 0]}>
          <octahedronGeometry args={[0.35, 1]} />
          <meshStandardMaterial color="#00E5FF" emissive="#8455EF" emissiveIntensity={1.6} wireframe />
        </mesh>
      </group>
    </>
  )
}

export default function TimeTunnel3D({ accelerating = false, domain = '', canSkip = false, onSkip }) {
  const [warpBoost, setWarpBoost] = useState(false)
  const [step, setStep] = useState(0)
  const mouseRef = useRef({ nx: 0, ny: 0 })

  useEffect(() => {
    const interval = setInterval(() => {
      setStep((s) => (s + 1) % TUNNEL_MESSAGES.length)
    }, 850)
    return () => clearInterval(interval)
  }, [])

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

  return (
    <section
      onMouseDown={() => setWarpBoost(true)}
      onMouseUp={() => setWarpBoost(false)}
      onMouseLeave={() => setWarpBoost(false)}
      className="fixed inset-0 w-screen h-screen z-30 bg-[#070B14] select-none cursor-crosshair overflow-hidden"
    >
      <Canvas
        style={{ width: '100vw', height: '100vh', display: 'block' }}
        camera={{ fov: 114, near: 0.1, far: 120 }}
      >
        <TunnelScene accelerating={accelerating} warpBoost={warpBoost} mouseRef={mouseRef} />
      </Canvas>

      <div className="fixed top-8 inset-x-0 flex justify-center pointer-events-none z-40 px-4">
        <div className="flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-space-glass/80 backdrop-blur-md border border-cyber-cyan/30">
          <span className="w-2 h-2 rounded-full bg-cyber-cyan animate-pulse" />
          <span className="font-mono text-xs text-cyber-cyan uppercase tracking-wider">
            HYPERSPACE TRANSIT // {domain || 'TARGET'}{' '}
            {warpBoost || accelerating ? '• WARP BOOST' : '• MOVE MOUSE TO STEER'}
          </span>
        </div>
      </div>

      <div className="fixed bottom-10 inset-x-0 flex flex-col items-center gap-3 z-40 px-4">
        <div className="px-6 py-2 rounded-full bg-space-glass/80 backdrop-blur-md border border-cyber-violet/40">
          <span className="font-mono text-xs sm:text-sm text-dark-primary">
            {TUNNEL_MESSAGES[step]}
          </span>
        </div>
        <div className="flex items-center gap-5">
          <span className="font-mono text-xs text-dark-outline">Hold click for Warp Boost</span>
          {canSkip && onSkip && (
            <button
              type="button"
              onClick={onSkip}
              className="font-mono text-xs text-cyber-cyan hover:underline underline-offset-4 cursor-pointer"
            >
              Accelerate to Report &rarr;
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
