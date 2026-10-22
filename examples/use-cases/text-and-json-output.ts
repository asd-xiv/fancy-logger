import { buildLogger } from "../../src/index.node.js"

const textLogger = buildLogger({
  namespace: "sync",
  format: "text",
  output: "stderr",
})

const jsonLogger = buildLogger({
  namespace: "sync",
  format: "json",
  output: "stdout",
})

textLogger.info("Start sync", { batch: 1, source: "crm" })
jsonLogger.info("Start sync", { batch: 1, source: "crm" })
