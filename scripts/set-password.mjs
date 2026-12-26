// Sets a login password in .env, then checks it really works.
//   node scripts/set-password.mjs me
//   node scripts/set-password.mjs her
import { readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import bcrypt from "bcryptjs";

const who = (process.argv[2] || "").toUpperCase();
if (!["ME", "HER"].includes(who)) {
  console.log("Say whose password: node scripts/set-password.mjs me   (or her)");
  process.exit(1);
}
const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = await rl.question("New password: ");
rl.close();
if (!password || password !== password.trim()) {
  console.log("Password can't be empty or start/end with a space. Nothing changed.");
  process.exit(1);
}

const hash = bcrypt.hashSync(password, 10);
const key = `AUTH_${who}_PASSWORD_HASH`;
const line = `${key}=${hash.replaceAll("$", () => "\\$")}`; // .env needs \$
const env = readFileSync(".env", "utf8");
const pattern = new RegExp(`^${key}=.*$`, "m");
const next = pattern.test(env) ? env.replace(pattern, () => line) : `${env.trimEnd()}\n${line}\n`;
writeFileSync(".env", next);

const saved = readFileSync(".env", "utf8").match(pattern)[0].trim().slice(key.length + 1).replaceAll("\\$", "$");
console.log(bcrypt.compareSync(password, saved) ? "\nSaved in .env and checked: it matches." : "\nSomething went wrong, it does not match.");
console.log(`\nFor Vercel, set ${key} to exactly:\n${hash}\n`);
