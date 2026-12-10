import { equal } from "node:assert/strict"
import { describe, test } from "node:test"

import { gradeDuration } from "./duration.js"

const THRESHOLDS = { good: 100, meh: 500 }

describe("utils/duration :: gradeDuration :: valid", () => {
  test("given [a duration below good] should [grade it good]", () => {
    equal(gradeDuration(99, THRESHOLDS), "good")
  })

  test("given [a duration from good to below meh] should [grade it meh]", () => {
    equal(gradeDuration(100, THRESHOLDS), "meh")
    equal(gradeDuration(499, THRESHOLDS), "meh")
  })

  test("given [a duration of meh or more] should [grade it bad]", () => {
    equal(gradeDuration(500, THRESHOLDS), "bad")
  })
})
