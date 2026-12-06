import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const indexHtml = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const required = [
  "tel:995",
  "tel:1767",
  "tel:1771",
  "https://wa.me/6591511767",
  "https://wa.me/6566691771",
  "https://mindline.sg",
];
for (const needle of required) {
  if (!indexHtml.includes(needle)) {
    console.error(`index.html is missing ${needle}`);
    process.exit(1);
  }
}

// The client compares a key's role to "service_role" so it can refuse one.
// That word is not a credential. A real service-role JWT contains this payload text.
const banned = [
  /SUPABASE_SERVICE_ROLE/,
  /sk-ant-/,
  /sk-proj-/,
  /InNlcnZpY2Vfcm9sZSI/,
  /"role"\s*:\s*"service_role"/,
];

function walk(dir, found = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (name === "node_modules" || name === ".git") continue;
    const stat = statSync(path);
    if (stat.isDirectory()) walk(path, found);
    else if (/\.(html|js|css|mjs)$/.test(name)) found.push(path);
  }
  return found;
}

const dist = fileURLToPath(new URL("../dist", import.meta.url));
let files = [];
try {
  files = walk(dist);
} catch {
  console.error("dist/ is missing. Run the build before this check.");
  process.exit(1);
}

for (const file of files) {
  const text = readFileSync(file, "utf8");
  for (const pattern of banned) {
    if (pattern.test(text)) {
      console.error(`Secret-like pattern ${pattern} found in ${file}`);
      process.exit(1);
    }
  }
}

console.log("phase 0 checks passed");
