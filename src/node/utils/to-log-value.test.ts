import { deepStrictEqual, strictEqual } from "node:assert"
import { describe, test } from "node:test"

import { toLogValue } from "./to-log-value.js"

describe("node/utils/to-log-value :: toLogValue :: valid", () => {
  test("given [a named and an anonymous function] should [name each one]", () => {
    deepStrictEqual(
      toLogValue({
        onDone: function onDone() {},
        // An arrow function in an array gets no name
        handlers: [() => {}],
      }),
      { onDone: "[Function: onDone]", handlers: ["[Function (anonymous)]"] }
    )
  })

  test("given [a symbol] should [turn it into its description]", () => {
    deepStrictEqual(toLogValue({ id: Symbol("id") }), { id: "Symbol(id)" })
  })

  test("given [NaN, Infinity and -Infinity] should [turn each into undefined, so JSON leaves the key out]", () => {
    const value = toLogValue({
      count: Number.NaN,
      max: Number.POSITIVE_INFINITY,
      min: Number.NEGATIVE_INFINITY,
      total: 3,
    })

    strictEqual(JSON.stringify(value), '{"total":3}')
  })
})

describe("node/utils/to-log-value :: toLogValue :: edge", () => {
  test("given [a string over 250 characters] should [keep 250, and count the rest]", () => {
    deepStrictEqual(toLogValue({ body: "a".repeat(260) }), {
      body: `${"a".repeat(250)}… [10 more characters]`,
    })
  })

  test("given [a multi-line string over the limit] should [keep the lines that fit whole, and count the rest]", () => {
    deepStrictEqual(
      toLogValue({ stack: "ab\ncd\nef" }, { maxStringLength: 7 }),
      {
        stack: "ab\ncd\n… [2 more characters]",
      }
    )
  })

  test("given [an array over 100 items] should [keep 100, and count the rest in one item]", () => {
    const value = toLogValue({ ids: Array.from({ length: 103 }, (_, i) => i) })

    deepStrictEqual(value, {
      ids: [...Array.from({ length: 100 }, (_, i) => i), "… 3 more items"],
    })
  })

  test("given [an object over 100 keys] should [keep 100, and count the rest under the key …]", () => {
    const users = Object.fromEntries(
      Array.from({ length: 102 }, (_, i) => [`user${String(i)}`, i])
    )
    const value = toLogValue({ users }) as { users: Record<string, unknown> }

    strictEqual(Object.keys(value.users).length, 101)
    strictEqual(value.users["user99"], 99)
    strictEqual(value.users["user100"], undefined)
    strictEqual(value.users["…"], "2 more keys")
  })

  test("given [objects and arrays 5 levels deep] should [turn the ones at level 5 into a count]", () => {
    deepStrictEqual(
      toLogValue({ a: { b: { c: { d: { e: { f: 1 }, list: [1, 2] } } } } }),
      {
        a: {
          b: { c: { d: { e: "[Object: 1 key]", list: "[Array: 2 items]" } } },
        },
      }
    )
  })

  test("given [an object that contains itself] should [write the path to the first one]", () => {
    const team: Record<string, unknown> = { name: "core" }
    team["lead"] = { name: "ana", team }

    deepStrictEqual(toLogValue({ team }), {
      team: { name: "core", lead: { name: "ana", team: "[Circular: team]" } },
    })
  })

  test("given [an input that contains itself] should [write [Circular]]", () => {
    const variables: Record<string, unknown> = { id: 1 }
    variables["self"] = variables

    deepStrictEqual(toLogValue(variables), { id: 1, self: "[Circular]" })
  })

  test("given [maxDepth 2] should [turn the objects at level 2 into a count]", () => {
    deepStrictEqual(toLogValue({ deep: { x: { y: 1 } } }, { maxDepth: 2 }), {
      deep: { x: "[Object: 1 key]" },
    })
  })

  test("given [maxItems 2] should [keep 2 items, and count the rest in one item]", () => {
    deepStrictEqual(toLogValue({ tags: ["a", "b", "c"] }, { maxItems: 2 }), {
      tags: ["a", "b", "… 1 more item"],
    })
  })

  test("given [maxStringLength 3 and a string with no line break] should [keep 3 characters, and count the rest]", () => {
    deepStrictEqual(toLogValue({ note: "hello" }, { maxStringLength: 3 }), {
      note: "hel… [2 more characters]",
    })
  })

  test("given [more variables than maxItems] should [cut the variables too]", () => {
    deepStrictEqual(toLogValue({ a: 1, b: 2, c: 3 }, { maxItems: 2 }), {
      "a": 1,
      "b": 2,
      "…": "1 more key",
    })
  })

  test("given [a maxStringLength shorter than a marker] should [keep the marker whole]", () => {
    deepStrictEqual(
      toLogValue(
        { tags: ["a", "b", "c"] },
        { maxItems: 2, maxStringLength: 3 }
      ),
      { tags: ["a", "b", "… 1 more item"] }
    )
  })

  test("given [more keys and items in all than maxValues] should [keep what fits, and count the rest]", () => {
    // maxValues counts the 3 variables, then the 3 items of `a`. `b` keeps
    // the last 1
    deepStrictEqual(
      toLogValue({ a: [1, 2, 3], b: [4, 5, 6], c: [7, 8] }, { maxValues: 7 }),
      { a: [1, 2, 3], b: [4, "… 2 more items"], c: "[Array: 2 items]" }
    )
  })

  test("given [one object under 10 keys, at each of 5 levels] should [keep 1,000 keys]", () => {
    let data: unknown = { id: 1 }
    for (let level = 0; level < 5; level++) {
      const shared = data
      data = Object.fromEntries(
        Array.from({ length: 10 }, (_, i) => [`k${String(i)}`, shared])
      )
    }
    // Without maxValues, the walk would keep 11,111 keys
    const countKeptKeys = (value: unknown): number =>
      typeof value === "object" && value !== null
        ? Object.entries(value)
            .filter(([key]) => key !== "…")
            .reduce((sum, [, child]) => sum + 1 + countKeptKeys(child), 0)
        : 0

    strictEqual(countKeptKeys(toLogValue({ data })), 1000)
  })
})
