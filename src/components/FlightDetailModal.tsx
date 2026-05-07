import type { FlightBlock } from '../types'

interface Props {
  block: FlightBlock | null
  onClose: () => void
}

export default function FlightDetailModal({ block, onClose }: Props) {
  if (!block) return null

  const isManual = block.status === 'manual'
  const isMaintenance = block.type === 'maintenance'
  const isLayover = block.type === 'layover'

  const icon = isMaintenance ? '🔧' : isLayover ? '🌙' : '✈'
  const title = isMaintenance
    ? 'Maintenance Details'
    : isLayover
    ? 'Layover Details'
    : 'Flight Details'

  function fmtDate(d: Date): string {
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })
  }

  function fmtDay(d: Date): string {
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: 12,
          padding: '24px 28px',
          minWidth: 340,
          maxWidth: 420,
          boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <span style={{ fontSize: 20 }}>{icon}</span>
          <span style={{ fontSize: 16, fontWeight: 700, color: '#f1f5f9' }}>{title}</span>
        </div>

        {/* Fields */}
        <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '8px 12px' }}>
          {!isMaintenance && !isLayover && (
            <>
              <Field label="Flight" value={block.flightNumber} />
              <Field label="Route" value={`${block.origin} → ${block.destination}`} />
            </>
          )}
          {(isMaintenance || isLayover) && (
            <Field label={isMaintenance ? 'Location' : 'Airport'} value={block.origin} />
          )}
          <Field
            label="Departure"
            value={`${fmtDay(block.startDate)} · ${fmtDate(block.startDate)}`}
          />
          <Field
            label="Arrival"
            value={`${fmtDay(block.endDate)} · ${fmtDate(block.endDate)}`}
          />
          <Field label="Duration" value={block.durationLabel} />
          <Field label="Tail" value={block.tailId} />
          <Field label="Fleet" value={block.fleetType} />
          <div style={{ display: 'contents' }}>
            <span style={{ fontSize: 12, color: '#64748b', alignSelf: 'center' }}>Status</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: isManual ? '#f59e0b' : '#22c55e',
                  flexShrink: 0,
                }}
              />
              <span style={{ fontSize: 13, color: isManual ? '#f59e0b' : '#22c55e', fontWeight: 600 }}>
                {isManual ? 'Manually Changed' : 'Optimized'}
              </span>
            </span>
          </div>
          {block.changedAt && (
            <Field
              label="Changed At"
              value={block.changedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            />
          )}
        </div>

        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            marginTop: 24,
            width: '100%',
            padding: '10px',
            borderRadius: 8,
            border: '1px solid #334155',
            background: '#0f172a',
            color: '#94a3b8',
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.15s',
          }}
          onMouseEnter={e => {
            ;(e.currentTarget as HTMLButtonElement).style.background = '#1e3a5f'
            ;(e.currentTarget as HTMLButtonElement).style.color = '#e2e8f0'
          }}
          onMouseLeave={e => {
            ;(e.currentTarget as HTMLButtonElement).style.background = '#0f172a'
            ;(e.currentTarget as HTMLButtonElement).style.color = '#94a3b8'
          }}
        >
          Close
        </button>
      </div>
    </div>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <>
      <span style={{ fontSize: 12, color: '#64748b', alignSelf: 'center' }}>{label}</span>
      <span style={{ fontSize: 13, color: '#e2e8f0', fontWeight: 500 }}>{value}</span>
    </>
  )
}
