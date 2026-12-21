import { useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '../../i18n'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { billParts } from './data'
import { inr, monthLabel, num } from '../../utils/format'
import { useEcoMode } from '../../utils/ecoMode'
import { EcoPlaceholder } from '../eco/EcoWorld'

// All scenes are drawn in the browser with three.js (no network, no API). Text is drawn onto canvas textures.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (t) => 1 - (1 - t) ** 3
const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#6250d6', '#e87ba4']

/* -------------------------------------------------------------- labels */

function labelTexture(text, { sub, color = '#ffffff', subColor = '#fde68a', size = 64 } = {}) {
  const w = 512, h = sub ? 192 : 128
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const x = c.getContext('2d')
  x.textAlign = 'center'; x.textBaseline = 'middle'
  x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 10
  x.fillStyle = color
  x.font = `700 ${sub ? Math.min(size, 56) : size}px Inter, Arial, sans-serif`
  x.fillText(text, w / 2, sub ? 52 : h / 2 + 4)
  if (sub) { x.fillStyle = subColor; x.font = '800 68px Inter, Arial, sans-serif'; x.fillText(sub, w / 2, 134) }
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  return t
}

function Label3D({ text, sub, position, width = 1.6, color = '#ffffff', subColor, size = 64, onTop = false }) {
  const tex = useMemo(() => labelTexture(text, { sub, color, subColor, size }), [text, sub, color, subColor, size])
  const ratio = sub ? 192 / 512 : 128 / 512
  return <sprite position={position} scale={[width, width * ratio, 1]} renderOrder={onTop ? 10 : 0}><spriteMaterial map={tex} transparent depthWrite={false} depthTest={!onTop} /></sprite>
}

/* --------------------------------------------------------------- stage */

/** Group that gently follows the pointer and idles with a slow sway. */
function Rig({ children }) {
  const g = useRef()
  useFrame((s) => {
    const t = s.clock.elapsedTime
    g.current.rotation.y = THREE.MathUtils.lerp(g.current.rotation.y, s.pointer.x * 0.7 + Math.sin(t * 0.35) * 0.18, 0.06)
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, -s.pointer.y * 0.18, 0.06)
  })
  return <group ref={g}>{children}</group>
}

/** Keeps the whole scene in view whatever the shape of the panel. */
function Fit({ base, width, lookY }) {
  const { camera, size } = useThree()
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height)
    const vf = THREE.MathUtils.degToRad(camera.fov)
    const need = (width / 2) / (Math.tan(vf / 2) * aspect)
    const v = new THREE.Vector3(...base)
    const dist = Math.max(v.length(), need * 1.08)
    v.normalize().multiplyScalar(dist)
    camera.position.copy(v)
    camera.lookAt(0, lookY, 0)
    camera.updateProjectionMatrix()
  }, [camera, size, base, width, lookY])
  return null
}

/** Floating glowing dust that drifts upwards for a lively background. */
function Sparkles({ count = 46 }) {
  const ref = useRef()
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ x: Math.sin(i * 12.9898) * 5.5, y: Math.abs(Math.sin(i * 78.233)) * 4.5, z: Math.cos(i * 37.719) * 4.5, sp: 0.15 + Math.abs(Math.sin(i * 4.1)) * 0.35 })), [count])
  const positions = useMemo(() => new Float32Array(count * 3), [count])
  useFrame((s) => {
    const t = s.clock.elapsedTime
    seeds.forEach((b, i) => {
      positions[i * 3] = b.x + Math.sin(t * b.sp + i) * 0.35
      positions[i * 3 + 1] = (b.y + t * b.sp) % 4.8 + 0.1
      positions[i * 3 + 2] = b.z
    })
    ref.current.geometry.attributes.position.needsUpdate = true
  })
  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
      <pointsMaterial color="#fde68a" size={0.075} sizeAttenuation transparent opacity={0.85} depthWrite={false} />
    </points>
  )
}

