export const TAIL_COUNT = 100
export const DAYS = 14
export const ROW_H = 40

// Scenario starts at today midnight
function todayMidnight(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

export const SCENARIO_START = todayMidnight()

export const SCENARIO_END = (() => {
  const d = new Date(SCENARIO_START)
  d.setDate(d.getDate() + DAYS)
  return d
})()

export const BLOCK_COLORS = {
  short_flight: '#3b7dd8',
  medium_flight: '#2aaa7e',
  long_flight:   '#d07000',
  maintenance:   '#c0392b',
  layover:       '#8e44ad',
} as const
