import { buildLogger } from "../../src/index.node.js"

const logger = buildLogger({
  namespace: "jobs/import",
})

logger.info("Worker ready")