function Stage({ children, camera = [0, 2.6, 8], width = 8, lookY = 1.1 }) {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: camera, fov: 40 }} gl={{ antialias: true, alpha: true }}>
      <Fit base={camera} width={width} lookY={lookY} />
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 7, 5]} intensity={2.2} />
      <pointLight position={[-5, 3, -2]} color="#f5a524" intensity={40} />
      <pointLight position={[5, 2, 3]} color="#2dd4bf" intensity={25} />
      <Rig>
        <gridHelper args={[14, 14, '#2a8f86', '#165751']} position={[0, 0.001, 0]} />
        <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[7, 64]} /><meshStandardMaterial color="#0e4a45" transparent opacity={0.55} /></mesh>
        <Sparkles />
        {children}
      </Rig>
    </Canvas>
  )
}

/* ------------------------------------------------------------------ bars */

function Star({ position }) {
  const r = useRef()
  useFrame((s) => { r.current.rotation.y = s.clock.elapsedTime * 2; r.current.position.y = position[1] + Math.sin(s.clock.elapsedTime * 3) * 0.08 })
  return <mesh ref={r} position={position}><octahedronGeometry args={[0.2]} /><meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.6} metalness={0.4} roughness={0.2} /></mesh>
}

function PulseRing({ w }) {
  const r = useRef()
  useFrame((s) => { const k = (s.clock.elapsedTime % 1.6) / 1.6; r.current.scale.setScalar(1 + k * 0.9); r.current.material.opacity = 0.7 * (1 - k) })
  return <mesh ref={r} position={[0, 0.03, 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[w * 0.8, w * 0.9, 40]} /><meshBasicMaterial color="#fbbf24" transparent opacity={0.7} side={THREE.DoubleSide} /></mesh>
}

function Bar3D({ i, x, h, color, delay, label, value, w = 0.62, active, setActive, peak, latest }) {
  const g = useRef()
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.15, emissive: color, emissiveIntensity: 0 }), [color])
  const on = active === i
  useFrame((s) => {
    const p = ease(clamp((s.clock.elapsedTime - delay) / 1.1))
    g.current.scale.y = Math.max(0.001, p)
    const k = THREE.MathUtils.lerp(g.current.scale.x, on ? 1.18 : 1, 0.2)
    g.current.scale.x = k; g.current.scale.z = k
    mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, on ? 0.55 : 0, 0.2)
  })
  return (
    <group position={[x, 0, 0]}>
      <group ref={g} onPointerOver={(e) => { e.stopPropagation(); setActive(i) }} onPointerOut={() => setActive(null)}>
        <mesh position={[0, h / 2, 0]}><boxGeometry args={[w, h, w]} /><primitive object={mat} attach="material" /></mesh>
        <mesh position={[0, h + 0.02, 0]}><boxGeometry args={[w * 1.02, 0.04, w * 1.02]} /><meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.25} /></mesh>
      </group>
      {peak && <Star position={[0, h + 1.15, 0]} />}
      {latest && <PulseRing w={w} />}
      <Label3D text={label} position={[0, 0.2, w / 2 + 0.45]} width={1.0} size={70} color="#d9fffa" onTop />
      {value && <FloatingValue h={h} delay={delay} text={value} bump={peak ? 0.3 : 0} />}
    </group>
  )
}
function FloatingValue({ h, delay, text, bump }) {
  const r = useRef()
  useFrame((s) => { const p = ease(clamp((s.clock.elapsedTime - delay) / 1.1)); r.current.position.y = h * p + 0.4 + bump * p; r.current.material.opacity = p })
  const tex = useMemo(() => labelTexture(text, { size: 76 }), [text])
  return <sprite ref={r} scale={[1.15, 0.29, 1]}><spriteMaterial map={tex} transparent depthWrite={false} /></sprite>
}

function BarsScene({ bars, avg, avgText, active, setActive }) {
  const max = Math.max(...bars.map((b) => b.value), avg || 0, 1)
  const peakIdx = bars.findIndex((b) => b.value === Math.max(...bars.map((x) => x.value)))
  const H = 3.2
  const step = Math.min(0.95, 7.4 / bars.length)
  const x0 = -((bars.length - 1) * step) / 2
  return (
    <Stage camera={[0, 2.8, 8.4]} width={bars.length * step + 0.6}>
      {bars.map((b, i) => <Bar3D key={b.label + i} i={i} x={x0 + i * step} h={Math.max(0.05, (b.value / max) * H)} color={b.color} delay={0.25 + i * 0.12} label={b.label} value={b.valueText} w={step * 0.66} active={active} setActive={setActive} peak={i === peakIdx} latest={i === bars.length - 1} />)}
      {avg > 0 && (
        <group position={[0, (avg / max) * H, 0]}>
          <mesh><boxGeometry args={[bars.length * step + 0.6, 0.025, 1.1]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.35} emissive="#ffffff" emissiveIntensity={0.4} /></mesh>
          <Label3D text="average" sub={avgText} position={[(bars.length * step) / 2 + 0.95, 0.15, 0]} width={1.5} size={50} color="#fde68a" subColor="#ffffff" />
        </group>
      )}
    </Stage>
  )
}

