import { buildLogger } from "../../src/index.node.js"

const textLogger = buildLogger({
  namespace: "sync",
  format: "text",
})

const jsonLogger = buildLogger({
  namespace: "sync",
  format: "json",
})

textLogger.info("Start sync", { batch: 1, source: "crm" })
jsonLogger.info("Start sync", { batch: 1, source: "crm" })
