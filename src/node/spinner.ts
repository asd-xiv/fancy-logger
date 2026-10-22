import { fgGreen, fgRed, fgYellow } from "@asd14/node-utils/colors"
import { round } from "@asd14/node-utils/math"
import { spinners } from "@asd14/node-utils/terminal"
import yoctoSpinner from "yocto-spinner"

import type { FancyFormat, FancyType } from "../const.js"
import { writeNodeFancy } from "./write-fancy.js"
import { formatVariables } from "../utils/format-variables.js"
import { formatFancyDuration } from "../utils/time.js"
import type { DurationThresholds } from "../utils/time.js"

/** Options for {@link buildSpinner}. */
type SpinnerFactoryOptions = {
  namespace?: string
  format?: FancyFormat
  hasColor: boolean
  canAnimate: boolean
  thresholds?: DurationThresholds
  redactor?: (
    input: Record<PropertyKey, unknown>
  ) => Record<PropertyKey, unknown>
}

type SpinnerContext = Record<string, unknown>

type SpinnerOutcome = "success" | "warn" | "error"

type SpinnerCounts = {
  success: number
  warn: number
  error: number
}

type SpinnerStartOptions = {
  context?: SpinnerContext
  total?: number
  stopLabel?: string
}

type SpinnerStopOptions = {
  label?: string
  context?: SpinnerContext
}

type SpinnerStopStats = {
  processedCount: number
  expectedTotalCount?: number
  successCount: number
  warningCount: number
  errorCount: number
  /** Time from `start` to `stop`, rounded to 2 decimals. */
  elapsedMs: number
}

const ELAPSED_MS_DECIMALS = 2

/** The task that `spinner.start` returns. */
type SpinnerHandle = {
  setCurrent: (context?: SpinnerContext) => void
  tick: (type?: SpinnerOutcome) => void
  stop: (options?: SpinnerStopOptions) => SpinnerStopStats
}

/** Spinner API exposed by the Node logger. */
type SpinnerInstance = {
  start: (message: string, options?: SpinnerStartOptions) => SpinnerHandle
}

const formatOutcomeMarker = (
  outcome: SpinnerOutcome,
  count: number,
  options: { hasColor: boolean }
): string => {
  const marker =
    outcome === "success"
      ? `✔${count}`
      : outcome === "warn"
        ? `⚠${count}`
        : `✘${count}`

  if (!options.hasColor) {
    return marker
  }

  return outcome === "success"
    ? fgGreen(marker)
    : outcome === "warn"
      ? fgYellow(marker)
      : fgRed(marker)
}

const formatProgress = (
  current: number,
  total: number | undefined,
  counts: SpinnerCounts,
  options: { hasColor: boolean }
): string => {
  const progress = total === undefined ? `${current}` : `${current}/${total}`
  const hasIssues = counts.warn > 0 || counts.error > 0

  if (!hasIssues) {
    return `[${progress}]`
  }

  const markers: string[] = []
  if (counts.success > 0) {
    markers.push(formatOutcomeMarker("success", counts.success, options))
  }
  if (counts.warn > 0) {
    markers.push(formatOutcomeMarker("warn", counts.warn, options))
  }
  if (counts.error > 0) {
    markers.push(formatOutcomeMarker("error", counts.error, options))
  }

  return `[${progress}: ${markers.join(" ")}]`
}

const findFinalType = ({ warn, error }: SpinnerCounts): FancyType => {
  if (error > 0) {
    return "error"
  }

  if (warn > 0) {
    return "warning"
  }

  return "success"
}

/**
 * The running task, one per process across all loggers. Two animations on one
 * terminal repaint the same line.
 */
let activeTask: object | undefined
let activeTaskMessage = ""
let hasWarnedOverlap = false

/**
 * Emit one process warning, the first time a task starts while another runs.
 * Node writes the warning, not the logger. The app can catch it with
 * `process.on("warning")` or silence it with `--no-warnings`.
 */
const warnOverlap = (message: string): void => {
  if (hasWarnedOverlap) {
    return
  }

  hasWarnedOverlap = true
  process.emitWarning(
    `Task "${message}" started while task "${activeTaskMessage}" runs. The new task writes plain entries`,
    { code: "FANCY_LOGGER_SPINNER_OVERLAP" }
  )
}

