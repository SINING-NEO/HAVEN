// Runs every SQL suite in supabase/tests against the LOCAL database container
// as the database owner. Phase 6 runs inside a transaction that is rolled back.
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
    const output = execFileSync(
      "docker",
      ["exec", "-i", "supabase_db_HAVEN", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-q", "-f", "-"],
      { input: readFileSync(new URL(name, dir)), encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] },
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
