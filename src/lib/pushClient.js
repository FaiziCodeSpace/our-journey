"use client";

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const OFF_KEY = "memory-lane:push-off"; // they turned it off on purpose

function keyBytes(b64) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...s].map((c) => c.charCodeAt(0)));
}

const supported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** "unsupported" | "unconfigured" | "denied" | "not-subscribed" | "subscribed" */
export async function getPushStatus() {
  if (!supported()) return "unsupported";
  if (!VAPID) return "unconfigured";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ? "subscribed" : "not-subscribed";
}

/** Asks for permission. Call it from a tap, browsers ignore it otherwise. */
export async function enablePush() {
  if (!supported()) return "unsupported";
  if (!VAPID) return "unconfigured";
  if ((await Notification.requestPermission()) !== "granted") return "denied";

  await navigator.serviceWorker.register("/sw.js");
  const reg = await navigator.serviceWorker.ready;
  const wanted = keyBytes(VAPID);
  let sub = await reg.pushManager.getSubscription();
  // A subscription made with older keys can never receive anything: redo it.
  const have = sub?.options?.applicationServerKey && new Uint8Array(sub.options.applicationServerKey);
  if (have && (have.length !== wanted.length || have.some((b, i) => b !== wanted[i]))) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted });

  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sub.toJSON()),
  });
  if (!res.ok) return "not-subscribed";
  localStorage.removeItem(OFF_KEY);
  return "subscribed";
}

/** On each visit, quietly keep an already-allowed phone registered. No popup. */
export async function keepPushAlive() {
  if (!supported() || !VAPID || Notification.permission !== "granted" || localStorage.getItem(OFF_KEY)) return;
  await enablePush();
}

export async function disablePush() {
  if (!supported()) return;
  localStorage.setItem(OFF_KEY, "1");
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await fetch("/api/push/unsubscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  }).catch(() => {});
  await sub.unsubscribe();
}