/**
 * Build a spinner.
 *
 * A task that starts when no task runs takes the running slot. It animates
 * with `yocto-spinner` when `canAnimate` is true. A task that starts while
 * another runs writes plain entries. The first such task in the process emits
 * a warning. A plain task writes one entry at `start` and one at `stop`. Its
 * `setCurrent` and `tick` only count.
 */
const buildSpinner = ({
  namespace,
  format,
  hasColor,
  canAnimate,
  thresholds,
  redactor,
}: SpinnerFactoryOptions): SpinnerInstance => {
  const sanitizeContext = (input: SpinnerContext): SpinnerContext =>
    redactor ? redactor(input) : input

  return {
    start: (
      message,
      { context: startContext = {}, total, stopLabel }: SpinnerStartOptions = {}
    ) => {
      const startMs = performance.now()
      const task = {}
      let stopStats: SpinnerStopStats | undefined

      if (activeTask === undefined) {
        activeTask = task
        activeTaskMessage = message
      } else {
        warnOverlap(message)
      }

      const yocto =
        activeTask === task && canAnimate
          ? yoctoSpinner({
              spinner: {
                frames: [...spinners.bouncingBar.frames],
                interval: 100,
              },
            })
          : undefined
      let current = 0
      const counts: SpinnerCounts = {
        success: 0,
        warn: 0,
        error: 0,
      }

      const baseContext = sanitizeContext(startContext)
      let currentContext: SpinnerContext = {}

      const spinnerText = () => {
        const contextText = formatVariables(
          { ...baseContext, ...currentContext },
          hasColor
        )
        const progressText = formatProgress(current, total, counts, {
          hasColor,
        })

        return `${message}${contextText.length === 0 ? "" : ` ${contextText}`} ${progressText}`
      }

      if (yocto) {
        yocto.start(spinnerText())
      } else {
        writeNodeFancy({
          type: "info",
          namespace,
          format,
          hasColor,
        })(spinnerText())
      }

      return {
        setCurrent: (context = {}) => {
          if (stopStats) {
            return
          }

          currentContext = sanitizeContext(context)

          if (!yocto) {
            return
          }

          yocto.text = spinnerText()
        },
        tick: (type: SpinnerOutcome = "success") => {
          if (stopStats) {
            return
          }

          current++
          counts[type]++

          if (!yocto) {
            return
          }

          yocto.text = spinnerText()
        },
        stop: ({ label, context = {} }: SpinnerStopOptions = {}) => {
          if (stopStats) {
            return stopStats
          }

          if (yocto) {
            yocto.stop()
          }

          if (activeTask === task) {
            activeTask = undefined
          }

          const elapsedMs = round(performance.now() - startMs, {
            decimals: ELAPSED_MS_DECIMALS,
          })
          const elapsed = formatFancyDuration(elapsedMs, {
            hasColor,
            thresholds,
            decimals: ELAPSED_MS_DECIMALS,
          })
          const finalType = findFinalType(counts)
          const finalLabel = label ?? stopLabel ?? "done"
          const stopContext = sanitizeContext(context)
          const contextText = formatVariables(
            { ...baseContext, ...stopContext },
            hasColor
          )
          const progressText = formatProgress(current, total, counts, {
            hasColor,
          })

          writeNodeFancy({
            type: finalType,
            namespace,
            format,
            hasColor,
          })(
            `${message}…${finalLabel}${contextText.length === 0 ? "" : ` ${contextText}`} ${progressText}`,
            {},
            { sinceLastCall: elapsed }
          )

          stopStats = {
            processedCount: current,
            expectedTotalCount: total,
            successCount: counts.success,
            warningCount: counts.warn,
            errorCount: counts.error,
            elapsedMs,
          }

          return stopStats
        },
      }
    },
  }
}

export { buildSpinner }
export type {
  SpinnerInstance,
  SpinnerHandle,
  SpinnerFactoryOptions,
  SpinnerStartOptions,
  SpinnerStopOptions,
  SpinnerStopStats,
  SpinnerOutcome,
}
