import { formatDuration, round } from "@asd14/m/number"

/** Thresholds in milliseconds that grade a duration. */
type DurationThresholds = {
  /** The logger colors a duration below this threshold green. */
  good: number
  /**
   * The logger colors a duration below this threshold yellow. It colors a
   * longer duration red.
   */
  meh: number
}

/** How a duration compares to the thresholds. */
type DurationGrade = "good" | "meh" | "bad"

/**
 * Default thresholds for the time since the previous entry and the spinner
 * elapsed time.
 */
const DEFAULT_THRESHOLDS: DurationThresholds = { good: 100, meh: 500 }

/**
 * Decimal places of a duration in text, in seconds or below 100ms, and of the
 * spinner `elapsedMs`.
 */
const DURATION_DECIMALS = 2

/**
 * Round a duration in milliseconds to `DURATION_DECIMALS` decimals, for a JSON
 * entry and the spinner stats. `formatDurationText` rounds to
 * `DURATION_DECIMALS` too, so the text and the JSON show the same number.
 */
const roundDuration = round({ decimals: DURATION_DECIMALS })

/**
 * Grade a duration: `good` below `thresholds.good`, `meh` below
 * `thresholds.meh`, else `bad`.
 */
const gradeDuration = (
  durationMs: number,
  thresholds: DurationThresholds
): DurationGrade =>
  durationMs < thresholds.good
    ? "good"
    : durationMs < thresholds.meh
      ? "meh"
      : "bad"

/** Format a duration as text, eg. `0.24ms`, `842ms`, `1.26s` or `1m 5s`. */
const formatDurationText = formatDuration({
  decimals: DURATION_DECIMALS,
  rounding: round,
})

export { DEFAULT_THRESHOLDS, formatDurationText, gradeDuration, roundDuration }
export type { DurationGrade, DurationThresholds }
