import type { FlightBlock, TailResource, BlockType } from '../types'
import { SCENARIO_START, BLOCK_COLORS } from '../constants/gantt'

// Mulberry32 seeded PRNG — deterministic output every reload
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rand = mulberry32(42)

function randBetween(min: number, max: number): number {
  return min + rand() * (max - min)
}

function randInt(min: number, max: number): number {
  return Math.floor(randBetween(min, max + 1))
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(rand() * arr.length)]
}

const AIRPORTS = [
  'DEL', 'BOM', 'BLR', 'HYD', 'MAA', 'CCU', 'GOI', 'PNQ', 'AMD', 'JAI',
  'COK', 'IXC', 'LKO', 'PAT', 'BBI', 'SXR', 'IXB', 'GAU', 'VTZ', 'IXZ',
] as const

const FLEET_PREFIXES: Record<string, readonly string[]> = {
  B737:  ['6E', 'AI'],
  A320:  ['SG', 'QP'],
  ATR72: ['IX', 'S2'],
}

// Duration ranges in minutes for each block type
const DURATION_RANGES: Record<BlockType, [number, number]> = {
  short_flight:  [45, 90],
  medium_flight: [90, 150],
  long_flight:   [150, 240],
  maintenance:   [120, 360],
  layover:       [30, 60],
}

const MIN_GROUND_MINUTES = 30

