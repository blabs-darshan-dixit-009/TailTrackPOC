import { TAIL_COUNT, DAYS } from '../constants/gantt'

interface Props {
  totalBlocks: number
  changeCount: number
}

export default function StatsBar({ totalBlocks, changeCount }: Props) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 24,
        padding: '0 16px',
        height: 48,
        background: '#0f172a',
        borderBottom: '1px solid #1e293b',
        flexShrink: 0,
        flexWrap: 'wrap',
      }}
    >
      <span style={{ fontSize: 14, fontWeight: 700, color: '#f8fafc', marginRight: 8 }}>
        ✈ TailTrack POC
      </span>

      <Divider />
      <Stat label="Tails" value={TAIL_COUNT} />
      <Divider />
      <Stat label="Days" value={DAYS} />
      <Divider />
      <Stat label="Total Blocks" value={totalBlocks.toLocaleString()} />
      <Divider />

      <span
        style={{
          fontSize: 11,
          color: '#22c55e',
          background: 'rgba(34,197,94,0.1)',
          border: '1px solid rgba(34,197,94,0.3)',
          borderRadius: 4,
          padding: '2px 8px',
          fontWeight: 600,
        }}
      >
        Bryntum Virtual Rendering
      </span>

      <Divider />
      <Stat
        label="Changes Made"
        value={changeCount}
        highlight={changeCount > 0}
      />
    </div>
  )
}

function Divider() {
  return (
    <span style={{ width: 1, height: 20, background: '#334155', flexShrink: 0 }} />
  )
}

function Stat({
  label,
  value,
  highlight = false,
}: {
  label: string
  value: string | number
  highlight?: boolean
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <span
        style={{
          fontSize: 10,
          color: '#64748b',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontSize: 13,
          fontWeight: 700,
          color: highlight ? '#f59e0b' : '#e2e8f0',
        }}
      >
        {value}
      </span>
    </div>
  )
}
