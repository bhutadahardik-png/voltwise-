// Categorical colors in fixed order (validated palette: blue, orange, aqua, yellow, violet, magenta, green, red).
export const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#6250d6', '#e87ba4', '#008300', '#e34948']
export const C = { units: '#2a78d6', bill: '#eb6834', energy: '#1baf7a', fixed: '#eda100', other: '#6250d6', pred: '#6250d6', grid: '#e3eae9', axis: '#5b6b6a' }

export const axisProps = { tick: { fontSize: 12, fill: C.axis }, tickLine: false, axisLine: { stroke: C.grid } }
export const gridProps = { stroke: '#d8e6e4', strokeDasharray: '2 6', vertical: false }

export function ChartTooltip({ active, payload, label, fmt = {} }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-white/60 bg-white/90 px-3.5 py-2.5 text-xs shadow-[0_12px_30px_-8px_rgba(15,118,110,.45)] backdrop-blur">
      {label != null && <div className="mb-1 font-semibold text-ink">{label}</div>}
      {payload.filter((p) => p.value != null && !Array.isArray(p.value)).map((p) => (
        <div key={p.dataKey + p.name} className="flex items-center gap-2 py-0.5">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill || p.stroke }} />
          <span className="text-muted">{p.name}</span>
          <span className="ml-auto pl-3 font-semibold text-ink">{(fmt[p.dataKey] || ((v) => v))(p.value)}</span>
        </div>
      ))}
    </div>
  )
}
