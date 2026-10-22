type ImportRow = {
  line: number
  email: string
  outcome: "success" | "warn" | "error"
}

const IMPORT_SOURCE_FILE = "./fixtures/users.csv"

const IMPORT_REQUIRED_COLUMNS = ["email", "firstName", "lastName", "role"]

const IMPORT_ROWS: ImportRow[] = [
  { line: 2, email: "andrei@acme.dev", outcome: "success" },
  { line: 3, email: "ion@acme.dev", outcome: "warn" },
  { line: 4, email: "petru@acme.dev", outcome: "success" },
  { line: 5, email: "bad-email", outcome: "error" },
  { line: 6, email: "teo@acme.dev", outcome: "success" },
]

export { IMPORT_SOURCE_FILE, IMPORT_REQUIRED_COLUMNS, IMPORT_ROWS }
export type { ImportRow }
