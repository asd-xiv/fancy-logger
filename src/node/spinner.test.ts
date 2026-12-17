import { deepEqual, equal, match } from "node:assert/strict"
import { afterEach, beforeEach, describe, test } from "node:test"

import { buildSpinner } from "./spinner.js"
import { formatTextEntry } from "./utils/format-text.js"
import { DEFAULT_THRESHOLDS } from "#self/utils/duration.ts"
import type { WriteEntryFn } from "#self/utils/entry.ts"

let STDERR_OUTPUT: string[] = []

const originalStderrWrite = process.stderr.write.bind(process.stderr)
const originalPerformanceNow = performance.now.bind(performance)

/** Set the time `performance.now` returns, until the next call of `setNow`. */
const setNow = (ms: number): void => {
  performance.now = () => ms
}

beforeEach(() => {
  STDERR_OUTPUT = []

  const writeMock: typeof process.stderr.write = chunk => {
    STDERR_OUTPUT.push(
      typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8")
    )

    return true
  }

  process.stderr.write = writeMock
})

afterEach(() => {
  process.stderr.write = originalStderrWrite
  performance.now = originalPerformanceNow
})

/** Write an entry as the Node logger does in text format, without color. */
const writeTestEntry: WriteEntryFn = entry => {
  process.stderr.write(
    `${formatTextEntry(
      { ...entry, namespace: "test" },
      { hasColor: false, thresholds: DEFAULT_THRESHOLDS }
    )}\n`
  )
}

