// Runs every SQL suite in supabase/tests against the LOCAL database container
// as the database owner. Every suite runs inside one transaction that is rolled
// back, so test accounts, room windows, and flags never persist. That keeps the
// local dev windows (see supabase/seed.sql) intact. A suite that already manages
// its own transaction (phase 6) is run as written.
//
//   npm run test:db

import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";

const dir = new URL("../supabase/tests/", import.meta.url);
const files = readdirSync(dir)
  .filter((name) => /^phase\d+\.sql$/.test(name))
  .sort();

let failed = 0;
for (const name of files) {
  try {
    const body = readFileSync(new URL(name, dir), "utf8");
    const wrapped = /^begin;/m.test(body) ? body : `begin;\n${body}\nrollback;\n`;
    const output = execFileSync(
      "docker",
      ["exec", "-i", "supabase_db_HAVEN", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-q", "-f", "-"],
      { input: wrapped, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] },
    );
    console.log(`PASS ${name}`);
    if (output.trim()) console.log(output.trim());
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}`);
    console.log(String(error.stderr || error.message).trim());
  }
}
console.log(`\n${files.length - failed} of ${files.length} SQL suites passed`);
process.exit(failed ? 1 : 0);
