import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useEcoMode, setEco } from '../../utils/ecoMode'

// A floating 3D island: the forest you would need to absorb your CO2, a smoke cloud that grows with usage,
// plus a wind turbine and solar panels. Drawn in the browser with three.js (no network).

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (t) => 1 - (1 - t) ** 3

function labelTexture(text, sub) {
  const c = document.createElement('canvas')
  c.width = 512; c.height = sub ? 192 : 128
  const x = c.getContext('2d')
  x.textAlign = 'center'; x.textBaseline = 'middle'
  x.shadowColor = 'rgba(255,255,255,.9)'; x.shadowBlur = 8
  x.fillStyle = '#0b4a45'; x.font = '800 60px Inter, Arial, sans-serif'
  x.fillText(text, 256, sub ? 56 : 68)
  if (sub) { x.fillStyle = '#b45309'; x.font = '700 46px Inter, Arial, sans-serif'; x.fillText(sub, 256, 138) }
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  return t
}

function Label({ text, sub, position, width = 2.4 }) {
  const tex = useMemo(() => labelTexture(text, sub), [text, sub])
  return <sprite position={position} scale={[width, width * (sub ? 0.375 : 0.25), 1]} renderOrder={5}><spriteMaterial map={tex} transparent depthWrite={false} depthTest={false} /></sprite>
}

function Tree({ position, delay, ghost, scale = 1 }) {
  const g = useRef()
  const mats = useMemo(() => ({
    leaf: new THREE.MeshStandardMaterial({ color: ghost ? '#c7f0d4' : '#2f9e5b', roughness: 0.7, transparent: ghost, opacity: ghost ? 0.35 : 1 }),
    leaf2: new THREE.MeshStandardMaterial({ color: ghost ? '#d9f7e2' : '#3fbf72', roughness: 0.7, transparent: ghost, opacity: ghost ? 0.35 : 1 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#8a5a3b', roughness: 0.9, transparent: ghost, opacity: ghost ? 0.35 : 1 }),
  }), [ghost])
  useFrame((s) => {
    const t = s.clock.elapsedTime
    const p = ease(clamp((t - delay) / 0.9))
    const k = p * (1 + 0.18 * Math.sin(p * Math.PI))
    g.current.scale.setScalar(Math.max(0.001, k) * scale)
    g.current.rotation.z = Math.sin(t * 1.2 + position[0] * 3) * 0.035 * p // gentle sway in the wind
    if (ghost) mats.leaf.opacity = mats.leaf2.opacity = 0.22 + Math.sin(t * 2 + delay) * 0.08
  })
  return (
    <group ref={g} position={position}>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.05, 0.07, 0.4, 8]} /><primitive object={mats.trunk} attach="material" /></mesh>
      <mesh position={[0, 0.6, 0]}><coneGeometry args={[0.28, 0.6, 8]} /><primitive object={mats.leaf} attach="material" /></mesh>
      <mesh position={[0, 0.98, 0]}><coneGeometry args={[0.2, 0.5, 8]} /><primitive object={mats.leaf2} attach="material" /></mesh>
    </group>
  )
}

function Turbine({ position }) {
  const r = useRef()
  useFrame((_, dt) => { r.current.rotation.z -= dt * 1.6 })
  return (
    <group position={position}>
      <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.04, 0.08, 1.8, 10]} /><meshStandardMaterial color="#f4f7f7" /></mesh>
      <group position={[0, 1.8, 0.08]}>
        <mesh><sphereGeometry args={[0.1, 12, 12]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
        <group ref={r}>
          {[0, 1, 2].map((i) => <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]}><mesh position={[0, 0.5, 0]}><boxGeometry args={[0.08, 0.95, 0.02]} /><meshStandardMaterial color="#ffffff" /></mesh></group>)}
        </group>
      </group>
    </group>
  )
}

function Solar({ position }) {
  return (
    <group position={position} rotation={[0, 0, 0]}>
      {[-0.55, 0, 0.55].map((x) => (
        <group key={x} position={[x, 0.3, 0]} rotation={[-0.75, 0, 0]}>
          <mesh><boxGeometry args={[0.5, 0.05, 0.8]} /><meshStandardMaterial color="#1e4fa8" metalness={0.6} roughness={0.2} emissive="#1d4ed8" emissiveIntensity={0.15} /></mesh>
        </group>
      ))}
    </group>
  )
}

function Factory({ position, level }) {
  const puffs = useRef([])
  const seeds = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ off: i / 9, sp: 0.35 + (i % 3) * 0.08, dx: Math.sin(i * 2.3) * 0.25 })), [])
  useFrame((s) => {
    const t = s.clock.elapsedTime
    puffs.current.forEach((m, i) => {
      if (!m) return
      const sd = seeds[i]
      const k = (t * sd.sp + sd.off) % 1
      m.position.set(sd.dx * k * 2, k * 2.1, 0.0)
      const sc = (0.12 + k * 0.45) * (0.35 + level * 0.9)
      m.scale.setScalar(Math.max(0.001, sc))
      m.material.opacity = (1 - k) * 0.75 * clamp(level * 1.2 + 0.1)
    })
  })
  const tone = level > 0.7 ? '#6b7280' : '#94a3b8'
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]}><boxGeometry args={[0.9, 0.5, 0.6]} /><meshStandardMaterial color="#c7d2d0" /></mesh>
      <mesh position={[0.25, 0.7, 0]}><cylinderGeometry args={[0.1, 0.13, 0.55, 12]} /><meshStandardMaterial color="#8a9795" /></mesh>
      <group position={[0.25, 1.0, 0]}>
        {seeds.map((_, i) => <mesh key={i} ref={(m) => (puffs.current[i] = m)}><sphereGeometry args={[1, 12, 12]} /><meshStandardMaterial color={tone} transparent opacity={0.6} depthWrite={false} /></mesh>)}
      </group>
    </group>
  )
}