describe("node/spinner :: buildSpinner :: valid", () => {
  test("given [one error tick] should [write the stop entry as error]", () => {
    const spinner = buildSpinner({
      format: "text",
      toLogVariables: variables => variables,
      writeEntry: writeTestEntry,
      hasColor: false,
      canAnimate: false,
    })

    const task = spinner.start("Sync users", {
      context: { batch: 1 },
      total: 2,
      stopLabel: "Sync complete",
    })

    task.setCurrent({ user: "user-1" })
    task.tick()
    task.setCurrent({ user: "user-2" })
    task.tick("error")
    task.stop({ context: { run: 1 } })

    const output = STDERR_OUTPUT.join("")

    match(output, /INF test: Sync users batch=1 \[0\/2]/)
    equal(output.includes("[0/2]…"), false)
    match(
      output,
      /ERR test: Sync users…Sync complete batch=1 run=1 \[2\/2: ✔1 ✘1] [^\n]+/
    )
    equal(/\(\d/.test(output), false)
  })

  test("given [color and a warn tick] should [color the warn count yellow]", () => {
    const spinner = buildSpinner({
      format: "text",
      toLogVariables: variables => variables,
      writeEntry: writeTestEntry,
      hasColor: true,
      canAnimate: false,
    })

    const task = spinner.start("Sync users", { total: 1 })
    task.tick("warn")
    task.stop()

    match(STDERR_OUTPUT.join(""), /\[1\/1: \u001B\[33m⚠1\u001B\[39m]/)
  })

  test("given [warn ticks and no error tick] should [write the stop entry as warn, and count them in warnCount]", () => {
    const spinner = buildSpinner({
      format: "text",
      toLogVariables: variables => variables,
      writeEntry: writeTestEntry,
      hasColor: false,
      canAnimate: false,
    })

    const task = spinner.start("Sync users", {
      context: { batch: 2 },
      total: 1,
      stopLabel: "Sync complete",
    })

    task.tick("warn")
    const stats = task.stop({ label: "Sync finished with warnings" })

    const output = STDERR_OUTPUT.join("")

    equal(stats.warnCount, 1)

    match(
      output,
      /WRN test: Sync users…Sync finished with warnings batch=2 \[1\/1: ⚠1] [^\n]+/
    )
    equal(/\(\d/.test(output), false)
  })

  test("given [stop without a label] should [write the stopLabel from start]", () => {
    const spinner = buildSpinner({
      format: "text",
      toLogVariables: variables => variables,
      writeEntry: writeTestEntry,
      hasColor: false,
      canAnimate: false,
    })

    const task = spinner.start("Sync users", {
      context: { batch: 3 },
      total: 1,
      stopLabel: "Sync complete",
    })

    task.tick("warn")
    task.stop()

    const output = STDERR_OUTPUT.join("")

    match(
      output,
      /WRN test: Sync users…Sync complete batch=3 \[1\/1: ⚠1] [^\n]+/
    )
    equal(/\(\d/.test(output), false)
  })

  test("given [a start and a stop context] should [merge them, then pass them to toLogVariables once]", () => {
    const spinner = buildSpinner({
      format: "text",
      toLogVariables: variables => ({ keys: Object.keys(variables).join(",") }),
      writeEntry: writeTestEntry,
      hasColor: false,
      canAnimate: false,
    })

    const task = spinner.start("Sync users", { context: { batch: 3 } })
    task.stop({ context: { page: 2 } })

    match(STDERR_OUTPUT.at(-1) ?? "", /Sync users…done keys=batch,page /)
  })

  test("given [12.3456ms between start and stop] should [return elapsedMs 12.35]", () => {
    setNow(0)
    const spinner = buildSpinner({
      format: "text",
      toLogVariables: variables => variables,
      writeEntry: writeTestEntry,
      hasColor: false,
      canAnimate: false,
    })

    const task = spinner.start("Sync users")
    setNow(12.3456)
    const stats = task.stop()

    equal(stats.elapsedMs, 12.35)
  })
})

describe("node/spinner :: buildSpinner :: edge", () => {
  // The spinner emits the overlap warning once per process, so this test must
  // start the first overlap of this file
  test("given [a start while another task runs] should [warn once and write plain entries for the new task]", async () => {
    const warnings: string[] = []
    const collectWarning = (warning: Error): void => {
      warnings.push(
        `${"code" in warning ? String(warning.code) : ""} ${warning.message}`
      )
    }
    process.on("warning", collectWarning)

    try {
      const spinner = buildSpinner({
        format: "text",
        toLogVariables: variables => variables,
        writeEntry: writeTestEntry,
        hasColor: false,
        canAnimate: false,
      })

      const task = spinner.start("Sync users")
      const subTask = spinner.start("Sync orders", { total: 2 })
      const otherTask = spinner.start("Sync carts")
      subTask.tick()
      subTask.tick("error")
      const stats = subTask.stop()
      otherTask.stop()
      task.stop()
      // Node emits a warning on the next tick
      await new Promise(resolve => {
        setImmediate(resolve)
      })

      deepEqual(warnings, [
        'FANCY_LOGGER_SPINNER_OVERLAP Task "Sync orders" started while task "Sync users" runs. The new task writes plain entries',
      ])
      match(STDERR_OUTPUT.join(""), /INF test: Sync orders \[0\/2]/)
      match(STDERR_OUTPUT.join(""), /ERR test: Sync orders…done \[2\/2: ✔1 ✘1]/)
      equal(stats.processedCount, 2)
      equal(stats.errorCount, 1)
    } finally {
      process.off("warning", collectWarning)
    }
  })

  test("given [a stopped task] should [ignore setCurrent and tick, and return the same stats from stop]", () => {
    const spinner = buildSpinner({
      format: "text",
      toLogVariables: variables => variables,
      writeEntry: writeTestEntry,
      hasColor: false,
      canAnimate: false,
    })

    const task = spinner.start("Sync users")
    task.tick()
    const stats = task.stop()
    task.setCurrent({ user: "ana" })
    task.tick()

    equal(task.stop(), stats)
    equal(stats.processedCount, 1)
    equal(STDERR_OUTPUT.join("").match(/Sync users…done/g)?.length, 1)
  })

  test("given [the animated task stopped] should [animate the next task, with no plain start entry]", () => {
    const originalCI = process.env["CI"]
    const originalTerm = process.env["TERM"]
    const isOriginalTTY = process.stderr.isTTY
    delete process.env["CI"]
    process.env["TERM"] = "xterm-256color"
    Object.defineProperty(process.stderr, "isTTY", {
      value: true,
      configurable: true,
    })
    // A pipe has none of the cursor methods of a terminal
    const stream = process.stderr as unknown as Record<string, unknown>
    const originalCursorMethods = {
      cursorTo: stream["cursorTo"],
      moveCursor: stream["moveCursor"],
      clearLine: stream["clearLine"],
    }
    stream["cursorTo"] = () => true
    stream["moveCursor"] = () => true
    stream["clearLine"] = () => true

    try {
      const spinner = buildSpinner({
        format: "text",
        toLogVariables: variables => variables,
        writeEntry: writeTestEntry,
        hasColor: false,
        canAnimate: true,
      })

      spinner.start("Sync users").stop()
      spinner.start("Sync orders").stop()

      const output = STDERR_OUTPUT.join("")
      equal(/INF test: Sync (users|orders) \[/.test(output), false)
      match(output, /SUC test: Sync users…done/)
      match(output, /SUC test: Sync orders…done/)
    } finally {
      Object.assign(stream, originalCursorMethods)
      Object.defineProperty(process.stderr, "isTTY", {
        value: isOriginalTTY,
        configurable: true,
      })
      if (originalCI !== undefined) {
        process.env["CI"] = originalCI
      }
      if (originalTerm === undefined) {
        delete process.env["TERM"]
      } else {
        process.env["TERM"] = originalTerm
      }
    }
  })
})
