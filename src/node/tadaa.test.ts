import { deepEqual, equal, match } from "node:assert/strict"
import { describe, test } from "node:test"

import { formatTadaaText } from "./tadaa.js"

describe("node/tadaa :: formatTadaaText :: valid", () => {
  test("given [a two-line message wider than the title] should [size the borders by its longest line]", () => {
    const [top] = formatTadaaText(
      {
        title: "Done",
        message: "Imported 3 users\nSkipped 2 rows with a bad email",
      },
      { hasColor: false, hasUnicode: true, columns: 80 }
    ).split("\n")

    equal(top, "═".repeat("Skipped 2 rows with a bad email".length + 25))
  })
})

describe("node/tadaa :: formatTadaaText :: edge", () => {
  test("given [content wider than the columns] should [cap the borders at the columns]", () => {
    const [top] = formatTadaaText(
      { title: "Import finished" },
      { hasColor: false, hasUnicode: true, columns: 30 }
    ).split("\n")

    equal(top, "═".repeat(30))
  })

  test("given [only a title] should [write the title line between two borders, 25 columns wider than the title]", () => {
    const border = "═".repeat("Import finished".length + 25)

    const [top, titleLine, bottom, ...rest] = formatTadaaText(
      { title: "Import finished" },
      { hasColor: false, hasUnicode: true, columns: 80 }
    ).split("\n")

    equal(top, border)
    match(titleLine ?? "", /^\S TADAA! \S Import finished$/)
    equal(bottom, border)
    deepEqual(rest, [""])
  })
})