function Sun() {
  const g = useRef()
  useFrame((s) => { const t = s.clock.elapsedTime; g.current.scale.setScalar(1 + Math.sin(t * 1.5) * 0.04); g.current.position.y = 4.4 + Math.sin(t * 0.5) * 0.12 })
  return (
    <group ref={g} position={[3.6, 4.4, -3.4]}>
      <mesh><sphereGeometry args={[0.55, 24, 24]} /><meshBasicMaterial color="#fde047" /></mesh>
      <mesh><sphereGeometry args={[0.85, 24, 24]} /><meshBasicMaterial color="#fef08a" transparent opacity={0.25} /></mesh>
    </group>
  )
}

function Cloud({ y, z, speed, off }) {
  const g = useRef()
  useFrame((s) => { g.current.position.x = ((s.clock.elapsedTime * speed + off) % 10) - 5 })
  return (
    <group ref={g} position={[0, y, z]}>
      {[[0, 0, 0.42], [0.4, -0.05, 0.32], [-0.4, -0.05, 0.3], [0.1, 0.18, 0.3]].map(([x, yy, r], i) => <mesh key={i} position={[x, yy, 0]}><sphereGeometry args={[r, 14, 14]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.92} /></mesh>)}
    </group>
  )
}

function Island({ needed, ghost, level, kgText }) {
  const g = useRef()
  const total = Math.min(40, needed + ghost)
  const spots = useMemo(() => {
    const out = []
    let i = 0
    while (out.length < 40 && i < 400) {
      const r = 0.9 + Math.sqrt(i / 300) * 2.15
      const a = i * 2.39996
      const p = [Math.cos(a) * r, 0.4, Math.sin(a) * r]
      const farFrom = (q, d) => Math.hypot(p[0] - q[0], p[2] - q[2]) > d
      if (farFrom([-1.9, 0, -0.6], 1.0) && farFrom([2.0, 0, -1.4], 0.55) && farFrom([1.6, 0, 1.9], 1.0)) out.push(p)
      i++
    }
    return out
  }, [])
  useFrame((s) => { g.current.position.y = Math.sin(s.clock.elapsedTime * 0.9) * 0.09; g.current.rotation.y += 0.0015 })
  return (
    <group ref={g}>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[3.4, 3.4, 0.4, 56]} /><meshStandardMaterial color="#58c27d" roughness={0.8} /></mesh>
      <mesh position={[0, -0.95, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[3.4, 2.2, 48]} /><meshStandardMaterial color="#8d6748" roughness={0.95} /></mesh>
      <Factory position={[-1.9, 0.4, -0.6]} level={level} />
      <Turbine position={[2.0, 0.4, -1.4]} />
      <Solar position={[1.6, 0.4, 1.9]} />
      {spots.slice(0, total).map((p, i) => <Tree key={i} position={p} delay={0.4 + i * 0.07} ghost={i >= needed} scale={0.85 + ((i * 37) % 10) / 40} />)}
      <Label text={`${needed} tree${needed === 1 ? '' : 's'} needed`} sub={kgText} position={[0, 3.4, 0]} width={3} />
    </group>
  )
}

function Parallax({ children }) {
  const g = useRef()
  useFrame((s) => {
    g.current.rotation.y = THREE.MathUtils.lerp(g.current.rotation.y, s.pointer.x * 0.55, 0.05)
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, -s.pointer.y * 0.1, 0.05)
  })
  return <group ref={g}>{children}</group>
}

export function EcoPlaceholder({ message = '3D view is paused' }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-emerald-50 to-brand-50 p-6 text-center">
      <span className="text-4xl">🌱</span>
      <p className="text-sm font-semibold text-brand-800">Eco mode is on</p>
      <p className="max-w-xs text-xs text-muted">{message} to save battery and power. Turn Eco mode off to see the animation.</p>
      <button onClick={() => setEco(false)} className="mt-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700">Turn off Eco mode</button>
    </div>
  )
}

/** needed: trees still needed, ghost: trees you no longer need (after your reduction), level: 0..1 smoke. */
export default function EcoWorld({ needed = 10, ghost = 0, level = 1, kgText = '' }) {
  const eco = useEcoMode()
  if (eco) return <EcoPlaceholder message="The 3D island is paused" />
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 4.6, 9], fov: 38 }} gl={{ antialias: true, alpha: true }} onCreated={({ camera }) => camera.lookAt(0, 0.9, 0)}>
      <ambientLight intensity={1.1} />
      <directionalLight position={[4, 7, 3]} intensity={2.4} />
      <hemisphereLight args={['#bfe8ff', '#6fb98a', 0.6]} />
      <Parallax>
        <Island needed={needed} ghost={ghost} level={level} kgText={kgText} />
        <Sun />
        <Cloud y={3.6} z={-2.5} speed={0.12} off={1} />
        <Cloud y={2.9} z={2.8} speed={0.08} off={6} />
      </Parallax>
    </Canvas>
  )
}
