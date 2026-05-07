import { useRef, useCallback, useEffect, useState, useMemo } from 'react'
import { BryntumScheduler } from '@bryntum/gantt-react'
import type { SchedulerEventModel, SchedulerResourceModel, SchedulerEventModelConfig } from '@bryntum/gantt'
import type { FlightBlock, TailResource, ChangeLogEntry } from '../types'
import { SCENARIO_START, SCENARIO_END } from '../constants/gantt'

// ── Type helpers ─────────────────────────────────────────────────────────────
type FlightRecord = SchedulerEventModel & FlightBlock
type TailRecord   = SchedulerResourceModel & TailResource

function asFlight(r: SchedulerEventModel): FlightRecord {
  return r as unknown as FlightRecord
}

function asTail(r: SchedulerResourceModel): TailRecord {
  return r as unknown as TailRecord
}

interface SchedulerInstance {
  eventStore: {
    getEventsForResource(r: SchedulerResourceModel): SchedulerEventModel[]
  }
  resourceStore: {
    indexOf(r: SchedulerResourceModel): number
    getAt(i: number): SchedulerResourceModel | null
    getById(id: string): SchedulerResourceModel | null
  }
  project: {
    commitAsync(): Promise<void>
  }
}

// ── Props ─────────────────────────────────────────────────────────────────────
interface Props {
  resources: TailResource[]
  events:    FlightBlock[]
  onDrop:      (entry: Omit<ChangeLogEntry, 'id' | 'changedAt'>) => void
  onBlockClick:(block: FlightBlock) => void
  onToast:     (type: 'success' | 'error', message: string) => void
}

const ROW_H          = 40
const RESOURCE_COL_W = 130

// Format a Date as "Thu 05/07 · 08:00 PM"
function fmtEntryTime(d: Date): string {
  const weekday = d.toLocaleDateString('en-US', { weekday: 'short' })
  const dateStr = d.toLocaleDateString('en-IN',  { month: '2-digit', day: '2-digit' })
  const timeStr = d.toLocaleTimeString('en-US',  { hour: '2-digit', minute: '2-digit', hour12: true })
  return `${weekday} ${dateStr} · ${timeStr}`
}

