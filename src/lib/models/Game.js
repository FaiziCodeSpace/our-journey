import mongoose, { Schema } from "mongoose";

/**
 * One document per game type. `v` goes up by one on every change and is
 * checked on write, so two moves landing together can't overwrite each other.
 */
const GameSchema = new Schema(
  {
    type: { type: String, required: true, unique: true },
    v: { type: Number, default: 0 },
    status: { type: String, enum: ["lobby", "playing", "over"], default: "lobby" },
    state: { type: Schema.Types.Mixed, default: null },
    carry: { type: Schema.Types.Mixed, default: null }, // survives rematches
    winner: { type: String, default: null }, // "me" | "her" | "draw"
    stats: {
      me: { type: Number, default: 0 },
      her: { type: Number, default: 0 },
      draw: { type: Number, default: 0 },
    },
    seen: { me: { type: Date, default: null }, her: { type: Date, default: null } },
    // The last few emoji each person sent. Kept apart from the game itself, so
    // reacting can never clash with a move.
    emotes: { me: { type: [Schema.Types.Mixed], default: [] }, her: { type: [Schema.Types.Mixed], default: [] } },
    // Live games only: how the two phones find each other, and a mailbox for
    // when they can't connect directly. Overwritten constantly, never history.
    signals: { me: { type: Schema.Types.Mixed, default: null }, her: { type: Schema.Types.Mixed, default: null } },
    net: { me: { type: Schema.Types.Mixed, default: null }, her: { type: Schema.Types.Mixed, default: null } },
    invitedAt: { me: { type: Date, default: null }, her: { type: Date, default: null } },
  },
  { timestamps: true, minimize: false }
);

export default mongoose.models.Game || mongoose.model("Game", GameSchema);
