import { fgGreen, fgRed, fgYellow } from "@asd14/node-utils/colors"
import { formatDuration } from "@asd14/node-utils/time"

/** Thresholds that pick the color of a duration. */
type DurationThresholds = {
  /** The logger colors a duration below this threshold green. */
  good: number
  /**
   * The logger colors a duration below this threshold yellow. It colors a
   * longer duration red.
   */
  meh: number
}

type FormatDurationOptions = {
  hasColor?: boolean
  thresholds?: DurationThresholds
  /** Decimal places for durations in seconds or below 100ms (default: 2). */
  decimals?: number
}

/** Default thresholds for `sinceLastCall` and the spinner elapsed time. */
const DEFAULT_THRESHOLDS: DurationThresholds = { good: 100, meh: 500 }

const DEFAULT_DECIMALS = 2

/**
 * Format a duration. When `hasColor` is true, color it from `thresholds`.
 */
const formatFancyDuration = (
  durationMs: number,
  options: FormatDurationOptions = {}
): string => {
  const {
    hasColor = true,
    thresholds = DEFAULT_THRESHOLDS,
    decimals = DEFAULT_DECIMALS,
  } = options

  const formatted = formatDuration(durationMs, { precision: decimals })

  if (!hasColor) {
    return formatted
  }

  return durationMs < thresholds.good
    ? fgGreen(formatted)
    : durationMs < thresholds.meh
      ? fgYellow(formatted)
      : fgRed(formatted)
}

export { formatFancyDuration, DEFAULT_THRESHOLDS }
export type { DurationThresholds, FormatDurationOptions }
