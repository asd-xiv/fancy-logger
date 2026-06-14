import { bgRed, fgGreen, fgYellow } from "@asd14/node-utils/colors"
import { formatHRTime } from "@asd14/node-utils/time"

/**
 * Format a duration in milliseconds.
 *
 * Uses `ms` below 1 second, `s` below 1 minute, and `m s` above.
 *
 * @example
 * formatMs(5) // => "5ms"
 * formatMs(1234) // => "1.234s"
 * formatMs(65000) // => "1m 5s"
 */
const formatMs = (ms: number): string => {
  if (ms >= 60_000) {
    const minutes = Math.floor(ms / 60_000)
    const seconds = Math.floor((ms % 60_000) / 1000)
    return `${minutes}m ${seconds}s`
  }

  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(3)}s`
  }

  return `${Math.round(ms)}ms`
}

type DurationThresholds = {
  /** Duration below this threshold prints green. */
  good: number
  /** Duration below this threshold prints yellow, otherwise red. */
  meh: number
}

/** Default duration thresholds for spinner stop output. */
const DEFAULT_THRESHOLDS: DurationThresholds = { good: 100, meh: 500 }

/**
 * Format elapsed time since a `performance.now()` start value.
 *
 * When `hasColor` is true, the output color follows `thresholds`.
 */
const formatSince = (
  startMs: number,
  options: { hasColor?: boolean; thresholds?: DurationThresholds } = {}
): string => {
  const { hasColor = true, thresholds = DEFAULT_THRESHOLDS } = options
  const deltaMs = performance.now() - startMs
  const formatted = `(${formatMs(deltaMs)})`

  if (!hasColor) return formatted

  return deltaMs < thresholds.good
    ? fgGreen(formatted)
    : deltaMs < thresholds.meh
      ? fgYellow(formatted)
      : bgRed(formatted)
}

export { formatHRTime, formatMs, formatSince, DEFAULT_THRESHOLDS }
export type { DurationThresholds }
