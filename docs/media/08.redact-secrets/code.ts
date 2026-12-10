import { buildLogger } from "@asd14/fancy-logger/node"

const logger = buildLogger({
  namespace: "auth",
  redactor: (value, path) =>
    path.at(-1) === "password" ? "[REDACTED]" : value,
})

logger.info("Login request", {
  email: "jane@acme.test",
  password: "user-password",
  db: { host: "db.acme.test", password: "db-password" },
})
