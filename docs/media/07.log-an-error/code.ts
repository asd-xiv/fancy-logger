import { readFileSync } from "node:fs"

import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({ namespace: "sync" })

const readConfig = () => {
  try {
    return readFileSync("config.json", "utf8")
  } catch (error) {
    throw new Error("Cannot read the config", { cause: error })
  }
}

try {
  readConfig()
} catch (error) {
  logger.warn("Retry in 5s", { error })
  logger.error("Sync failed", { error })
}
