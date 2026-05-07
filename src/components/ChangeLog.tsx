import { useState } from 'react'
import type { ChangeLogEntry } from '../types'

interface Props {
  entries: ChangeLogEntry[]
  onClear: () => void
}

export default function ChangeLog({ entries, onClear }: Props) {
  const [collapsed, setCollapsed] = useState(false)

  function handleClear() {
    if (window.confirm('Clear all change log entries? This cannot be undone.')) {
      onClear()
    }
  }

  return (
    <div
      style={{
        width:         collapsed ? 48 : 300,
        flexShrink:    0,
        background:    '#1e293b',
        borderLeft:    '1px solid #334155',
        display:       'flex',
        flexDirection: 'column',
        overflow:      'hidden',
        transition:    'width 0.2s ease',
      }}
    >
      {/* Header */}
      <div
        style={{
          display:        'flex',
          alignItems:     'center',
          justifyContent: 'space-between',
          padding:        '10px 12px',
          borderBottom:   '1px solid #334155',
          flexShrink:     0,
          cursor:         'pointer',
          userSelect:     'none',
        }}
        onClick={() => setCollapsed(c => !c)}
      >
        {!collapsed && (
          <span style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', whiteSpace: 'nowrap' }}>
            📋 Change Log
          </span>
        )}
        {collapsed && <span style={{ fontSize: 14 }}>📋</span>}
        <span style={{ fontSize: 16, color: '#64748b', marginLeft: 'auto' }}>
          {collapsed ? '→' : '←'}
        </span>
      </div>

      {!collapsed && (
        <>
          {/* Entries */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
            {entries.length === 0 ? (
              <div
                style={{
                  textAlign:  'center',
                  color:      '#475569',
                  fontSize:   12,
                  padding:    '24px 8px',
                  lineHeight: 1.6,
                }}
              >
                No manual changes yet.
                <br />
                Drag blocks to reassign or reschedule.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {entries.map(entry => (
                  <ChangeEntry key={entry.id} entry={entry} />
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div
            style={{
              borderTop:     '1px solid #334155',
              padding:       '8px 12px',
              flexShrink:    0,
              display:       'flex',
              flexDirection: 'column',
              gap:           8,
            }}
          >
            <div style={{ fontSize: 11, color: '#64748b' }}>
              Total changes: <strong style={{ color: '#94a3b8' }}>{entries.length}</strong>
            </div>
            {entries.length > 0 && (
              <button
                onClick={handleClear}
                style={{
                  width:        '100%',
                  padding:      '6px 0',
                  borderRadius: 4,
                  border:       '1px solid #4b1c1c',
                  background:   'rgba(220,38,38,0.12)',
                  color:        '#f87171',
                  fontSize:     11,
                  fontWeight:   600,
                  cursor:       'pointer',
                }}
              >
                🗑 Clear Change Log
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// Extract just the time portion from a formatted entry time string
// e.g. "Thu 05/07 · 08:00 PM" → "08:00 PM"
function extractTime(s: string): string {
  return s.split(' · ')[1] ?? s
}

function ChangeEntry({ entry }: { entry: ChangeLogEntry }) {
  const isTailChange = entry.changeType === 'tail_change'
  const badgeColor   = isTailChange ? '#3b82f6' : '#a855f7'
  const badgeLabel   = isTailChange ? 'Tail reassignment' : 'Time adjustment'

  return (
    <div
      style={{
        background:   '#0f172a',
        border:       '1px solid #334155',
        borderRadius: 6,
        padding:      '8px 10px',
      }}
    >
      {/* Row 1: flight number + timestamp */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#e2e8f0' }}>
          {entry.flightNumber}
        </span>
        <span style={{ fontSize: 10, color: '#64748b' }}>
          {entry.changedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>

      {isTailChange ? (
        /* Tail change: show route fromTail → toTail and the time */
        <>
          <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 3 }}>
            <span style={{ color: '#ef4444' }}>{entry.fromTail}</span>
            {' → '}
            <span style={{ color: '#22c55e' }}>{entry.toTail}</span>
          </div>
          <div style={{ fontSize: 10, color: '#64748b' }}>
            {entry.originalTime}
          </div>
        </>
      ) : (
        /* Time change: same tail, show old time → new time */
        <>
          <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 3 }}>
            {entry.toTail}{' '}
            <span style={{ color: '#64748b', fontSize: 10 }}>(same tail)</span>
          </div>
          <div style={{ fontSize: 10, color: '#64748b' }}>
            <span style={{ color: '#f59e0b' }}>{extractTime(entry.originalTime)}</span>
            {' → '}
            <span style={{ color: '#22c55e' }}>{extractTime(entry.newTime)}</span>
          </div>
        </>
      )}

      {/* Badge */}
      <div style={{ marginTop: 5 }}>
        <span
          style={{
            fontSize:     9,
            fontWeight:   700,
            color:        badgeColor,
            background:   `${badgeColor}20`,
            border:       `1px solid ${badgeColor}50`,
            borderRadius: 3,
            padding:      '1px 5px',
            textTransform:'uppercase',
            letterSpacing:'0.04em',
          }}
        >
          {badgeLabel}
        </span>
      </div>
    </div>
  )
}
