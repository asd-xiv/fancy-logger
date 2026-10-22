import { createRequire } from "node:module"

import { fgGreen, fgRed, fgYellow } from "@asd14/node-utils/colors"
import { round } from "@asd14/node-utils/math"
import { spinners } from "@asd14/node-utils/terminal"

import type { FancyFormat, FancyType } from "../const.js"
import { writeNodeFancy } from "./write-fancy.js"
import { formatVariables } from "../utils/format-variables.js"
import { formatFancyDuration } from "../utils/time.js"
import type { DurationThresholds } from "../utils/time.js"

const require = createRequire(import.meta.url)

/** Options for {@link buildSpinner}. */
type SpinnerFactoryOptions = {
  namespace?: string
  format?: FancyFormat
  output?: "stderr" | "stdout"
  hasColor: boolean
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

/** Handle returned by `spinner.start`. */
type SpinnerHandle = {
  setCurrent: (context?: SpinnerContext) => void
  tick: (type?: SpinnerOutcome) => void
  stop: (options?: SpinnerStopOptions) => SpinnerStopStats
}

/** Spinner API exposed by the Node logger. */
type SpinnerInstance = {
  start: (message: string, options?: SpinnerStartOptions) => SpinnerHandle
}

type YoctoSpinnerInstance = {
  start: (text: string) => void
  stop: () => { clear: () => void }
  text: string
}

type YoctoSpinnerFactory = (options: {
  spinner: {
    frames: string[]
    interval: number
  }
}) => YoctoSpinnerInstance

const findYoctoSpinnerFactory = (): YoctoSpinnerFactory | undefined => {
  try {
    const imported = require("yocto-spinner") as
      YoctoSpinnerFactory | { default?: YoctoSpinnerFactory }

    if (typeof imported === "function") {
      return imported
    }

    if (
      typeof imported === "object" &&
      typeof imported.default === "function"
    ) {
      return imported.default
    }

    return undefined
  } catch {
    return undefined
  }
}

const formatOutcomeMarker = (
  outcome: SpinnerOutcome,
  count: number,
  options: { hasColor: boolean; format: FancyFormat | undefined }
): string => {
  const marker =
    outcome === "success"
      ? `✔${count}`
      : outcome === "warn"
        ? `⚠${count}`
        : `✘${count}`

  if (!options.hasColor || options.format !== "text") {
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
  options: { hasColor: boolean; format: FancyFormat | undefined }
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
 * Build a spinner.
 *
 * Animate with `yocto-spinner` when the output can show color and the package
 * is installed. Else write one plain entry at `start` and one at `stop`.
 * `setCurrent` and `tick` write nothing.
 */
const buildSpinner = ({
  namespace,
  format,
  output,
  hasColor,
  thresholds,
  redactor,
}: SpinnerFactoryOptions): SpinnerInstance => {
  const buildYoctoSpinner = hasColor ? findYoctoSpinnerFactory() : undefined

  const yocto = buildYoctoSpinner
    ? buildYoctoSpinner({
        spinner: {
          frames: [...spinners.bouncingBar.frames],
          interval: 100,
        },
      })
    : undefined

  const sanitizeContext = (input: SpinnerContext): SpinnerContext =>
    redactor ? redactor(input) : input

  return {
    start: (
      message,
      { context: startContext = {}, total, stopLabel }: SpinnerStartOptions = {}
    ) => {
      const startMs = performance.now()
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
          format,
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
          output,
          hasColor,
        })(spinnerText())
      }

      return {
        setCurrent: (context = {}) => {
          currentContext = sanitizeContext(context)

          if (!yocto) {
            return
          }

          yocto.text = spinnerText()
        },
        tick: (type: SpinnerOutcome = "success") => {
          current++
          counts[type]++

          if (!yocto) {
            return
          }

          yocto.text = spinnerText()
        },
        stop: ({ label, context = {} }: SpinnerStopOptions = {}) => {
          if (yocto) {
            yocto.stop().clear()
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
            format,
          })

          writeNodeFancy({
            type: finalType,
            namespace,
            format,
            output,
            hasColor,
          })(
            `${message}…${finalLabel}${contextText.length === 0 ? "" : ` ${contextText}`} ${progressText}`,
            {},
            { sinceLastCall: elapsed }
          )

          return {
            processedCount: current,
            expectedTotalCount: total,
            successCount: counts.success,
            warningCount: counts.warn,
            errorCount: counts.error,
            elapsedMs,
          }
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