/* ------------------------------------------------------------------- pie */

function Slice({ i, from, len, color, h, delay, name, sub, active, setActive }) {
  const g = useRef()
  const o = useRef(0.06)
  const mid = from + len / 2
  const R = 1.9
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0 }), [color])
  const on = active === i
  useFrame((s) => {
    const p = ease(clamp((s.clock.elapsedTime - delay) / 1))
    const target = p < 1 ? 0.2 * Math.sin(p * Math.PI) + 0.06 : on ? 0.55 : 0.06
    o.current = THREE.MathUtils.lerp(o.current, target, p < 1 ? 1 : 0.15)
    g.current.scale.set(1, Math.max(0.001, p), 1)
    g.current.position.set(Math.sin(mid) * o.current, on ? 0.1 : 0, Math.cos(mid) * o.current)
    material.emissiveIntensity = THREE.MathUtils.lerp(material.emissiveIntensity, on ? 0.4 : 0, 0.2)
  })
  const edge = [Math.sin(mid) * (R * 0.96), h + 0.02, Math.cos(mid) * (R * 0.96)]
  const lab = [Math.sin(mid) * (R + 0.95), h + 0.55, Math.cos(mid) * (R + 0.95)]
  const line = useMemo(() => new Float32Array([...edge, Math.sin(mid) * (R + 0.45), h + 0.5, Math.cos(mid) * (R + 0.45)]), [mid, h]) // eslint-disable-line react-hooks/exhaustive-deps
  const pointer = { onPointerOver: (e) => { e.stopPropagation(); setActive(i) }, onPointerOut: () => setActive(null) }
  return (
    <group>
      <group ref={g} {...pointer}>
        <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[R, R, h, 72, 1, false, from, len]} /><primitive object={material} attach="material" /></mesh>
        {[from, from + len].map((t) => (
          <mesh key={t} position={[(Math.sin(t) * R) / 2, h / 2, (Math.cos(t) * R) / 2]} rotation={[0, t - Math.PI / 2, 0]}><planeGeometry args={[R, h]} /><primitive object={material} attach="material" /></mesh>
        ))}
      </group>
      <lineSegments frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" args={[line, 3]} /></bufferGeometry><lineBasicMaterial color="#ffffff" transparent opacity={on ? 0.95 : 0.45} /></lineSegments>
      <Label3D text={name} sub={sub} position={lab} width={on ? 2.5 : 2.1} size={50} color={on ? '#ffffff' : '#d9fffa'} subColor={on ? '#fde047' : '#fde68a'} onTop />
    </group>
  )
}

function Turntable({ paused, children }) {
  const r = useRef()
  useFrame((_, dt) => { if (!paused) r.current.rotation.y += dt * 0.22 })
  return <group ref={r}>{children}</group>
}

function PieScene({ parts, fmt, totalText, active, setActive }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1
  let a = Math.PI // start at the back (12 o'clock) and sweep clockwise
  return (
    <Stage camera={[0, 8.6, 6.6]} width={8.2} lookY={0.2}>
      <Turntable paused={active != null}>
        {parts.map((p, i) => {
          const len = (p.value / total) * Math.PI * 2
          const el = <Slice key={p.label} i={i} from={a - len + 0.012} len={Math.max(0.03, len - 0.024)} color={p.color} h={0.7} delay={0.25 + i * 0.25} name={p.label.replace(/ charges$/i, '')} sub={`${fmt(p.value)} · ${((p.value / total) * 100).toFixed(0)}%`} active={active} setActive={setActive} />
          a -= len
          return el
        })}
        <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.72, 0.72, 1, 48]} /><meshStandardMaterial color="#0b2f2c" metalness={0.5} roughness={0.35} /></mesh>
        <mesh position={[0, 1.0, 0]}><cylinderGeometry args={[0.74, 0.74, 0.04, 48]} /><meshStandardMaterial color="#14b8a6" emissive="#0d9488" emissiveIntensity={0.7} /></mesh>
        <Label3D text="TOTAL" sub={totalText} position={[0, 1.85, 0]} width={2.1} size={46} color="#bfeae5" subColor="#ffffff" onTop />
      </Turntable>
    </Stage>
  )
}

