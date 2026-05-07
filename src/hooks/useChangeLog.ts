import { useState, useCallback } from 'react'
import type { ChangeLogEntry } from '../types'

type AddEntryInput = Omit<ChangeLogEntry, 'id' | 'changedAt'>

export function useChangeLog() {
  const [entries, setEntries] = useState<ChangeLogEntry[]>([])

  const addEntry = useCallback((entry: AddEntryInput) => {
    const newEntry: ChangeLogEntry = {
      ...entry,
      id: crypto.randomUUID(),
      changedAt: new Date(),
    }
    setEntries(prev => [newEntry, ...prev])
  }, [])

  const clearAll = useCallback(() => setEntries([]), [])

  return { entries, addEntry, clearAll }
}
