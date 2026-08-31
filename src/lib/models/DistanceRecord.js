import mongoose, { Schema } from "mongoose";

/**
 * A single relationship-level record: the smallest distance ever
 * measured between "me" and "her". There is at most one document in
 * this collection — no custom _id trick, just a normal auto-generated
 * one. Reads/writes always target it via an empty filter (`{}`), which
 * matches "the one document" if it exists and creates it via upsert if
 * it doesn't — see src/app/api/location/route.js.
 *
 * (An earlier version of this schema used a fixed string _id with
 * `_id: false` in the schema options, which is a contradictory
 * combination — Mongoose can end up not applying the custom _id
 * default on insert, so upserts silently landed under a random
 * auto-generated _id instead of the one being queried for, and the
 * record looked like it never saved. This version can't have that
 * problem.)
 */
const DistanceRecordSchema = new Schema(
  {
    closestDistanceMeters: { type: Number, required: true },
    recordedAt: { type: Date, required: true },
    meLocation: {
      latitude: Number,
      longitude: Number,
    },
    herLocation: {
      latitude: Number,
      longitude: Number,
    },
  },
  { timestamps: true }
);

export default mongoose.models.DistanceRecord || mongoose.model("DistanceRecord", DistanceRecordSchema);
