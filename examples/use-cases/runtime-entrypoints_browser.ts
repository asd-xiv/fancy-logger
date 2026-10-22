import { buildLogger } from "../../src/index.browser.js"

const logger = buildLogger({
  namespace: "web/app",
  output: "stdout",
})

logger.info("UI ready")
