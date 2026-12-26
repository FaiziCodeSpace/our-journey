// Creates the keys push notifications need and adds them to .env.
// Run once:  npm run setup:push
// It never prints the keys. Copy the VAPID lines from .env into Vercel.
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import webpush from "web-push";

const file = existsSync(".env.local") ? ".env.local" : ".env";
const current = existsSync(file) ? readFileSync(file, "utf8") : "";
if (/^NEXT_PUBLIC_VAPID_PUBLIC_KEY=.+/m.test(current)) {
  console.log(`${file} already has push keys, nothing to do.`);
  process.exit(0);
}
const { publicKey, privateKey } = webpush.generateVAPIDKeys();
const email = current.match(/^AUTH_ME_EMAIL=["']?([^"'\s]+)/m)?.[1] || "hello@example.com";
appendFileSync(
  file,
  `${current && !current.endsWith("\n") ? "\n" : ""}\n# Push notifications (also add these three on Vercel)\n` +
    `NEXT_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${privateKey}\nVAPID_SUBJECT=mailto:${email}\n`
);
console.log(`Added push keys to ${file}. Now copy the three VAPID lines into Vercel > Settings > Environment Variables.`);