/* -------------------------------------------------------------- odometer */

function digitTexture() {
  const c = document.createElement('canvas')
  c.width = 1280; c.height = 128
  const x = c.getContext('2d')
  x.fillStyle = '#fdfdfb'; x.fillRect(0, 0, 1280, 128)
  x.fillStyle = '#10201f'; x.font = '700 104px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'
  for (let i = 0; i < 10; i++) { x.save(); x.translate(i * 128 + 64, 64); x.rotate(Math.PI / 2); x.fillText(String(i), 0, 6); x.restore() }
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 8
  return t
}

function Drum({ x, digit, delay, tex }) {
  const r = useRef()
  const target = -(digit / 10) * Math.PI * 2
  useFrame((s) => {
    const p = ease(clamp((s.clock.elapsedTime - delay) / (1.6 + delay * 0.4)))
    r.current.rotation.y = target - (1 - p) * Math.PI * 6
  })
  return (
    <group position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <group ref={r}>
        <mesh><cylinderGeometry args={[0.62, 0.62, 0.62, 64, 1, true]} /><meshStandardMaterial map={tex} roughness={0.5} side={THREE.DoubleSide} /></mesh>
      </group>
    </group>
  )
}

function MeterScene(props) {
  return <Stage width={6.2} lookY={1.5} camera={[0, 1.9, 6.4]}><MeterSceneInner {...props} /></Stage>
}

function MeterSceneInner({ value, caption }) {
  const tex = useMemo(digitTexture, [])
  const digits = String(Math.round(value)).padStart(6, '0').split('').map(Number)
  const orb = useRef(), led = useRef()
  useFrame((s) => { orb.current.rotation.y = s.clock.elapsedTime * 0.8; led.current.material.emissiveIntensity = 0.6 + Math.abs(Math.sin(s.clock.elapsedTime * 3)) * 1.6 })
  return (
    <>
      <group position={[0, 1.55, 0]}>
        <mesh position={[0, 0, -0.35]}><boxGeometry args={[5.2, 2.6, 0.8]} /><meshStandardMaterial color="#e8eeee" roughness={0.4} metalness={0.2} /></mesh>
        <mesh position={[0, 0.02, 0.07]}><boxGeometry args={[4.5, 1.1, 0.12]} /><meshStandardMaterial color="#1d2b2a" roughness={0.6} /></mesh>
        <group position={[0, 0.02, 0.2]}>
          {digits.map((d, i) => <Drum key={i} x={(i - 2.5) * 0.69} digit={d} delay={0.2 + i * 0.18} tex={tex} />)}
        </group>
        <mesh position={[0, 0.02, 0.62]}><boxGeometry args={[4.6, 1.2, 0.02]} /><meshPhysicalMaterial color="#9ad7d0" transparent opacity={0.16} roughness={0.05} /></mesh>
        <Label3D text="kWh" position={[1.85, -0.95, 0.1]} width={1} size={70} color="#0f766e" />
        <Label3D text={caption} position={[0, 1.05, 0.5]} width={3.4} size={54} color="#0f766e" />
        <mesh ref={led} position={[-2.1, -0.95, 0.1]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.2, 0.2, 0.05, 32]} /><meshStandardMaterial color="#c0392b" emissive="#ff3b30" emissiveIntensity={1.2} /></mesh>
      </group>
      <group ref={orb} position={[0, 1.6, 0]}>
        {[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[Math.cos((i / 5) * Math.PI * 2) * 3.6, Math.sin(i * 1.7) * 0.9, Math.sin((i / 5) * Math.PI * 2) * 3.6]}><sphereGeometry args={[0.13, 20, 20]} /><meshStandardMaterial color="#f5a524" emissive="#f5a524" emissiveIntensity={1.6} /></mesh>)}
      </group>
    </>
  )
}