export default function GanttChart({ resources, events, onDrop, onBlockClick, onToast }: Props) {
  const schedulerRef    = useRef<BryntumScheduler>(null)
  const ganttWrapperRef = useRef<HTMLDivElement>(null)
  const topScrollbarRef = useRef<HTMLDivElement>(null)
  const topPhantomRef   = useRef<HTMLDivElement>(null)
  const bryntumScrollEl = useRef<HTMLElement | null>(null)
  const isSyncing       = useRef(false)

  const [viewDay, setViewDay] = useState('Day 1–7 of 14')

  // Mutable mirror of events — used to look up original positions before a drop mutates them
  const eventsRef = useRef<FlightBlock[]>(events)

  // Stable reference — never recomputed on re-render.
  // Without useMemo, every React re-render (e.g. adding a change log entry)
  // passes a new array to Bryntum, causing it to reset event positions to the
  // original data and visually snap all moved blocks back.
  const bryntumEvents = useMemo(
    () => events.map(e => ({
      ...e,
      resourceId: e.tailId,
      name: e.flightNumber,
    })) as unknown as SchedulerEventModelConfig[],
    [events]   // events is a module-level constant — this only runs once
  )

  // ── Scroll sync setup ──────────────────────────────────────────────────────
  useEffect(() => {
    let removeListeners: (() => void) | undefined

    const timer = setTimeout(() => {
      const wrapper = ganttWrapperRef.current
      if (!wrapper) return

      let scrollEl: HTMLElement | null = null

      // Strategy 1 – virtual scroller for the timeline (non-locked) region
      const virtualScrollers = wrapper.querySelectorAll('.b-virtual-scroller')
      if (virtualScrollers.length > 0) {
        scrollEl = (
          Array.from(virtualScrollers).find(
            el => (el as HTMLElement).dataset.region !== 'locked'
          ) as HTMLElement | undefined
        ) ?? (virtualScrollers[virtualScrollers.length - 1] as HTMLElement)
      }

      // Strategy 2 – timeline body container
      if (!scrollEl) {
        scrollEl = wrapper.querySelector<HTMLElement>('.b-timeline-subgrid .b-grid-body-container')
      }
      // Strategy 3 – timeline subgrid itself
      if (!scrollEl) {
        scrollEl = wrapper.querySelector<HTMLElement>('.b-timeline-subgrid')
      }

      if (!scrollEl) return

      bryntumScrollEl.current = scrollEl

      if (topPhantomRef.current) {
        topPhantomRef.current.style.width = `${scrollEl.scrollWidth}px`
      }

      const topScrollbar = topScrollbarRef.current
      if (!topScrollbar) return

      const calcViewDay = (scrollLeft: number) => {
        const total  = scrollEl!.scrollWidth
        const client = scrollEl!.clientWidth
        if (total <= client) { setViewDay('Day 1–14 of 14'); return }
        const ppd     = total / 14
        const start   = Math.min(14, Math.floor(scrollLeft / ppd) + 1)
        const visible = Math.max(1, Math.ceil(client / ppd))
        const end     = Math.min(14, start + visible - 1)
        setViewDay(`Day ${start}–${end} of 14`)
      }

      const fromBryntum = () => {
        if (isSyncing.current) return
        isSyncing.current = true
        topScrollbar.scrollLeft = scrollEl!.scrollLeft
        calcViewDay(scrollEl!.scrollLeft)
        isSyncing.current = false
      }

      const fromTop = () => {
        if (isSyncing.current) return
        isSyncing.current = true
        scrollEl!.scrollLeft = topScrollbar.scrollLeft
        calcViewDay(topScrollbar.scrollLeft)
        isSyncing.current = false
      }

      scrollEl.addEventListener('scroll', fromBryntum, { passive: true })
      topScrollbar.addEventListener('scroll', fromTop, { passive: true })
      calcViewDay(0)

      removeListeners = () => {
        scrollEl!.removeEventListener('scroll', fromBryntum)
        topScrollbar.removeEventListener('scroll', fromTop)
      }
    }, 300)

    return () => {
      clearTimeout(timer)
      removeListeners?.()
    }
  }, [])

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const el = bryntumScrollEl.current
      if (!el) return

      switch (e.key) {
        case 'ArrowLeft':
          el.scrollLeft = Math.max(0, el.scrollLeft - 100)
          e.preventDefault()
          break
        case 'ArrowRight':
          el.scrollLeft += 100
          e.preventDefault()
          break
        case 'Home':
          el.scrollTo({ left: 0, behavior: 'smooth' })
          e.preventDefault()
          break
        case 'End':
          el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' })
          e.preventDefault()
          break
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // ── Navigation helpers ─────────────────────────────────────────────────────
  const scrollLeftBy = useCallback(() => {
    const el = bryntumScrollEl.current
    if (el) el.scrollTo({ left: Math.max(0, el.scrollLeft - 300), behavior: 'smooth' })
  }, [])

  const scrollRightBy = useCallback(() => {
    const el = bryntumScrollEl.current
    if (el) el.scrollTo({ left: el.scrollLeft + 300, behavior: 'smooth' })
  }, [])

  const scrollToStart = useCallback(() => {
    const el = bryntumScrollEl.current
    if (el) el.scrollTo({ left: 0, behavior: 'smooth' })
  }, [])

  // ── Event Renderer ─────────────────────────────────────────────────────────
  // Issue 4: dynamic label based on rendered pixel width
  const eventRenderer = useCallback(
    ({
      eventRecord,
      renderData,
    }: {
      eventRecord: SchedulerEventModel
      renderData: Record<string, unknown>
    }) => {
      const rec   = asFlight(eventRecord)
      const width = renderData['width'] as number | undefined

      renderData['style'] = [
        `background-color: ${rec.color};`,
        'border-radius: 3px;',
        'border: 1px solid rgba(255,255,255,0.15);',
        rec.type === 'maintenance' ? 'border: 2px dashed rgba(255,255,255,0.6);' : '',
      ].join(' ')

      // No text if very narrow; prefix only if medium; full label if wide enough
      if (width !== undefined && width < 35) return ''
      if (width !== undefined && width < 60) return rec.flightNumber.split('-')[0] ?? rec.flightNumber
      return rec.flightNumber
    },
    []
  )

  // ── Tooltip Template ───────────────────────────────────────────────────────
  const tooltipTemplate = useCallback(
    ({ eventRecord }: { eventRecord: SchedulerEventModel }) => {
      const rec = asFlight(eventRecord)

      function fmtTime(d: Date) {
        return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })
      }
      function fmtDate(d: Date) {
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
      }

      if (rec.type === 'maintenance') {
        return `
          <div style="padding:4px 2px;min-width:180px">
            <div style="font-weight:700;margin-bottom:6px;color:#f87171">🔧 Maintenance Check</div>
            <div style="color:#94a3b8;font-size:12px;line-height:1.8">
              <div>Tail: <b style="color:#e2e8f0">${rec.tailId}</b> (${rec.fleetType})</div>
              <div>Start: ${fmtDate(rec.startDate)} · ${fmtTime(rec.startDate)}</div>
              <div>End: &nbsp;&nbsp;${fmtDate(rec.endDate)} · ${fmtTime(rec.endDate)}</div>
              <div>Duration: <b style="color:#e2e8f0">${rec.durationLabel}</b></div>
              <div>Location: ${rec.origin}</div>
            </div>
          </div>`
      }

      if (rec.type === 'layover') {
        return `
          <div style="padding:4px 2px;min-width:180px">
            <div style="font-weight:700;margin-bottom:6px;color:#c084fc">🌙 Layover</div>
            <div style="color:#94a3b8;font-size:12px;line-height:1.8">
              <div>Tail: <b style="color:#e2e8f0">${rec.tailId}</b></div>
              <div>Airport: <b style="color:#e2e8f0">${rec.origin}</b></div>
              <div>Duration: <b style="color:#e2e8f0">${rec.durationLabel}</b></div>
            </div>
          </div>`
      }

      return `
        <div style="padding:4px 2px;min-width:200px">
          <div style="font-weight:700;margin-bottom:6px;color:#93c5fd">✈ ${rec.flightNumber}</div>
          <div style="color:#94a3b8;font-size:12px;line-height:1.8">
            <div>Route: <b style="color:#e2e8f0">${rec.origin} → ${rec.destination}</b></div>
            <div>Depart: ${fmtDate(rec.startDate)} · ${fmtTime(rec.startDate)}</div>
            <div>Arrive: ${fmtDate(rec.endDate)} · ${fmtTime(rec.endDate)}</div>
            <div>Duration: <b style="color:#e2e8f0">${rec.durationLabel}</b></div>
            <div>Tail: <b style="color:#e2e8f0">${rec.tailId}</b> (${rec.fleetType})</div>
            <div>Status:
              <b style="color:${rec.status === 'manual' ? '#f59e0b' : '#22c55e'}">
                ${rec.status === 'manual' ? '● Manually Changed' : '● Optimized'}
              </b>
            </div>
          </div>
        </div>`
    },
    []
  )

  // ── Pending drop ref ───────────────────────────────────────────────────────
  // Carries metadata from onBeforeEventDropFinalize → onEventDrop.
  // originalStart / originalResourceId are captured BEFORE Bryntum mutates the record.
  const pendingDropRef = useRef<{
    droppedId:          string
    flightNumber:       string
    originalResourceId: string
    originalStart:      Date
    originalEnd:        Date
    toTailId:           string
    toTailIdx:          number
  } | null>(null)

  // ── Step 1: capture original position, always allow the drop ──────────────
  // Validation is deferred to onEventDrop so the block moves visually first.
  // If invalid, onEventDrop rolls the block back via Bryntum's data API.
  const handleBeforeEventDropFinalize = useCallback(
    ({
      context,
    }: {
      context: {
        eventRecords:    SchedulerEventModel[]
        // These may or may not exist depending on Bryntum version — use defensively
        resourceRecord?: SchedulerResourceModel
        startResource?:  SchedulerResourceModel
        origStart?:      Date
        newResource:     SchedulerResourceModel
        valid:           boolean
      }
    }) => {
      pendingDropRef.current = null

      const droppedRec = asFlight(context.eventRecords[0])
      const newTailRec = asTail(context.newResource)

      // Resolve original resource: Bryntum 7.x exposes it as resourceRecord or startResource
      const origResource = context.resourceRecord ?? context.startResource
      const originalResourceId = origResource ? asTail(origResource).id : droppedRec.tailId

      // Resolve original start: context.origStart when available, else our local mirror
      const mirrorEvt = eventsRef.current.find(e => e.id === (droppedRec.id as string))
      const originalStart = new Date(
        (context.origStart ?? mirrorEvt?.startDate ?? droppedRec.startDate).getTime()
      )
      const originalEnd = new Date(
        mirrorEvt?.endDate.getTime()
          ?? (originalStart.getTime() + (droppedRec.endDate.getTime() - droppedRec.startDate.getTime()))
      )

      pendingDropRef.current = {
        droppedId:          droppedRec.id as string,
        flightNumber:       droppedRec.flightNumber,
        originalResourceId,
        originalStart,
        originalEnd,
        toTailId:           newTailRec.id,
        toTailIdx:          newTailRec.tailIdx,
      }

      // Always allow — validation and rollback happen in onEventDrop
    },
    []
  )

  // ── Step 2: validate AFTER block is visually moved; roll back if invalid ───
  const handleEventDrop = useCallback(
    async ({ eventRecords }: {
      eventRecords: SchedulerEventModel[]
    }) => {
      console.log('onEventDrop fired - drop committed by Bryntum')

      const pending = pendingDropRef.current
      if (!pending) {
        console.log('No pending drop - skipping')
        return
      }
      pendingDropRef.current = null

      const record   = eventRecords[0]
      const newStart = record.startDate as Date
      const newEnd   = record.endDate   as Date

      const isSameTail   = pending.originalResourceId === pending.toTailId
      const timeChanged  = pending.originalStart.getTime() !== newStart.getTime()
      const tailChanged  = !isSameTail

      // ── Same-tail time adjustment ──────────────────────────────────────────
      if (isSameTail) {
        if (!timeChanged) {
          console.log('No actual change - skipping log')
          return
        }
        console.log('Time adjustment - valid')
        record.set('status', 'manual')
        record.set('changedAt', new Date())
        eventsRef.current = eventsRef.current.map(e =>
          e.id === pending.droppedId
            ? { ...e, status: 'manual' as const, changedAt: new Date(), startDate: newStart, endDate: newEnd }
            : e
        )
        onDrop({
          flightNumber: pending.flightNumber,
          fromTail:     pending.originalResourceId,
          toTail:       pending.toTailId,
          originalTime: fmtEntryTime(pending.originalStart),
          newTime:      fmtEntryTime(newStart),
          changeType:   'time_change',
        })
        onToast('success', `✅ ${pending.flightNumber} time adjusted on ${pending.toTailId}`)
        return
      }

      // ── Different tail — run color-neighbor check at the new position ──────
      console.log('Different tail - running color check')

      const scheduler = schedulerRef.current?.instance as unknown as SchedulerInstance | undefined
      const newResource = scheduler?.resourceStore.getById(pending.toTailId)

      let isRejected = false
      if (scheduler && newResource) {
        const blockMid = (newStart.getTime() + newEnd.getTime()) / 2

        const targetEvents = scheduler.eventStore
          .getEventsForResource(newResource)
          .filter(e => e.id !== pending.droppedId)
          .map(asFlight)

        const leftNeighbor =
          targetEvents
            .filter(e => e.endDate.getTime() <= blockMid)
            .sort((a, b) => b.endDate.getTime() - a.endDate.getTime())[0] ?? null

        const rightNeighbor =
          targetEvents
            .filter(e => e.startDate.getTime() >= blockMid)
            .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())[0] ?? null

        const targetIdx = scheduler.resourceStore.indexOf(newResource)

        function getRowNeighbor(idx: number): FlightRecord | null {
          const resource = scheduler!.resourceStore.getAt(idx)
          if (!resource) return null
          return (
            scheduler!.eventStore
              .getEventsForResource(resource)
              .map(asFlight)
              .find(e => e.startDate.getTime() <= blockMid && e.endDate.getTime() >= blockMid)
            ?? null
          )
        }

        const neighbors = [
          leftNeighbor,
          rightNeighbor,
          getRowNeighbor(targetIdx - 1),
          getRowNeighbor(targetIdx + 1),
        ].filter((n): n is FlightRecord => n !== null)

        if (neighbors.length >= 2) {
          const first = neighbors[0].color
          isRejected = neighbors.every(n => n.color === first)
        }
      }

      if (isRejected) {
        // ── ROLLBACK — move block back to original position ──────────────────
        console.log('Invalid drop - rolling back')
        record.set('startDate',  pending.originalStart)
        record.set('endDate',    pending.originalEnd)
        record.set('resourceId', pending.originalResourceId)
        if (scheduler) {
          await scheduler.project.commitAsync()
        }
        onToast('error', '❌ Drop rejected — all neighboring blocks share the same color')
        return
      }

      // ── Valid tail change — commit and log ───────────────────────────────
      console.log('Valid drop - logging change')
      record.set('status', 'manual')
      record.set('changedAt', new Date())
      record.set('tailId',  pending.toTailId)
      record.set('tailIdx', pending.toTailIdx)
      eventsRef.current = eventsRef.current.map(e =>
        e.id === pending.droppedId
          ? {
              ...e,
              tailId:    pending.toTailId,
              tailIdx:   pending.toTailIdx,
              status:    'manual' as const,
              changedAt: new Date(),
              startDate: newStart,
              endDate:   newEnd,
            }
          : e
      )
      const toastMsg = timeChanged
        ? `✅ ${pending.flightNumber}: ${pending.originalResourceId} → ${pending.toTailId}, time adjusted`
        : `✅ ${pending.flightNumber} moved ${pending.originalResourceId} → ${pending.toTailId}`
      onDrop({
        flightNumber: pending.flightNumber,
        fromTail:     pending.originalResourceId,
        toTail:       pending.toTailId,
        originalTime: fmtEntryTime(pending.originalStart),
        newTime:      fmtEntryTime(newStart),
        changeType:   tailChanged ? 'tail_change' : 'time_change',
      })
      onToast('success', toastMsg)
    },
    [onDrop, onToast]
  )

  // ── Block click ────────────────────────────────────────────────────────────
  const handleEventClick = useCallback(
    ({ eventRecord }: { eventRecord: SchedulerEventModel }) => {
      const rec = asFlight(eventRecord)
      const block: FlightBlock = {
        id:            rec.id as string,
        tailIdx:       rec.tailIdx,
        tailId:        rec.tailId,
        flightNumber:  rec.flightNumber,
        type:          rec.type,
        origin:        rec.origin,
        destination:   rec.destination,
        startDate:     rec.startDate,
        endDate:       rec.endDate,
        durationLabel: rec.durationLabel as string,
        fleetType:     rec.fleetType,
        status:        rec.status,
        color:         rec.color,
        changedBy:     rec.changedBy,
        changedAt:     rec.changedAt,
      }
      onBlockClick(block)
    },
    [onBlockClick]
  )

  // ── Render ─────────────────────────────────────────────────────────────────
  const navBtnStyle: React.CSSProperties = {
    width:           28,
    height:          24,
    display:         'flex',
    alignItems:      'center',
    justifyContent:  'center',
    borderRadius:    4,
    border:          '1px solid #334155',
    background:      '#1e293b',
    color:           '#94a3b8',
    fontSize:        14,
    cursor:          'pointer',
    flexShrink:      0,
  }

  const floatBtnStyle: React.CSSProperties = {
    position:        'absolute',
    top:             '50%',
    transform:       'translateY(-50%)',
    zIndex:          20,
    width:           32,
    height:          48,
    display:         'flex',
    alignItems:      'center',
    justifyContent:  'center',
    borderRadius:    6,
    border:          '1px solid #334155',
    background:      'rgba(15,23,42,0.85)',
    color:           '#93c5fd',
    fontSize:        18,
    cursor:          'pointer',
    backdropFilter:  'blur(2px)',
    userSelect:      'none',
  }

  return (
    <div
      ref={ganttWrapperRef}
      style={{
        flex:               1,
        overflow:           'hidden',
        minWidth:           0,
        display:            'flex',
        flexDirection:      'column',
        position:           'relative',
        // BUG 3: promote to GPU layer for smoother horizontal scroll
        willChange:         'transform',
        transform:          'translateZ(0)',
        backfaceVisibility: 'hidden',
      }}
    >
      {/* ── Navigation bar ──────────────────────────────────────────────── */}
      <div
        style={{
          display:        'flex',
          alignItems:     'center',
          gap:            6,
          padding:        '0 8px',
          height:         34,
          background:     '#0f172a',
          borderBottom:   '1px solid #1e293b',
          flexShrink:     0,
        }}
      >
        <button onClick={scrollLeftBy}  style={navBtnStyle} title="Scroll left 300px  (← Key)">◀</button>
        <button onClick={scrollRightBy} style={navBtnStyle} title="Scroll right 300px  (→ Key)">▶</button>
        <button
          onClick={scrollToStart}
          style={{
            padding:        '3px 12px',
            height:         24,
            borderRadius:   4,
            border:         '1px solid #1e40af',
            background:     'rgba(30,64,175,0.2)',
            color:          '#93c5fd',
            fontSize:       11,
            fontWeight:     700,
            cursor:         'pointer',
            letterSpacing:  '0.03em',
          }}
          title="Jump to Day 1  (Home Key)"
        >
          Today
        </button>
        <span style={{ fontSize: 10, color: '#475569', marginLeft: 2 }}>← → Home End</span>

        <span
          style={{
            marginLeft:  'auto',
            fontSize:    11,
            color:       '#64748b',
            fontWeight:  500,
            whiteSpace:  'nowrap',
          }}
        >
          {viewDay}
        </span>
      </div>

      {/* ── Top duplicate scrollbar ─────────────────────────────────────── */}
      <div
        style={{
          display:      'flex',
          flexShrink:   0,
          background:   '#0f172a',
          borderBottom: '1px solid #1e293b',
        }}
      >
        <div style={{ width: RESOURCE_COL_W, flexShrink: 0 }} />
        <div ref={topScrollbarRef} className="gantt-top-scroll">
          <div ref={topPhantomRef} style={{ height: 1 }} />
        </div>
      </div>

      {/* ── Bryntum Scheduler ───────────────────────────────────────────── */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <BryntumScheduler
          ref={schedulerRef}
          resources={resources}
          events={bryntumEvents}
          startDate={SCENARIO_START}
          endDate={SCENARIO_END}
          viewPreset="hourAndDay"
          rowHeight={ROW_H}
          barMargin={4}
          columnLines={true}
          columns={[
            {
              type:           'resourceInfo',
              text:           'Tail / Fleet',
              width:          RESOURCE_COL_W,
              field:          'name',
              showEventCount: false,
              showImage:      false,
            },
          ]}
          eventRenderer={eventRenderer}
          eventTooltipFeature={{ template: tooltipTemplate }}
          eventEditFeature={false}
          dependenciesFeature={false}
          // Issue 3: disable Bryntum's built-in calendar picker / schedule tooltip
          scheduleTooltipFeature={false}
          timeAxisHeaderMenuFeature={false}
          eventDragFeature={{ constrainDragToTimeline: true }}
          // BUG 3: buffer 5× viewport width for smoother horizontal scroll
          bufferCoef={5}
          rowReorderFeature={false}
          stripeFeature={false}
          onBeforeEventDropFinalize={handleBeforeEventDropFinalize}
          onEventDrop={handleEventDrop}
          onEventClick={handleEventClick}
          height="100%"
        />
      </div>

      {/* ── Floating left/right scroll buttons (Issue 2) ─────────────────── */}
      <button
        onClick={scrollLeftBy}
        style={{ ...floatBtnStyle, left: RESOURCE_COL_W + 4 }}
        title="Scroll left 300px"
      >
        ‹
      </button>
      <button
        onClick={scrollRightBy}
        style={{ ...floatBtnStyle, right: 4 }}
        title="Scroll right 300px"
      >
        ›
      </button>
    </div>
  )
}
