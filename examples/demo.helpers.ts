const sleep = (ms: number): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, ms)
  })

const redactSensitiveVariables = (
  input: Record<PropertyKey, unknown>
): Record<PropertyKey, unknown> => {
  const output: Record<PropertyKey, unknown> = {}

  for (const [name, value] of Object.entries(input)) {
    output[name] =
      name === "token" || name === "password" ? "[REDACTED]" : value
  }

  return output
}

export { sleep, redactSensitiveVariables }