/* ------------------------------------------------------------------ ring */

function Bead({ i, n, score, color }) {
  const m = useRef()
  const a = (i / n) * Math.PI * 2
  useFrame((s) => {
    const p = ease(clamp((s.clock.elapsedTime - 0.3) / 2.2))
    const on = i < p * (score / 100) * n
    m.current.scale.setScalar(THREE.MathUtils.lerp(m.current.scale.x, on ? 1.35 : 0.75, 0.2))
    m.current.material.color.set(on ? color : '#2d5f5a')
    m.current.material.emissiveIntensity = on ? 0.9 : 0
    m.current.material.emissive.set(color)
  })
  return <mesh ref={m} position={[Math.sin(a) * 2, Math.cos(a) * 2, 0]}><sphereGeometry args={[0.085, 16, 16]} /><meshStandardMaterial color="#2d5f5a" /></mesh>
}

function RingScene(props) {
  return <Stage width={4.8} lookY={1.8} camera={[0, 1.6, 7]}><RingSceneInner {...props} /></Stage>
}

function RingSceneInner({ score, grade }) {
  const n = 72
  const color = score >= 80 ? '#34d399' : score >= 60 ? '#60a5fa' : score >= 40 ? '#fbbf24' : '#f87171'
  const core = useRef()
  useFrame((s) => { core.current.rotation.y = s.clock.elapsedTime * 0.6; core.current.rotation.x = Math.sin(s.clock.elapsedTime * 0.5) * 0.2 })
  return (
    <group position={[0, 1.8, 0]}>
      {Array.from({ length: n }, (_, i) => <Bead key={i} i={i} n={n} score={score} color={color} />)}
      <mesh ref={core}><icosahedronGeometry args={[0.85, 1]} /><meshStandardMaterial color="#0f4f49" roughness={0.3} metalness={0.4} flatShading emissive={color} emissiveIntensity={0.18} /></mesh>
      <Label3D text={`${score}`} position={[0, 0.2, 1.3]} width={1.7} size={100} onTop />
      <Label3D text={grade} position={[0, -0.55, 1.3]} width={2.2} size={52} color="#d1fae5" onTop />
    </group>
  )
}

/* ---------------------------------------------------------- bulb + tank */

function BulbTank(props) {
  return <Stage width={6.8} camera={[0, 2.4, 8]}><BulbTankInner {...props} /></Stage>
}

