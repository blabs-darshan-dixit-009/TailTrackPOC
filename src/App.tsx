import { useState, useCallback, useMemo } from 'react'
import './index.css'
import { generateFlightData } from './data/generateFlightData'
import GanttChart from './components/GanttChart'
import StatsBar from './components/StatsBar'
import Legend from './components/Legend'
import ChangeLog from './components/ChangeLog'
import Toast from './components/Toast'
import FlightDetailModal from './components/FlightDetailModal'
import { useChangeLog } from './hooks/useChangeLog'
import { useToast } from './hooks/useToast'
import type { FlightBlock, ChangeLogEntry } from './types'

// Generate data ONCE at module level — deterministic seeded random
const { resources, events } = generateFlightData()

export default function App() {
  const [selectedBlock, setSelectedBlock] = useState<FlightBlock | null>(null)
  const { entries, addEntry, clearAll } = useChangeLog()
  const { toasts, addToast, removeToast } = useToast()

  const totalBlocks = useMemo(() => events.length, [])

  const handleDrop = useCallback(
    (entry: Omit<ChangeLogEntry, 'id' | 'changedAt'>) => {
      addEntry(entry)
    },
    [addEntry]
  )

  const handleBlockClick = useCallback((block: FlightBlock) => {
    setSelectedBlock(block)
  }, [])

  const handleCloseModal = useCallback(() => {
    setSelectedBlock(null)
  }, [])

  return (
    <div
      style={{
        display:       'flex',
        flexDirection: 'column',
        height:        '100dvh',
        overflow:      'hidden',
        background:    '#0f172a',
      }}
    >
      <StatsBar totalBlocks={totalBlocks} changeCount={entries.length} />
      <Legend />

      {/* Main content row */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0 }}>
        <GanttChart
          resources={resources}
          events={events}
          onDrop={handleDrop}
          onBlockClick={handleBlockClick}
          onToast={addToast}
        />
        <ChangeLog entries={entries} onClear={clearAll} />
      </div>

      <FlightDetailModal block={selectedBlock} onClose={handleCloseModal} />
      <Toast toasts={toasts} onDismiss={removeToast} />
    </div>
  )
}
