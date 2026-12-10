import { equal, throws } from "node:assert/strict"
import { describe, test } from "node:test"

import { parseFormat } from "./format.js"

describe("utils/format :: parseFormat :: valid", () => {
  test("given [a format in any case] should [return it in lowercase]", () => {
    equal(parseFormat("JSON"), "json")
  })
})

describe("utils/format :: parseFormat :: invalid", () => {
  test("given [an unknown format] should [throw and name it]", () => {
    throws(() => parseFormat("xml"), /Unknown format "xml"/)
  })
})