function BulbTankInner({ watts, kwh }) {
  const power = Math.sqrt(clamp(watts / 2000))
  const glass = useRef(), light = useRef(), liquid = useRef(), orbit = useRef()
  const fill = clamp(kwh, 0, 1.2)
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime
    glass.current.material.emissiveIntensity = THREE.MathUtils.lerp(glass.current.material.emissiveIntensity, 0.15 + power * 1.8 + Math.sin(t * 3) * 0.05, 0.1)
    light.current.intensity = 6 + power * 60
    orbit.current.rotation.y += dt * (0.6 + watts / 500)
    const target = Math.max(0.02, fill * 2.4)
    const cur = liquid.current.scale.y
    liquid.current.scale.y = THREE.MathUtils.lerp(cur, target, 0.1)
    liquid.current.position.y = liquid.current.scale.y / 2
  })
  return (
    <>
      <group position={[-2, 0, 0]}>
        <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.5, 0.62, 0.9, 32]} /><meshStandardMaterial color="#9aa7a6" metalness={0.7} roughness={0.3} /></mesh>
        <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.42, 0.5, 0.6, 32]} /><meshStandardMaterial color="#cbd5d4" metalness={0.6} roughness={0.3} /></mesh>
        <mesh ref={glass} position={[0, 2.35, 0]}><sphereGeometry args={[1.05, 48, 48]} /><meshStandardMaterial color="#fff3c4" transparent opacity={0.55} emissive="#ffb020" emissiveIntensity={0.3} roughness={0.1} /></mesh>
        <mesh position={[0, 2.2, 0]}><torusGeometry args={[0.22, 0.03, 12, 40]} /><meshStandardMaterial color="#fff" emissive="#ffd27a" emissiveIntensity={2} /></mesh>
        <pointLight ref={light} position={[0, 2.35, 0]} color="#ffb020" distance={9} />
        <group ref={orbit} position={[0, 2.35, 0]}>
          {Array.from({ length: 10 }, (_, i) => <mesh key={i} position={[Math.cos((i / 10) * Math.PI * 2) * 1.6, Math.sin(i * 2.3) * 0.5, Math.sin((i / 10) * Math.PI * 2) * 1.6]}><sphereGeometry args={[0.07, 12, 12]} /><meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={2} /></mesh>)}
        </group>
        <Label3D text={`${num(watts)} W`} position={[0, 0.3, 1.1]} width={1.6} size={78} color="#fde68a" onTop />
      </group>
      <group position={[2.3, 0, 0]}>
        <mesh position={[0, 1.3, 0]}><cylinderGeometry args={[0.85, 0.85, 2.6, 48, 1, true]} /><meshPhysicalMaterial color="#bfeae5" transparent opacity={0.22} roughness={0.05} side={THREE.DoubleSide} /></mesh>
        <mesh ref={liquid} position={[0, 0.5, 0]}><cylinderGeometry args={[0.78, 0.78, 1, 48]} /><meshStandardMaterial color="#f5a524" emissive="#f5a524" emissiveIntensity={0.4} transparent opacity={0.9} /></mesh>
        <mesh position={[0, 2.4, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.87, 0.02, 8, 48]} /><meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.8} /></mesh>
        <Label3D text="1 unit = full tank" position={[0, 3.05, 0]} width={2.4} size={56} color="#bfeae5" />
        <Label3D text={`${num(kwh, 2)} units`} position={[0, 0.3, 1.1]} width={1.8} size={78} color="#fde68a" onTop />
      </group>
    </>
  )
}

/* ------------------------------------------------------------- overlays */

const Glass = ({ children, className = '' }) => (
  <div className={`pointer-events-none rounded-2xl border border-white/20 bg-black/35 px-3.5 py-2.5 text-white shadow-lg backdrop-blur-md ${className}`}>{children}</div>
)

