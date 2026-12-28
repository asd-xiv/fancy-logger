import { filter, join, map } from "@asd14/m/array"
import { not, pipe } from "@asd14/m/function"
import { isEmpty } from "@asd14/m/string"
import yoctoSpinner from "yocto-spinner"

import { formatVariables } from "./utils/format-text.js"
import { style } from "./utils/terminal.js"
import { roundDuration } from "#self/utils/duration.ts"
import type { WriteEntryFn } from "#self/utils/entry.ts"
import type { FancyFormat } from "#self/utils/format.ts"
import type { FancyType } from "#self/utils/level.ts"
import type { LogVariables } from "#self/utils/variables.ts"

/** Options for {@link buildSpinner}. */
type SpinnerFactoryOptions = {
  /**
   * In text, the spinner writes the context and the progress into the line of
   * a task. In JSON, it writes them as variables, so a log platform can query
   * them.
   */
  format: FancyFormat
  hasColor: boolean
  canAnimate: boolean
  /** Turn a context into plain, redacted data, as the logger does with variables. */
  toLogVariables: (variables: LogVariables) => LogVariables
  writeEntry: WriteEntryFn
}

type SpinnerContext = Record<string, unknown>

/** The outcomes of a tick, in the order the progress shows their counts. */
const OUTCOMES = ["success", "warn", "error"] as const

type SpinnerOutcome = (typeof OUTCOMES)[number]

type SpinnerCounts = {
  success: number
  warn: number
  error: number
}

type SpinnerStartOptions = {
  /**
   * The variables of the task, on each line and on the stop entry.
   *
   * @default {}
   */
  context?: SpinnerContext
  /** The expected item count. The progress shows `[2/3]` with it, `[2]` without. */
  total?: number
  /**
   * The text after the message on the stop entry, eg. `Sync users…done`.
   *
   * @default "done"
   */
  stopLabel?: string
}

type SpinnerStopOptions = {
  /**
   * The text after the message on the stop entry.
   *
   * @default `stopLabel`, else "done"
   */
  label?: string
  /**
   * Variables added to the `start` context on the stop entry.
   *
   * @default {}
   */
  context?: SpinnerContext
}

type SpinnerStopStats = {
  /** The tick count. */
  processedCount: number
  /** The `total` of `start`. */
  expectedTotalCount?: number
  /** The count of `success` ticks. */
  successCount: number
  /** The count of `warn` ticks. */
  warnCount: number
  /** The count of `error` ticks. */
  errorCount: number
  /** Time from `start` to `stop`, rounded to 2 decimals. */
  elapsedMs: number
}

/** The task that `spinner.start` returns. */
type SpinnerTask = {
  /**
   * Set the context of the current item. The animated line shows the `start`
   * context, then this one. Each call replaces the previous context. The stop
   * entry does not show it. A plain task, or a task after `stop`, ignores the
   * call.
   */
  setCurrent: (context?: SpinnerContext) => void
  /** Count one item. */
  tick: (outcome?: SpinnerOutcome) => void
  /** Write the stop entry, and return the stats of the task. */
  stop: (options?: SpinnerStopOptions) => SpinnerStopStats
}

/** Track a task that processes many items in the Node logger. */
type SpinnerInstance = {
  /** Start a task. */
  start: (message: string, options?: SpinnerStartOptions) => SpinnerTask
}

/** The icon before the count of each outcome, eg. `✔1`. */
const OUTCOMES_TO_ICON: Record<SpinnerOutcome, string> = {
  success: "✔",
  warn: "⚠",
  error: "✘",
}

/** The color of each outcome count. */
const OUTCOMES_TO_COLOR_FN: Record<SpinnerOutcome, (text: string) => string> = {
  success: style("green"),
  warn: style("yellow"),
  error: style("red"),
}

/**
 * The frames of the animation, from the `bouncingBar` spinner of
 * [cli-spinners](https://github.com/sindresorhus/cli-spinners) (MIT).
 */
const BOUNCING_BAR_FRAMES = [
  "[    ]",
  "[=   ]",
  "[==  ]",
  "[=== ]",
  "[ ===]",
  "[  ==]",
  "[   =]",
  "[    ]",
  "[   =]",
  "[  ==]",
  "[ ===]",
  "[====]",
  "[=== ]",
  "[==  ]",
  "[=   ]",
]

const formatProgress = (
  current: number,
  total: number | undefined,
  counts: SpinnerCounts,
  { hasColor }: { hasColor: boolean }
): string => {
  const progress = total === undefined ? `${current}` : `${current}/${total}`
  const hasIssues = counts.warn > 0 || counts.error > 0

  if (!hasIssues) {
    return `[${progress}]`
  }

  const markers = pipe(
    filter((outcome: SpinnerOutcome) => counts[outcome] > 0),
    map(outcome => {
      const marker = `${OUTCOMES_TO_ICON[outcome]}${counts[outcome]}`
      return hasColor ? OUTCOMES_TO_COLOR_FN[outcome](marker) : marker
    }),
    join(" ")
  )(OUTCOMES)

  return `[${progress}: ${markers}]`
}

