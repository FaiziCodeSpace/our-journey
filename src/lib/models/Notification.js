import mongoose, { Schema } from "mongoose";
import { IDENTITIES } from "../identity";

export const NOTIFICATION_TYPES = [
  "memory_created",
  "heart",
  "letter_new",
  "letter_ready",
  "game_invite",
  "on_this_day",
];

const NotificationSchema = new Schema(
  {
    recipient: { type: String, enum: IDENTITIES, required: true, index: true },
    sender: { type: String, enum: IDENTITIES, required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, default: "memory_created" },
    memoryId: { type: Schema.Types.ObjectId, ref: "Entry" },
    url: { type: String, default: "/" }, // where tapping it goes, e.g. "/?tab=letters"
    title: { type: String, required: true },
    message: { type: String, default: "" },
    read: { type: Boolean, default: false, index: true },
    // Set on "send this at most once" notifications (a letter unlocking,
    // today's flashback). The unique index is what makes them once-only.
    key: { type: String },
  },
  { timestamps: true }
);

NotificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
NotificationSchema.index({ key: 1 }, { unique: true, sparse: true });

export default mongoose.models.Notification || mongoose.model("Notification", NotificationSchema);
