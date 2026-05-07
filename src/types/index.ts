export type BlockType =
  | 'short_flight'
  | 'medium_flight'
  | 'long_flight'
  | 'maintenance'
  | 'layover'

export interface FlightBlock {
  id: string
  tailIdx: number
  tailId: string
  flightNumber: string
  type: BlockType
  origin: string
  destination: string
  startDate: Date
  endDate: Date
  durationLabel: string   // human readable "2h 15m" — renamed to avoid Bryntum's own numeric 'duration' field
  fleetType: string
  status: 'optimized' | 'manual'
  color: string
  changedBy?: string
  changedAt?: Date
}

export interface TailResource {
  id: string              // "VT-001"
  tailIdx: number
  name: string            // "VT-001"
  fleetType: string       // "B737"
  airline: string
}

// 'tail_change' = block moved to a different aircraft
// 'time_change' = block moved to a different time slot on the same aircraft
export type ChangeType = 'tail_change' | 'time_change'

export interface ChangeLogEntry {
  id: string
  flightNumber: string
  fromTail: string
  toTail: string
  originalTime: string    // formatted "Thu 05/07 · 08:00 PM"
  newTime: string         // formatted "Thu 05/07 · 01:00 AM"
  changeType: ChangeType
  changedAt: Date
}

export interface ToastItem {
  id: string
  type: 'success' | 'error'
  message: string
}
