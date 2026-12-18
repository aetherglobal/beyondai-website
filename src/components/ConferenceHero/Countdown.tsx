'use client'

import React, { useCallback, useSyncExternalStore } from 'react'

import { cn } from '@/utilities/ui'

const UNITS = [
  { key: 'days', label: 'Days', ms: 86_400_000 },
  { key: 'hours', label: 'Hours', ms: 3_600_000 },
  { key: 'minutes', label: 'Minutes', ms: 60_000 },
  { key: 'seconds', label: 'Seconds', ms: 1_000 },
] as const

const split = (remaining: number) => {
  let rest = Math.max(0, remaining)
  return UNITS.map((unit) => {
    const value = Math.floor(rest / unit.ms)
    rest -= value * unit.ms
    return { ...unit, value }
  })
}

const subscribe = (onChange: () => void) => {
  const id = window.setInterval(onChange, 1000)
  return () => window.clearInterval(id)
}

export const Countdown: React.FC<{ target: string; compact?: boolean; className?: string }> = ({
  target,
  compact = false,
  className,
}) => {
  const targetMs = new Date(target).getTime()
  const getSnapshot = useCallback(() => Math.floor(Date.now() / 1000), [])
  const nowSeconds = useSyncExternalStore(subscribe, getSnapshot, () => null)

  const parts = nowSeconds === null ? null : split(targetMs - nowSeconds * 1000)
  if (parts && parts.every((p) => p.value === 0)) return null

  const days = parts?.[0].value

  return (
    <div className={className}>
      {days !== undefined && (
        <p className="sr-only">
          Starts in {days} day{days === 1 ? '' : 's'}
        </p>
      )}
      <div
        aria-hidden="true"
        className={cn('flex items-start gap-2 sm:gap-3', compact ? 'flex-wrap' : 'justify-center')}
      >
        {UNITS.map((unit, i) => {
          const value = parts ? String(parts[i].value).padStart(2, '0') : '--'
          return (
            <React.Fragment key={unit.key}>
              {i > 0 && !compact && (
                <span className="hidden font-heading text-3xl text-foreground/50 sm:block sm:pt-4">
                  :
                </span>
              )}
              <div className="flex flex-col items-center gap-2">
                <div className="flex gap-1">
                  {value.split('').map((digit, d) => (
                    <span
                      key={d}
                      className={cn(
                        'inline-flex items-center justify-center border border-border font-heading font-semibold tabular-nums text-foreground',
                        compact
                          ? 'h-9 w-6 text-lg sm:h-10 sm:w-7 sm:text-xl'
                          : 'h-11 w-7 text-2xl sm:h-[4.5rem] sm:w-14 sm:text-5xl',
                      )}
                    >
                      {digit}
                    </span>
                  ))}
                </div>
                <span className="dateline text-muted-foreground">{unit.label}</span>
              </div>
            </React.Fragment>
          )
        })}
      </div>
    </div>
  )
}
