import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useEcoMode } from '../utils/ecoMode'

// Decorative 3D scenes (three.js, no network): the dashboard house and the login-screen bolt.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

function boltGeometry(depth = 0.28) {
  const pts = [[0.15, 1], [-0.5, -0.1], [-0.05, -0.1], [-0.2, -1], [0.5, 0.15], [0.08, 0.15], [0.4, 1]]
  const s = new THREE.Shape()
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3 })
  g.translate(0, 0, -depth / 2)
  return g
}

function Bolt({ position, scale = 1, speed = 0.9 }) {
  const r = useRef()
  const geo = useMemo(() => boltGeometry(), [])
  useFrame((s) => {
    const t = s.clock.elapsedTime
    r.current.rotation.y = t * speed
    r.current.position.y = position[1] + Math.sin(t * 1.8) * 0.12 * scale
  })
  return (
    <mesh ref={r} geometry={geo} position={position} scale={scale}>
      <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.1} metalness={0.5} roughness={0.25} />
    </mesh>
  )
}

function Dust({ count = 40, spread = 5 }) {
  const ref = useRef()
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ x: Math.sin(i * 12.9898) * spread, y: Math.abs(Math.sin(i * 78.233)) * 4, z: Math.cos(i * 37.719) * spread * 0.6, sp: 0.15 + Math.abs(Math.sin(i * 4.1)) * 0.3 })), [count, spread])
  const pos = useMemo(() => new Float32Array(count * 3), [count])
  useFrame((s) => {
    const t = s.clock.elapsedTime
    seeds.forEach((b, i) => { pos[i * 3] = b.x + Math.sin(t * b.sp + i) * 0.3; pos[i * 3 + 1] = (b.y + t * b.sp) % 4.5; pos[i * 3 + 2] = b.z })
    ref.current.geometry.attributes.position.needsUpdate = true
  })
  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[pos, 3]} /></bufferGeometry>
      <pointsMaterial color="#fde68a" size={0.08} sizeAttenuation transparent opacity={0.85} depthWrite={false} />
    </points>
  )
}

function Orbs({ n = 6, radius = 3.2, color = '#fbbf24' }) {
  const g = useRef()
  useFrame((_, dt) => { g.current.rotation.y += dt * 0.5 })
  return (
    <group ref={g}>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[Math.cos((i / n) * Math.PI * 2) * radius, 0.8 + Math.sin(i * 1.9) * 0.9, Math.sin((i / n) * Math.PI * 2) * radius]}>
          <sphereGeometry args={[0.11, 16, 16]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.8} />
        </mesh>
      ))}
    </group>
  )
}

function Parallax({ children, strength = 0.5 }) {
  const g = useRef()
  useFrame((s) => {
    g.current.rotation.y = THREE.MathUtils.lerp(g.current.rotation.y, s.pointer.x * strength + Math.sin(s.clock.elapsedTime * 0.4) * 0.25, 0.05)
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, -s.pointer.y * 0.12, 0.05)
  })
  return <group ref={g}>{children}</group>
}

/* ------------------------------------------------------------ dashboard house */

function Window({ position, rotation = [0, 0, 0], lit, delay }) {
  const m = useRef()
  useFrame((s) => {
    const on = lit && s.clock.elapsedTime > delay
    m.current.material.emissiveIntensity = THREE.MathUtils.lerp(m.current.material.emissiveIntensity, on ? 1.5 + Math.sin(s.clock.elapsedTime * 2 + delay) * 0.12 : 0.02, 0.08)
  })
  return <mesh ref={m} position={position} rotation={rotation}><boxGeometry args={[0.5, 0.45, 0.06]} /><meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.02} /></mesh>
}

