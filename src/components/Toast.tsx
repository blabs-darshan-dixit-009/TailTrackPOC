import { useEffect } from 'react'
import type { ToastItem } from '../types'

interface Props {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

export default function Toast({ toasts, onDismiss }: Props) {
  return (
    <div
      style={{
        position: 'fixed',
        top: 16,
        right: 16,
        zIndex: 99999,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        pointerEvents: 'none',
      }}
    >
      {toasts.map(t => (
        <ToastItem key={t.id} item={t} onDismiss={onDismiss} />
      ))}
    </div>
  )
}

function ToastItem({ item, onDismiss }: { item: ToastItem; onDismiss: (id: string) => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(item.id), 3000)
    return () => clearTimeout(timer)
  }, [item.id, onDismiss])

  const isSuccess = item.type === 'success'

  return (
    <div
      style={{
        padding: '10px 16px',
        borderRadius: 8,
        fontSize: 13,
        fontWeight: 600,
        color: '#fff',
        background: isSuccess ? '#16a34a' : '#dc2626',
        border: `1px solid ${isSuccess ? '#15803d' : '#b91c1c'}`,
        boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
        maxWidth: 360,
        pointerEvents: 'auto',
        lineHeight: 1.4,
      }}
    >
      {item.message}
    </div>
  )
}
