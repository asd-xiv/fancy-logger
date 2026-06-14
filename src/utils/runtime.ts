/* eslint-disable @typescript-eslint/no-unnecessary-condition */

/** True when the current runtime is Node.js. */
const IS_NODE =
  typeof process !== "undefined" && process.versions?.node !== undefined

/**
 * Write text to the selected output.
 *
 * In Node.js this writes to `process.stdout` or `process.stderr`.
 * In browsers this falls back to `console.log` and `console.error`.
 */
const writeOutput = (output: "stderr" | "stdout", text: string): void => {
  if (IS_NODE) {
    process[output].write(text)
  } else if (output === "stderr") {
    console.error(text)
  } else {
    console.log(text)
  }
}

export { IS_NODE, writeOutput }
