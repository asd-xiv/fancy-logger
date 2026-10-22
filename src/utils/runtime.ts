/* eslint-disable @typescript-eslint/no-unnecessary-condition */

const IS_NODE =
  typeof process !== "undefined" && process.versions?.node !== undefined

/**
 * Write one string to the selected output.
 *
 * In Node, write to `process.stdout` or `process.stderr`. In a browser, call
 * `console.log` or `console.error`.
 */
const write = (output: "stderr" | "stdout", text: string): void => {
  if (IS_NODE) {
    process[output].write(text)
  } else if (output === "stderr") {
    console.error(text)
  } else {
    console.log(text)
  }
}

export { IS_NODE, write }
