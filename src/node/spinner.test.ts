import { deepEqual, equal, match } from "node:assert/strict"
import { afterEach, beforeEach, describe, test } from "node:test"

import { buildSpinner } from "./spinner.js"

let STDERR_OUTPUT: string[] = []

const originalStderrWrite = process.stderr.write.bind(process.stderr)
const originalPerformanceNow = performance.now.bind(performance)

const setNowSequence = (values: number[]): void => {
  let index = 0

  performance.now = () => {
    const value = values[index] ?? values.at(-1)
    index++
    return value ?? 0
  }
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

describe("buildSpinner", () => {
  test("given [spinner.start] should [return a task with setCurrent, tick and stop]", () => {
    const spinner = buildSpinner({
      namespace: "test",
      format: "text",
      hasColor: false,
      canAnimate: false,
    })

    const task = spinner.start("Sync users", {
      context: { batch: 1 },
      total: 3,
      stopLabel: "Sync complete",
    })

    equal(typeof task.setCurrent, "function")
    equal(typeof task.tick, "function")
    equal(typeof task.stop, "function")

    task.stop()
  })

  test("given [one error tick] should [write the stop entry as error]", () => {
    const spinner = buildSpinner({
      namespace: "test",
      format: "text",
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

  test("given [warning ticks and no error tick] should [write the stop entry as warning]", () => {
    const spinner = buildSpinner({
      namespace: "test",
      format: "text",
      hasColor: false,
      canAnimate: false,
    })

    const task = spinner.start("Sync users", {
      context: { batch: 2 },
      total: 1,
      stopLabel: "Sync complete",
    })

    task.tick("warn")
    task.stop({ label: "Sync finished with warnings" })

    const output = STDERR_OUTPUT.join("")

    match(
      output,
      /WRN test: Sync users…Sync finished with warnings batch=2 \[1\/1: ⚠1] [^\n]+/
    )
    equal(/\(\d/.test(output), false)
  })

  test("given [stop without a label] should [write the stopLabel from start]", () => {
    const spinner = buildSpinner({
      namespace: "test",
      format: "text",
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

  test("given [12.3456ms between start and stop] should [return elapsedMs 12.35]", () => {
    setNowSequence([0, 12.3456])

    const spinner = buildSpinner({
      namespace: "test",
      format: "text",
      hasColor: false,
      canAnimate: false,
    })

    const task = spinner.start("Sync users")
    const stats = task.stop()

    equal(stats.elapsedMs, 12.35)
  })

  // Node emits the overlap warning once per process, so this test must run the
  // first overlap of this file
  test("given [a start while another task runs] should [warn once and write plain entries for the new task]", () => {
    const warnings: string[] = []
    const originalEmitWarning = process.emitWarning.bind(process)
    process.emitWarning = ((warning: string, options?: { code?: string }) => {
      warnings.push(`${options?.code ?? ""} ${warning}`)
    }) as typeof process.emitWarning

    try {
      const spinner = buildSpinner({
        namespace: "test",
        format: "text",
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

      deepEqual(warnings, [
        'FANCY_LOGGER_SPINNER_OVERLAP Task "Sync orders" started while task "Sync users" runs. The new task writes plain entries',
      ])
      match(STDERR_OUTPUT.join(""), /INF test: Sync orders \[0\/2]/)
      match(STDERR_OUTPUT.join(""), /ERR test: Sync orders…done \[2\/2: ✔1 ✘1]/)
      equal(stats.processedCount, 2)
      equal(stats.errorCount, 1)
    } finally {
      process.emitWarning = originalEmitWarning
    }
  })

  test("given [a stopped task] should [ignore setCurrent and tick, and return the same stats from stop]", () => {
    const spinner = buildSpinner({
      namespace: "test",
      format: "text",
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
        namespace: "test",
        format: "text",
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
