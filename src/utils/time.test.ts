import { equal } from "node:assert"
import { describe, test } from "node:test"

import { formatHRTime } from "./time.js"

describe("formatHRTime", () => {
  test("returns '0ms' for [0s, 0ns]", () => {
    const result = formatHRTime([0, 0])
    equal(result, "0ms")
  })

  test("returns '5ms' for [0s, 5_000_000ns]", () => {
    const result = formatHRTime([0, 5_000_000])
    equal(result, "5ms")
  })

  test("returns '1.234s' for [1s, 234_000_000ns]", () => {
    const result = formatHRTime([1, 234_000_000])
    equal(result, "1.234s")
  })

  test("returns '5s' for [5s, 0ns]", () => {
    const result = formatHRTime([5, 0])
    equal(result, "5s")
  })

  test("returns '1m 0s' for [60s, 0ns]", () => {
    const result = formatHRTime([60, 0])
    equal(result, "1m 0s")
  })

  test("returns '1m 5s' for [65s, 234_000_000ns]", () => {
    const result = formatHRTime([65, 234_000_000])
    equal(result, "1m 5s")
  })
})
