import { equal, match } from "node:assert/strict"
import { afterEach, beforeEach, describe, test } from "node:test"

import { buildSpinner } from "./spinner.js"

let STDOUT_OUTPUT: string[] = []

const originalStdoutWrite = process.stdout.write.bind(process.stdout)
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
  STDOUT_OUTPUT = []

  const writeMock: typeof process.stdout.write = chunk => {
    STDOUT_OUTPUT.push(
      typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8")
    )

    return true
  }

  process.stdout.write = writeMock
})

afterEach(() => {
  process.stdout.write = originalStdoutWrite
  performance.now = originalPerformanceNow
})

describe("buildSpinner", () => {
  test("given [a started spinner] should [return setCurrent, tick and stop]", () => {
    const spinner = buildSpinner({
      namespace: "test",
      format: "text",
      output: "stdout",
      hasColor: false,
    })

    const task = spinner.start("Sync users", {
      context: { batch: 1 },
      total: 3,
      stopLabel: "Sync complete",
    })

    equal(typeof task.setCurrent, "function")
    equal(typeof task.tick, "function")
    equal(typeof task.stop, "function")
  })

  test("given [one error tick] should [write the stop entry as error]", () => {
    const spinner = buildSpinner({
      namespace: "test",
      format: "text",
      output: "stdout",
      hasColor: false,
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

    const output = STDOUT_OUTPUT.join("")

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
      output: "stdout",
      hasColor: false,
    })

    const task = spinner.start("Sync users", {
      context: { batch: 2 },
      total: 1,
      stopLabel: "Sync complete",
    })

    task.tick("warn")
    task.stop({ label: "Sync finished with warnings" })

    const output = STDOUT_OUTPUT.join("")

    match(
      output,
      /WRN test: Sync users…Sync finished with warnings batch=2 \[1\/1: ⚠1] [^\n]+/
    )
    equal(/\(\d/.test(output), false)
  })

  test("given [stop without a label] should [print the stopLabel from start]", () => {
    const spinner = buildSpinner({
      namespace: "test",
      format: "text",
      output: "stdout",
      hasColor: false,
    })

    const task = spinner.start("Sync users", {
      context: { batch: 3 },
      total: 1,
      stopLabel: "Sync complete",
    })

    task.tick("warn")
    task.stop()

    const output = STDOUT_OUTPUT.join("")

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
      output: "stdout",
      hasColor: false,
    })

    const task = spinner.start("Sync users")
    const stats = task.stop()

    equal(stats.elapsedMs, 12.35)
  })
})
