import { BLOCK_COLORS } from '../constants/gantt'
import type { BlockType } from '../types'

const ITEMS: { type: BlockType; label: string }[] = [
  { type: 'short_flight',  label: 'Short Flight'   },
  { type: 'medium_flight', label: 'Medium Flight'  },
  { type: 'long_flight',   label: 'Long Flight'    },
  { type: 'maintenance',   label: 'Maintenance'    },
  { type: 'layover',       label: 'Layover'        },
]

export default function Legend() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 20,
        padding: '5px 16px',
        background: '#1e293b',
        borderBottom: '1px solid #334155',
        flexShrink: 0,
        flexWrap: 'wrap',
      }}
    >
      {ITEMS.map(({ type, label }) => (
        <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div
            style={{
              width: 28,
              height: 14,
              borderRadius: 3,
              backgroundColor: BLOCK_COLORS[type],
              border: type === 'maintenance'
                ? '2px dashed rgba(255,255,255,0.6)'
                : '1px solid rgba(255,255,255,0.15)',
              flexShrink: 0,
            }}
          />
          <span style={{ fontSize: 11, color: '#94a3b8', whiteSpace: 'nowrap' }}>
            {label}
          </span>
        </div>
      ))}

      <span style={{ fontSize: 10, color: '#475569', marginLeft: 'auto' }}>
        💡 Click block for details · Drag to reassign · Drop rejected if all 4 neighbors share same color
      </span>
    </div>
  )
}
