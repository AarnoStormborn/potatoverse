// OpenNext copies the values of .env files into the Worker. Production gets its settings from
// Cloudflare secrets, so empty them: a local token must never be uploaded.
import { readFileSync, writeFileSync } from "node:fs";

const file = ".open-next/cloudflare/next-env.mjs";
const names = [...readFileSync(file, "utf8").matchAll(/^export const (\w+) =/gm)].map((match) => match[1]);
if (names.length === 0) throw new Error(`Unexpected contents in ${file}; not safe to deploy`);
writeFileSync(file, names.map((name) => `export const ${name} = {};\n`).join(""));
