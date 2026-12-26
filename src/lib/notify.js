import Notification from "@/lib/models/Notification";
import { sendPushToIdentity } from "@/lib/push";

/**
 * Saves an in-app notification and pushes it to the person's phone.
 * Always await this: on Vercel, work left running after the response is
 * sent can be frozen, which silently loses notifications.
 * Never throws, so a notification problem can't fail the actual save.
 */
export async function notify({ to, from, type, title, message = "", memoryId, url = "/", key }) {
  try {
    await Notification.create({
      recipient: to, sender: from, type, title, message, memoryId, url,
      ...(key ? { key } : {}),
    });
  } catch (err) {
    if (err?.code === 11000) return false; // this once-only one was already sent
    console.error("[notify] save failed:", err);
  }
  try {
    await sendPushToIdentity(to, { title, body: message, url, tag: key || `${type}-${Date.now()}` });
  } catch (err) {
    console.error("[notify] push failed:", err);
  }
  return true;
}
