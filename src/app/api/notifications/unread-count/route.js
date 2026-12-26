import { withIdentity } from "@/lib/api";
import Notification from "@/lib/models/Notification";
import { announceDueLetters } from "@/lib/due";

/**
 * Polled by the bell. Also returns the newest unread one so the app can
 * react to it live (hearts, a toast, refreshing memories).
 */
export const GET = withIdentity("GET /api/notifications/unread-count", async ({ identity }) => {
  await announceDueLetters();
  const [count, latest] = await Promise.all([
    Notification.countDocuments({ recipient: identity, read: false }),
    Notification.findOne({ recipient: identity, read: false }).sort({ createdAt: -1 }).lean(),
  ]);
  return {
    count,
    latest: latest && {
      _id: String(latest._id),
      type: latest.type,
      title: latest.title,
      message: latest.message,
      createdAt: latest.createdAt,
    },
  };
});
