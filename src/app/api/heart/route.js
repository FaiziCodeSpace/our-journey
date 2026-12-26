import { withIdentity, UserError } from "@/lib/api";
import { getOtherIdentity, names } from "@/lib/identity";
import Notification from "@/lib/models/Notification";
import { notify } from "@/lib/notify";

const LINES = [
  "You just crossed my mind 💭",
  "Sending you a tiny hug 🤗",
  "Missing you a little extra right now",
  "Smile, someone's thinking about you 😊",
  "No reason. Just you. ❤️",
];

export const POST = withIdentity("POST /api/heart", async ({ identity }) => {
  const recent = await Notification.exists({
    sender: identity,
    type: "heart",
    createdAt: { $gt: new Date(Date.now() - 15000) },
  });
  if (recent) throw new UserError("One heart at a time, give it a few seconds 💕", 429);
  await notify({
    to: getOtherIdentity(identity),
    from: identity,
    type: "heart",
    title: `${names(identity).subj} is thinking of you ❤️`,
    message: LINES[Math.floor(Math.random() * LINES.length)],
  });
  return { ok: true };
});
