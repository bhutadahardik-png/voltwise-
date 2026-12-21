// Shared chart styling: 3D-looking bars, softer axes and helpers for the "3D view" of any chart.

function shade(hex, amt) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex))
  if (!m) return hex
  const n = parseInt(m[1], 16)
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt)
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b)
  return `rgb(${r},${g},${b})`
}

/** Bar drawn as a little block: lit front, bright top and darker side (works for vertical and horizontal bars). */
export function Bar3D(props) {
  const { x, y, width, height, fill } = props
  if (!(height > 0) || !(width > 0)) return null
  const d = Math.max(4, Math.min(9, Math.min(width, height) * 0.34))
  const gid = `b3-${String(fill).replace(/[^a-z0-9]/gi, '')}`
  return (
    <g className="bar3d">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={shade(fill, 0.25)} />
          <stop offset="100%" stopColor={shade(fill, -0.14)} />
        </linearGradient>
      </defs>
      <path d={`M${x + width},${y} L${x + width + d},${y - d} L${x + width + d},${y + height - d} L${x + width},${y + height} Z`} fill={shade(fill, -0.32)} />
      <path d={`M${x},${y} L${x + d},${y - d} L${x + width + d},${y - d} L${x + width},${y} Z`} fill={shade(fill, 0.42)} />
      <rect x={x} y={y} width={width} height={height} fill={`url(#${gid})`} />
    </g>
  )
}

export const barShape = <Bar3D />

const AXIS_TEXT = { fontSize: 11.5, fill: '#47605e', fontWeight: 500 }

/** X axis: soft rounded baseline, readable labels. */
export const xAxisProps = { tick: AXIS_TEXT, tickLine: false, axisLine: { stroke: '#bcd3d0', strokeWidth: 2, strokeLinecap: 'round' }, tickMargin: 10, interval: 0 }
/** Y axis: no heavy line, units shown by the caller via yLabel(). */
export const yAxisProps = { tick: AXIS_TEXT, tickLine: false, axisLine: false, tickMargin: 6, width: 64 }

export const yLabel = (text) => ({ value: text, angle: -90, position: 'insideLeft', offset: 8, style: { fill: '#0f766e', fontSize: 12, fontWeight: 700, textAnchor: 'middle' } })
export const xLabel = (text) => ({ value: text, position: 'insideBottom', offset: -6, style: { fill: '#0f766e', fontSize: 11, fontWeight: 700 } })

export const cursorStyle = { fill: 'rgba(15,118,110,0.07)', radius: 6 }
export const chartMargin = { left: 4, right: 30, top: 20, bottom: 16 }

/** Spec consumed by the 3D view (see View3D). */
export const barsSpec = (rows, { key, color, fmt = (v) => String(Math.round(v)), avg, unit = '', title = '' }) => ({
  type: 'bars', unit, title, avg,
  bars: rows.map((r) => ({ label: r.label, value: r[key], color: typeof color === 'function' ? color(r) : color, valueText: fmt(r[key]) })),
})