function House({ level, color }) {
  const roof = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-1.45, 0); s.lineTo(1.45, 0); s.lineTo(0, 1); s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 2.1, bevelEnabled: false })
    g.translate(0, 0, -1.05)
    return g
  }, [])
  const lit = Math.max(1, Math.ceil(clamp(level) * 5))
  const wins = [
    { p: [-0.75, 0.95, 0.93] }, { p: [0.75, 0.95, 0.93] },
    { p: [1.23, 0.95, 0.35], r: [0, Math.PI / 2, 0] }, { p: [1.23, 0.95, -0.4], r: [0, Math.PI / 2, 0] },
    { p: [-1.23, 0.95, 0], r: [0, Math.PI / 2, 0] },
  ]
  const ring = useRef(), light = useRef()
  useFrame((s) => {
    const k = (s.clock.elapsedTime % 2) / 2
    ring.current.scale.setScalar(1 + k * 0.5); ring.current.material.opacity = 0.65 * (1 - k)
    light.current.intensity = 6 + clamp(level) * 18
  })
  return (
    <group position={[0, 0, 0]}>
      <mesh position={[0, 0.75, 0]}><boxGeometry args={[2.4, 1.5, 1.85]} /><meshStandardMaterial color="#e9f5f3" roughness={0.55} /></mesh>
      <mesh geometry={roof} position={[0, 1.5, 0]} scale={[1, 0.9, 1]}><meshStandardMaterial color="#0f766e" roughness={0.4} metalness={0.15} /></mesh>
      <mesh position={[0.75, 2.05, -0.3]}><boxGeometry args={[0.3, 0.6, 0.3]} /><meshStandardMaterial color="#7a8f8d" /></mesh>
      <mesh position={[0, 0.45, 0.94]}><boxGeometry args={[0.5, 0.9, 0.06]} /><meshStandardMaterial color="#f5a524" /></mesh>
      {wins.map((w, i) => <Window key={i} position={w.p} rotation={w.r} lit={i < lit} delay={0.6 + i * 0.35} />)}
      <pointLight ref={light} position={[0, 1, 0.3]} color="#ffb020" distance={7} />
      <mesh ref={ring} position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[2.5, 2.7, 64]} /><meshBasicMaterial color={color} transparent opacity={0.6} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.015, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[2.5, 64]} /><meshStandardMaterial color="#0c4a45" transparent opacity={0.6} /></mesh>
    </group>
  )
}

/** level: 0..1+ (how much of the goal is used). over: whether the goal is exceeded. */
export default function HeroScene({ level = 0.6, over = false }) {
  const eco = useEcoMode()
  if (eco) return null
  const color = over ? '#fb923c' : '#34d399'
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 3.2, 8.4], fov: 38 }} gl={{ antialias: true, alpha: true }} onCreated={({ camera }) => camera.lookAt(0, 1.5, 0)}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[4, 6, 5]} intensity={2} />
      <pointLight position={[-4, 3, 2]} color="#2dd4bf" intensity={25} />
      <Parallax>
        <House level={level} color={color} />
        <Bolt position={[0, 3.5, 0]} scale={0.7} />
        <Orbs />
        <Dust />
      </Parallax>
    </Canvas>
  )
}

/* -------------------------------------------------------------- login panel */

function Ring({ r, tilt, speed, color }) {
  const g = useRef()
  useFrame((_, dt) => { g.current.rotation.z += dt * speed })
  return <group rotation={tilt}><mesh ref={g}><torusGeometry args={[r, 0.025, 12, 100]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} transparent opacity={0.5} /></mesh></group>
}

export function AuthScene3D() {
  const eco = useEcoMode()
  if (eco) return null
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 9], fov: 40 }} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 5, 6]} intensity={2.2} />
      <pointLight position={[-4, -2, 3]} color="#f5a524" intensity={50} />
      <Parallax strength={0.7}>
        <group position={[1.3, -2.1, -1]}>
          <Bolt position={[0, 0, 0]} scale={1.15} speed={0.6} />
          <Ring r={1.7} tilt={[1.2, 0.3, 0]} speed={0.4} color="#2dd4bf" />
          <Ring r={2.2} tilt={[0.4, 0.9, 0.2]} speed={-0.3} color="#fbbf24" />
          <Ring r={2.7} tilt={[1.4, -0.5, 0.4]} speed={0.2} color="#7dd3c8" />
          <Orbs n={6} radius={2.5} />
        </group>
        <Dust count={50} spread={6} />
      </Parallax>
    </Canvas>
  )
}