function minsToMs(m: number): number {
  return m * 60 * 1000
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

function pickBlockType(): BlockType {
  const r = rand()
  if (r < 0.08) return 'maintenance'
  if (r < 0.20) return 'layover'
  const flightR = rand()
  if (flightR < 0.35) return 'short_flight'
  if (flightR < 0.70) return 'medium_flight'
  return 'long_flight'
}

// Night pattern per tail per day:
//   40% RED-EYE   — overnight flight crossing midnight, next day starts after landing (~01–03 AM)
//   30% EARLY     — no overnight flight, next day starts early (03–05 AM)
//   30% FULL_REST — no overnight flight, standard next-day start (06–09 AM)
type NightPattern = 'redeye' | 'early' | 'rest'

function pickNightPattern(): NightPattern {
  const r = rand()
  if (r < 0.40) return 'redeye'
  if (r < 0.70) return 'early'
  return 'rest'
}

function generateBlocksForTail(
  tailIdx: number,
  tailId: string,
  fleetType: string,
): FlightBlock[] {
  const blocks: FlightBlock[] = []
  const prefixes = FLEET_PREFIXES[fleetType]
  let blockCounter = 0
  let currentAirport = pickRandom(AIRPORTS)

  // nextDayCursorMs: if set, the next day's first block starts here instead of default 6–9 AM
  let nextDayCursorMs: number | null = null

  for (let day = 0; day < 14; day++) {
    const dayStart = new Date(SCENARIO_START)
    dayStart.setDate(dayStart.getDate() + day)

    // Always draw the default start offset (keeps PRNG sequence stable)
    const defaultStartOffset = minsToMs(randInt(360, 540)) // 6–9 AM

    // Determine actual cursor start for this day
    const dayMidnight = dayStart.getTime()
    let cursor: number
    if (nextDayCursorMs !== null && nextDayCursorMs > dayMidnight) {
      cursor = nextDayCursorMs
    } else {
      cursor = dayMidnight + defaultStartOffset
    }
    nextDayCursorMs = null // consumed

    const dayEnd = dayMidnight + minsToMs(23 * 60) // 23:00

    const targetBlocks = randInt(8, 12)
    let todayBlocks = 0
    let hasLayoverToday = false
    let hasMaintenanceToday = false

    while (todayBlocks < targetBlocks && cursor < dayEnd) {
      let type = pickBlockType()

      if (type === 'maintenance' && hasMaintenanceToday) type = 'medium_flight'
      if (type === 'layover' && hasLayoverToday) type = 'short_flight'
      if (type === 'layover') hasLayoverToday = true
      if (type === 'maintenance') hasMaintenanceToday = true

      const [minMins, maxMins] = DURATION_RANGES[type]
      const durationMins = randInt(minMins, maxMins)
      const durationMs = minsToMs(durationMins)

      const startDate = new Date(cursor)
      const endDate = new Date(cursor + durationMs)

      // Allow up to 60 min past 23:00 for blocks that started before cutoff
      if (endDate.getTime() > dayEnd + minsToMs(60)) break

      const origin = currentAirport
      let destination = origin

      if (type !== 'maintenance' && type !== 'layover') {
        const others = AIRPORTS.filter(a => a !== origin)
        destination = pickRandom(others)
        currentAirport = destination
      }

      const prefix = pickRandom(prefixes)
      const flightNumber = `${prefix}-${randInt(100, 9999)}`

      blocks.push({
        id: `evt-${tailIdx}-${day}-${blockCounter++}`,
        tailIdx,
        tailId,
        flightNumber,
        type,
        origin,
        destination,
        startDate,
        endDate,
        durationLabel: formatDuration(durationMins),
        fleetType,
        status: 'optimized',
        color: BLOCK_COLORS[type],
      })

      todayBlocks++
      cursor = endDate.getTime() + minsToMs(MIN_GROUND_MINUTES)
    }

    // ── Overnight pattern for tonight ──────────────────────────────────────
    // Determines when the tail starts operations the next morning.
    // We always draw the same random numbers to keep the PRNG sequence stable.
    if (day < 13) {
      const nightPattern = pickNightPattern()

      // Always draw these so the sequence is stable regardless of path taken
      const redEyeDuration      = randInt(90, 180)      // 1.5–3 h crossing midnight
      const earlyMorningMinutes = randInt(3 * 60, 5 * 60) // 03:00–05:00

      const nextMidnight = dayMidnight + minsToMs(24 * 60)

      if (nightPattern === 'redeye') {
        // Depart 23:00–00:30, arrive 00:30–03:30 AM next day
        const REDEYE_EARLIEST = dayMidnight + minsToMs(23 * 60)       // 23:00
        const REDEYE_CUTOFF   = dayMidnight + minsToMs(24 * 60 + 30)  // 00:30 next day

        const redEyeStartMs = Math.max(cursor, REDEYE_EARLIEST)

        if (redEyeStartMs <= REDEYE_CUTOFF) {
          const startDate   = new Date(redEyeStartMs)
          const endDate     = new Date(redEyeStartMs + minsToMs(redEyeDuration))

          const redEyeType: BlockType =
            redEyeDuration < 90  ? 'short_flight'
            : redEyeDuration < 150 ? 'medium_flight'
            : 'long_flight'

          const origin      = currentAirport
          const others      = AIRPORTS.filter(a => a !== origin)
          const destination = pickRandom(others)
          currentAirport    = destination

          const prefix       = pickRandom(prefixes)
          const flightNumber = `${prefix}-${randInt(100, 9999)}`

          blocks.push({
            id: `evt-${tailIdx}-${day}-${blockCounter++}`,
            tailIdx,
            tailId,
            flightNumber,
            type:          redEyeType,
            origin,
            destination,
            startDate,
            endDate,
            durationLabel: formatDuration(redEyeDuration),
            fleetType,
            status:        'optimized',
            color:         BLOCK_COLORS[redEyeType],
          })

          // Next day starts after landing + ground time
          nextDayCursorMs = endDate.getTime() + minsToMs(MIN_GROUND_MINUTES)
        } else {
          // Too late for a red-eye — fall back to early morning start
          nextDayCursorMs = nextMidnight + earlyMorningMinutes
        }
      } else if (nightPattern === 'early') {
        // No overnight flight — tail starts early 03:00–05:00 AM next day
        nextDayCursorMs = nextMidnight + earlyMorningMinutes
      } else {
        // FULL REST — standard 06:00–09:00 AM start (default, no override)
        // earlyMorningMinutes was drawn but not used — PRNG still advanced
        nextDayCursorMs = null
      }
    }
  }

  return blocks
}

export interface GeneratedData {
  resources: TailResource[]
  events: FlightBlock[]
}

let cache: GeneratedData | null = null

export function generateFlightData(): GeneratedData {
  if (cache) return cache

  const resources: TailResource[] = []
  const events: FlightBlock[] = []

  for (let i = 0; i < 100; i++) {
    const tailId = `VT-${String(i + 1).padStart(3, '0')}`
    let fleetType: string
    let airline: string

    if (i < 40) {
      fleetType = 'B737'
      airline = pickRandom(FLEET_PREFIXES.B737)
    } else if (i < 75) {
      fleetType = 'A320'
      airline = pickRandom(FLEET_PREFIXES.A320)
    } else {
      fleetType = 'ATR72'
      airline = pickRandom(FLEET_PREFIXES.ATR72)
    }

    resources.push({ id: tailId, tailIdx: i, name: tailId, fleetType, airline })
    const tailBlocks = generateBlocksForTail(i, tailId, fleetType)
    events.push(...tailBlocks)
  }

  console.log(`✅ TailTrack: generated ${events.length} flight blocks across 100 tails over 14 days`)

  cache = { resources, events }
  return cache
}
