import { createRequire } from "node:module"

import { spinners } from "@asd14/node-utils/terminal"

import { formatVariables, writeFancy } from "./write-fancy.js"
import type {
  WriteFancyFormat,
  WriteFancyLevel,
  WriteFancyType,
} from "./write-fancy.js"
import { formatSince } from "../utils/time.js"
import type { DurationThresholds } from "../utils/time.js"

const require = createRequire(import.meta.url)

/** Options for {@link buildSpinner}. */
type SpinnerFactoryOptions = {
  namespace?: string
  level?: WriteFancyLevel
  format?: WriteFancyFormat
  output?: "stderr" | "stdout"
  hasColor: boolean
  thresholds?: DurationThresholds
  redactor?: (
    input: Record<PropertyKey, unknown>
  ) => Record<PropertyKey, unknown>
}

type SpinnerMethod = (
  message: string,
  variables?: Record<string, unknown>
) => void

/** Handle returned by `spinner.start`. */
type SpinnerHandle = {
  tick: (variables?: Record<string, unknown>) => void
  stop: SpinnerMethod
  stopError: SpinnerMethod
  stopWarn: SpinnerMethod
}

type SpinnerStartOptions = {
  total?: number
}

/** Spinner API exposed by the Node logger. */
type SpinnerInstance = {
  start: (
    message: string,
    variables?: Record<string, unknown>,
    options?: SpinnerStartOptions
  ) => SpinnerHandle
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
      | YoctoSpinnerFactory
      | { default?: YoctoSpinnerFactory }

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

/**
 * Build a spinner.
 *
 * When animated output is not available, or `yocto-spinner` is not installed,
 * this falls back to plain logs.
 *
 * @example
 * const spinner = buildSpinner({
 *   namespace: "sync",
 *   level: "info",
 *   format: "text",
 *   output: "stdout",
 *   hasColor: false,
 * })
 *
 * const task = spinner.start("Sync users", { batch: 1 }, { total: 3 })
 * task.tick({ id: "u_1" })
 * task.stop("done")
 */
const buildSpinner = ({
  namespace,
  level,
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

  return {
    start: (message, variables, { total } = {}) => {
      const startMs = performance.now()
      let current = 0

      const baseVariables =
        redactor && variables ? redactor(variables) : (variables ?? {})
      const baseVariablesString = formatVariables(baseVariables, hasColor)
      const baseText = baseVariablesString
        ? `${message} ${baseVariablesString}`
        : message

      const spinnerText = (tickVariablesString = "") => {
        const progress =
          total === undefined ? `[${current}]` : ` [${current}/${total}]`
        const tick = tickVariablesString ? ` ${tickVariablesString}` : ""
        return `${baseText}${progress}...${tick}`
      }

      if (yocto) {
        yocto.start(spinnerText())
      } else {
        writeFancy({
          type: "info",
          namespace,
          level,
          format,
          output,
          hasColor,
        })(spinnerText())
      }

      const stopWith = (
        type: WriteFancyType,
        stopMessage: string,
        stopVariables: Record<string, unknown> = {}
      ) => {
        if (yocto) {
          yocto.stop().clear()
        }

        const elapsed = formatSince(startMs, { hasColor, thresholds })
        writeFancy({ type, namespace, level, format, output, hasColor })(
          `${spinnerText()}${stopMessage} ${elapsed}`,
          stopVariables
        )
      }

      return {
        tick: tickVariables => {
          current++
          if (!yocto) {
            return
          }

          const tickVariablesString = tickVariables
            ? formatVariables(
                redactor ? redactor(tickVariables) : tickVariables,
                hasColor
              )
            : ""
          yocto.text = spinnerText(tickVariablesString)
        },
        stop: (message, variables) => {
          stopWith("success", message, variables)
        },
        stopError: (message, variables) => {
          stopWith("error", message, variables)
        },
        stopWarn: (message, variables) => {
          stopWith("warning", message, variables)
        },
      }
    },
  }
}

export { buildSpinner }
export type { SpinnerInstance, SpinnerHandle, SpinnerFactoryOptions }
