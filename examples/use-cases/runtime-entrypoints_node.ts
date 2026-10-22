import { buildLogger } from "../../src/index.node.js"

const logger = buildLogger({
  namespace: "jobs/import",
  output: "stdout",
})

logger.info("Worker ready")
