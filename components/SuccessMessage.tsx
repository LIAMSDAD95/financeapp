'use client'

import { useEffect } from 'react'

interface SuccessMessageProps {
  message: string
  onClose: () => void
  autoClose?: boolean
  autoCloseDelay?: number
}

export default function SuccessMessage({
  message,
  onClose,
  autoClose = true,
  autoCloseDelay = 5000,
}: SuccessMessageProps) {
  useEffect(() => {
    if (autoClose) {
      const timer = setTimeout(() => {
        onClose()
      }, autoCloseDelay)

      return () => clearTimeout(timer)
    }
  }, [autoClose, autoCloseDelay, onClose])

  return (
    <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-3 rounded-lg mb-4 flex items-center justify-between">
      <p className="text-sm">{message}</p>
      <button
        onClick={onClose}
        className="ml-4 text-green-400 hover:text-green-300 transition-colors"
        aria-label="Close"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  )
}

