'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface KickButtonProps {
  onKick: () => void
  disabled?: boolean
  count?: number
  skinTone?: 'default' | 'light' | 'medium-light' | 'medium' | 'medium-dark' | 'dark'
}

export function KickButton({ onKick, disabled = false, count, skinTone = 'default' }: KickButtonProps) {
  const [isAnimating, setIsAnimating] = useState(false)
  const [showPlusOne, setShowPlusOne] = useState(false)

  // Map skin tone to emoji modifier
  const getBabyEmoji = () => {
    const skinToneMap: Record<string, string> = {
      'default': '👶',
      'light': '👶🏻',
      'medium-light': '👶🏼',
      'medium': '👶🏽',
      'medium-dark': '👶🏾',
      'dark': '👶🏿',
    }
    return skinToneMap[skinTone] || '👶'
  }

  const handleKick = () => {
    if (disabled) return

    setIsAnimating(true)
    setShowPlusOne(true)

    // Best-effort haptic on supported browsers (Android generally; iOS may be limited)
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([20, 30, 20])
    }

    onKick()

    // Reset animations
    setTimeout(() => setIsAnimating(false), 300)
    setTimeout(() => setShowPlusOne(false), 800)
  }

  return (
    <div className="relative flex items-center justify-center">
      {/* Floating +1 animation */}
      {showPlusOne && (
        <div className="absolute top-0 z-10 float-up text-4xl font-bold text-primary">
          +1
        </div>
      )}

      {/* Main kick button */}
      <button
        onClick={handleKick}
        disabled={disabled}
        className={cn(
          'relative w-72 h-72 sm:w-80 sm:h-80 rounded-full bg-gradient-to-br from-primary to-primary/80',
          'shadow-2xl hover:shadow-3xl transition-all duration-200',
          'active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed',
          'flex items-center justify-center',
          'text-primary-foreground font-bold text-4xl',
          'focus:outline-none focus:ring-4 focus:ring-primary/30',
          isAnimating && 'animate-kick-pulse'
        )}
        aria-label="Record a kick"
      >
        <div className="flex flex-col items-center gap-2">
          <div className="text-6xl">{getBabyEmoji()}</div>
          <div className="text-2xl tracking-wide">TAP</div>
        </div>

        {typeof count === 'number' && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-primary-foreground/95 text-sm font-semibold tabular-nums">
            {count} {count === 1 ? 'kick' : 'kicks'} 🦶
          </div>
        )}

        {/* Ripple effect on click */}
        {isAnimating && (
          <div className="absolute inset-0 rounded-full bg-white/30 animate-ping" />
        )}
      </button>
    </div>
  )
}

