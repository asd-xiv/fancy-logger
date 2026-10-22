import { buildLogger } from "../../src/index.node.js"

const redactVariables = (input: Record<PropertyKey, unknown>) => ({
  ...input,
  token: "[REDACTED]",
  password: "[REDACTED]",
})

const logger = buildLogger({
  namespace: "auth",
  output: "stdout",
  redactor: redactVariables,
})

logger.info("Login request", {
  email: "jane@acme.test",
  token: "tenant-token-123",
  password: "db-password",
})