function Chips({ items, active, setActive }) {
  const t = useT()
  return (
    <div className="absolute bottom-12 left-3 right-3 flex flex-wrap gap-1.5">
      {items.map((it, i) => (
        <button key={it.key || it.label} onMouseEnter={() => setActive?.(i)} onMouseLeave={() => setActive?.(null)}
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] backdrop-blur-md transition ${active === i ? 'scale-105 border-white bg-white/25 text-white' : 'border-white/20 bg-black/30 text-white/90'}`}>
          {it.color && <i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: it.color }} />}
          <span className="font-semibold">{t(it.label)}</span>{it.value && <span className="text-amber-200">{it.value}</span>}
        </button>
      ))}
    </div>
  )
}

function PieOverlay({ parts, fmt, totalText, active, setActive }) {
  const t = useT()
  const total = parts.reduce((s, p) => s + p.value, 0) || 1
  const a = active != null ? parts[active] : null
  return (
    <>
      <Glass className="absolute left-3 top-3 min-w-[170px]">
        {a ? (<><div className="flex items-center gap-1.5 text-xs font-semibold"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: a.color }} />{t(a.label)}</div>
          <div className="mt-0.5 text-xl font-bold tabular-nums">{fmt(a.value)}</div><div className="text-[11px] text-white/75">{t('{pct}% of {total}', { pct: ((a.value / total) * 100).toFixed(1), total: totalText })}</div></>)
          : (<><div className="text-[11px] uppercase tracking-wider text-white/70">{t('Total')}</div><div className="text-xl font-bold tabular-nums">{totalText}</div><div className="text-[11px] text-white/70">{t('Hover a slice or a tag below')}</div></>)}
      </Glass>
      <Chips active={active} setActive={setActive} items={parts.map((p) => ({ key: p.label, label: p.label.replace(/ charges$/i, ''), value: `${((p.value / total) * 100).toFixed(0)}%`, color: p.color }))} />
    </>
  )
}

function BarsOverlay({ bars, avg, avgText, unit, active }) {
  const t = useT()
  const vals = bars.map((b) => b.value)
  const peak = bars[vals.indexOf(Math.max(...vals))], last = bars[bars.length - 1]
  const u = unit && unit !== '₹' ? ` ${unit}` : ''
  const a = active != null ? bars[active] : null
  const rank = a ? [...vals].sort((x, y) => y - x).indexOf(a.value) + 1 : 0
  const vsAvg = a && avg ? ((a.value - avg) / avg) * 100 : null
  return (
    <>
      <Glass className="absolute left-3 top-3 min-w-[170px]">
        {a ? (<><div className="text-xs font-semibold">{a.label}</div><div className="text-xl font-bold tabular-nums">{a.valueText}{u}</div>
          <div className="text-[11px] text-white/75">{t('#{rank} of {n}', { rank, n: bars.length })}{vsAvg != null && <> · <b className={vsAvg > 0 ? 'text-orange-300' : 'text-emerald-300'}>{vsAvg > 0 ? '+' : ''}{t('{pct}% vs average', { pct: vsAvg.toFixed(0) })}</b></>}</div></>)
          : (<><div className="text-[11px] uppercase tracking-wider text-white/70">{t('Hover a tower')}</div><div className="text-sm">{t('Taller = bigger value')}</div></>)}
      </Glass>
      <div className="absolute bottom-12 left-3 right-3 flex flex-wrap gap-1.5 text-[11px]">
        <span className="rounded-full border border-white/20 bg-black/30 px-2.5 py-1 text-white/90 backdrop-blur-md">★ {t('Peak')} <b className="text-amber-200">{peak.valueText}{u}</b> ({peak.label})</span>
        <span className="rounded-full border border-white/20 bg-black/30 px-2.5 py-1 text-white/90 backdrop-blur-md">◉ {t('Latest')} <b className="text-amber-200">{last.valueText}{u}</b></span>
        {avg > 0 && <span className="rounded-full border border-white/20 bg-black/30 px-2.5 py-1 text-white/90 backdrop-blur-md">▬ {t('Average')} <b className="text-amber-200">{avgText}{u}</b></span>}
      </div>
    </>
  )
}

/* ------------------------------------------------------------- selector */

function build(kind, d, demo, spec, active, setActive, t) {
  const bars = (bs, extra = {}) => ({
    scene: <BarsScene bars={bs} active={active} setActive={setActive} {...extra} />,
    overlay: <BarsOverlay bars={bs} active={active} {...extra} />,
  })
  const pie = (parts, fmt, totalText) => ({
    scene: <PieScene parts={parts} fmt={fmt} totalText={totalText} active={active} setActive={setActive} />,
    overlay: <PieOverlay parts={parts} fmt={fmt} totalText={totalText} active={active} setActive={setActive} />,
  })

  if (kind === 'bars' && spec) return bars(spec.bars, { avg: spec.avg, avgText: spec.avg != null ? String(Math.round(spec.avg)) : '', unit: spec.unit })
  if (kind === 'pie' && spec) { const f = spec.fmt || ((v) => num(v, 1)); return pie(spec.parts, f, f(spec.parts.reduce((s, p) => s + p.value, 0))) }
  const latest = d?.latest
  if (!latest) return { scene: null, overlay: null }

  if (kind === 'bill') {
    const parts = billParts(latest)
    return pie(parts, (v) => inr(v), inr(latest.total))
  }
  if (kind === 'units') {
    const has = latest.currReading > 0
    return {
      scene: <MeterScene value={has ? latest.currReading : latest.units} caption={has ? t('meter reading') : t('units this bill')} />,
      overlay: (
        <Glass className="absolute left-3 top-3">
          {has ? (<><div className="text-[11px] uppercase tracking-wider text-white/70">{t('This month on your meter')}</div>
            <div className="mt-0.5 flex items-center gap-2 text-sm tabular-nums"><span>{num(latest.prevReading)}</span><span className="text-white/60">→</span><span>{num(latest.currReading)}</span></div></>)
            : <div className="text-[11px] uppercase tracking-wider text-white/70">{t('Units this bill')}</div>}
          <div className="text-xl font-bold tabular-nums text-amber-200">+{num(latest.units)} {t('units')} <span className="text-sm font-medium text-white/75">≈ {inr(latest.units * d.rate)}</span></div>
        </Glass>
      ),
    }
  }
  if (kind === 'score') {
    const s = d.score
    return {
      scene: <RingScene score={s.score} grade={s.grade} />,
      overlay: (
        <>
          <Glass className="absolute left-3 top-3"><div className="text-[11px] uppercase tracking-wider text-white/70">{t('Household score')}</div><div className="text-xl font-bold tabular-nums">{s.score}<span className="text-sm font-medium text-white/70"> / 100 · {t(s.grade)}</span></div></Glass>
          <Chips items={s.parts.map((p) => ({ key: p.name, label: p.name.split(' ')[0], value: `${p.value}/25`, color: p.value >= 18 ? '#34d399' : p.value >= 10 ? '#fbbf24' : '#f87171' }))} />
        </>
      ),
    }
  }
  if (kind === 'basics') {
    const cost = demo.kwh * d.rate
    return {
      scene: <BulbTank watts={demo.watts} kwh={demo.kwh} />,
      overlay: (
        <Glass className="absolute left-3 top-3"><div className="text-[11px] uppercase tracking-wider text-white/70">{t('Live calculation')}</div>
          <div className="font-mono text-sm">{num(demo.watts)} W × {demo.hours} h ÷ 1000</div>
          <div className="text-xl font-bold tabular-nums text-amber-200">{num(demo.kwh, 2)} {t('units')} <span className="text-sm font-medium text-white/75">≈ {inr(cost, 2)}/{t('day')}</span></div></Glass>
      ),
    }
  }
  if (kind === 'next' && d.forecast) {
    const f = d.forecast
    const bs = f.series.map((s) => ({ label: s.label, value: s.actual ?? s.predicted, color: s.predicted != null ? '#7c6df0' : '#2a78d6', valueText: num(s.actual ?? s.predicted) }))
    return { ...bars(bs, { unit: 'kWh' }), overlay: (<><BarsOverlay bars={bs} active={active} unit="kWh" /><Glass className="absolute right-3 top-3 text-right"><div className="text-[11px] uppercase tracking-wider text-white/70">{t('Predicted bill')}</div><div className="text-xl font-bold tabular-nums text-violet-200">{inr(f.bill.total)}</div><div className="text-[11px] text-white/70">{t('likely')} {inr(f.billLow.total)}–{inr(f.billHigh.total)}</div></Glass></>) }
  }
  if (kind === 'daily') {
    const rows = d.sorted.slice(-8)
    return bars(rows.map((b, i) => ({ label: monthLabel(b.month, true), value: b.units / 30, color: i === rows.length - 1 ? '#eb6834' : '#2a78d6', valueText: num(b.units / 30, 1) })), { unit: 'kWh/day' })
  }
  if (kind === 'avgBill' || kind === 'avgUnits') {
    const bill = kind === 'avgBill'
    const avg = bill ? d.avgBill : d.avgUnits
    const rows = d.sorted.slice(-9)
    return bars(rows.map((b) => { const v = bill ? b.total : b.units; return { label: monthLabel(b.month, true), value: v, color: v > avg ? '#eb6834' : '#2a78d6', valueText: bill ? inr(v) : num(v) } }), { avg, avgText: bill ? inr(avg) : num(avg), unit: bill ? '₹' : 'kWh' })
  }
  if (kind === 'appliance') {
    const items = d.appliances.items.slice(0, 6)
    return bars(items.map((a, i) => ({ label: a.name.split(' ')[0].slice(0, 9), value: a.kwh, color: SERIES[i % SERIES.length], valueText: num(a.kwh) })), { unit: 'kWh' })
  }
  return { scene: null, overlay: null }
}

export default function Scene3D({ kind, d, demo, spec }) {
  const t = useT()
  const [active, setActive] = useState(null)
  const eco = useEcoMode()
  if (eco) return <EcoPlaceholder message={t('The 3D scene is paused')} />
  const { scene, overlay } = build(kind, d, demo, spec, active, setActive, t)
  if (!scene) return null
  return <div className="relative h-full w-full">{scene}{overlay}</div>
}