/** Turn the counters of a task into the stats that `stop` returns. */
const toTaskStats = (
  current: number,
  total: number | undefined,
  counts: SpinnerCounts
): Omit<SpinnerStopStats, "elapsedMs"> => ({
  processedCount: current,
  expectedTotalCount: total,
  successCount: counts.success,
  warnCount: counts.warn,
  errorCount: counts.error,
})

const toStopType = ({ warn, error }: SpinnerCounts): FancyType => {
  if (error > 0) {
    return "error"
  }

  if (warn > 0) {
    return "warn"
  }

  return "success"
}

/**
 * The active task, one per process across all loggers. Two animations would
 * repaint the same terminal line.
 */
let activeTask: { message: string } | undefined
let hasWarnedOverlap = false

/**
 * Emit one process warning, the first time a task starts while another runs.
 * Node writes the warning, not the logger. The app can catch it with
 * `process.on("warning")` or silence it with `--no-warnings`.
 */
const warnOverlap = (message: string, activeMessage: string): void => {
  if (hasWarnedOverlap) {
    return
  }

  hasWarnedOverlap = true
  process.emitWarning(
    `Task "${message}" started while task "${activeMessage}" runs. The new task writes plain entries`,
    { code: "FANCY_LOGGER_SPINNER_OVERLAP" }
  )
}

/**
 * Build a spinner. It writes its entries with `writeEntry`.
 *
 * A task that starts when no task runs becomes the active task. It animates
 * with `yocto-spinner` when `canAnimate` is true. A task writes plain entries
 * when another task runs, or when `canAnimate` is false. The first task that
 * starts while another runs emits a warning. A plain task writes one entry at
 * `start` and one at `stop`, ignores `setCurrent`, and its `tick` only counts.
 */
const buildSpinner = ({
  format,
  hasColor,
  canAnimate,
  toLogVariables,
  writeEntry,
}: SpinnerFactoryOptions): SpinnerInstance => {
  return {
    start: (
      message,
      { context: startContext = {}, total, stopLabel }: SpinnerStartOptions = {}
    ) => {
      const startMs = performance.now()
      const task = { message }
      let stopStats: SpinnerStopStats | undefined

      if (activeTask === undefined) {
        activeTask = task
      } else {
        warnOverlap(message, activeTask.message)
      }

      const yocto =
        activeTask === task && canAnimate
          ? yoctoSpinner({
              spinner: {
                frames: BOUNCING_BAR_FRAMES,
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

      /** Format the line of the task: the prefix, the context, the progress. */
      const formatTaskLine = (prefix: string, context: SpinnerContext) => {
        const contextText = formatVariables(context, { hasColor })
        const progressText = formatProgress(current, total, counts, {
          hasColor,
        })

        return pipe(
          filter(not<string>(isEmpty)),
          join(" ")
        )([prefix, contextText, progressText])
      }

      /** Turn a prefix and a context into the message and variables of an entry. */
      const toTaskEntry = (prefix: string, context: SpinnerContext) =>
        format === "json"
          ? {
              message: prefix,
              variables: { ...context, ...toTaskStats(current, total, counts) },
            }
          : {
              message: formatTaskLine(prefix, toLogVariables(context)),
              variables: {},
            }

      // The context the animated line shows. `start` converts it, then each
      // `setCurrent`
      let lineContext: SpinnerContext = {}

      if (yocto) {
        lineContext = toLogVariables(startContext)
        yocto.start(formatTaskLine(message, lineContext))
      } else {
        writeEntry({ type: "info", ...toTaskEntry(message, startContext) })
      }

      return {
        setCurrent: (context = {}) => {
          if (stopStats) {
            return
          }

          if (!yocto) {
            return
          }

          lineContext = toLogVariables({ ...startContext, ...context })
          yocto.text = formatTaskLine(message, lineContext)
        },
        tick: (outcome: SpinnerOutcome = "success") => {
          if (stopStats) {
            return
          }

          current++
          counts[outcome]++

          if (!yocto) {
            return
          }

          yocto.text = formatTaskLine(message, lineContext)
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

          const elapsedMs = roundDuration(performance.now() - startMs)
          const resolvedLabel = label ?? stopLabel ?? "done"

          writeEntry({
            type: toStopType(counts),
            ...toTaskEntry(`${message}…${resolvedLabel}`, {
              ...startContext,
              ...context,
            }),
            sinceSpinnerStartMs: elapsedMs,
          })

          stopStats = { ...toTaskStats(current, total, counts), elapsedMs }

          return stopStats
        },
      }
    },
  }
}

export { buildSpinner }
export type { SpinnerInstance }
