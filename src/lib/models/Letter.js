import mongoose, { Schema } from "mongoose";
import { IDENTITIES } from "../identity";

const LetterSchema = new Schema(
  {
    author: { type: String, enum: IDENTITIES, required: true },
    recipient: { type: String, enum: IDENTITIES, required: true },
    title: { type: String, required: true, maxlength: 120 },
    body: { type: String, required: true, maxlength: 10000 },
    openAt: { type: Date, required: true },
    openedAt: { type: Date, default: null },
    announced: { type: Boolean, default: false }, // "it's ready" notification sent
  },
  { timestamps: true }
);

LetterSchema.index({ announced: 1, openAt: 1 });

export default mongoose.models.Letter || mongoose.model("Letter", LetterSchema);
