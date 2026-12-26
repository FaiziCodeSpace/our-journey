import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectDB } from "@/lib/db";
import Location from "@/lib/models/Location";
import DistanceRecord from "@/lib/models/DistanceRecord";
import { getIdentity, getOtherIdentity, ME, HER } from "@/lib/identity";
import { haversineDistanceMeters } from "@/lib/geo";

const isDev = process.env.NODE_ENV !== "production";

// A location older than this is still shown (as "last known"), but is
// never treated as live and never feeds into distance/record math.
const STALE_MS = 5 * 60 * 1000;

function serializeLocation(doc) {
  if (!doc) return null;
  const updatedAt = doc.updatedAt;
  const ageMs = Date.now() - new Date(updatedAt).getTime();
  return {
    latitude: doc.latitude,
    longitude: doc.longitude,
    accuracy: doc.accuracy ?? null,
    updatedAt,
    stale: ageMs > STALE_MS,
  };
}

export async function GET() {
  const session = await auth();
  const identity = getIdentity(session);
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await connectDB();
    const [meDoc, herDoc, record] = await Promise.all([
      Location.findOne({ identity: ME }).lean(),
      Location.findOne({ identity: HER }).lean(),
      // Sorted ascending so this is self-healing even if a stray extra
      // document ever exists (e.g. from data written under the old,
      // buggy schema) — it always surfaces the actual best one.
      DistanceRecord.findOne({}).sort({ closestDistanceMeters: 1 }).lean(),
    ]);

    const me = serializeLocation(meDoc);
    const her = serializeLocation(herDoc);
    // Always shown once both have ANY location on file — staleness is
    // surfaced via the "last known" badge, not by hiding the distance.
    const distanceMeters = haversineDistanceMeters(me, her);

    return NextResponse.json({
      me,
      her,
      distanceMeters,
      closest: record
        ? { distanceMeters: record.closestDistanceMeters, recordedAt: record.recordedAt }
        : null,
    });
  } catch (err) {
    console.error("[GET /api/location] failed:", err);
    return NextResponse.json(
      { error: "Failed to load location", detail: isDev ? err.message : undefined },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const session = await auth();
  const identity = getIdentity(session);
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const { latitude, longitude, accuracy } = body;

  const validCoord =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    !Number.isNaN(latitude) &&
    !Number.isNaN(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180;

  if (!validCoord) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

  try {
    await connectDB();

    const setFields = { latitude, longitude };
    if (typeof accuracy === "number" && !Number.isNaN(accuracy)) setFields.accuracy = accuracy;

    // Identity comes from the session, never from the request body — a
    // client can never claim to be updating the other person's location.
    const mine = await Location.findOneAndUpdate(
      { identity },
      { $set: setFields },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );

    const otherIdentity = getOtherIdentity(identity);
    const otherDoc = await Location.findOne({ identity: otherIdentity }).lean();

    let closest = await DistanceRecord.findOne({}).sort({ closestDistanceMeters: 1 }).lean();
    let distanceMeters = null;
    let newRecord = false;

    // Always compute + persist the closest-ever record whenever both
    // people have ANY location on file — including the very first time,
    // and regardless of staleness. A "last known" position is still the
    // best distance estimate we have; the UI's "last known" badge covers
    // the freshness caveat separately.
    if (otherDoc) {
      distanceMeters = haversineDistanceMeters(mine, otherDoc);

      if (distanceMeters != null && (!closest || distanceMeters < closest.closestDistanceMeters)) {
        const meLoc =
          identity === ME
            ? { latitude: mine.latitude, longitude: mine.longitude }
            : { latitude: otherDoc.latitude, longitude: otherDoc.longitude };
        const herLoc =
          identity === HER
            ? { latitude: mine.latitude, longitude: mine.longitude }
            : { latitude: otherDoc.latitude, longitude: otherDoc.longitude };

        // Plain upsert on an empty filter: matches "the one document" if
        // it exists (regardless of its value — the improvement check
        // above already decided we should write), creates it if it
        // doesn't. No custom _id, no $gt-in-the-filter cleverness, no
        // duplicate-key edge case to reason about — just an obviously
        // correct read-then-write for a private, low-frequency app.
        closest = await DistanceRecord.findOneAndUpdate(
          {},
          {
            $set: {
              closestDistanceMeters: distanceMeters,
              recordedAt: new Date(),
              meLocation: meLoc,
              herLocation: herLoc,
            },
          },
          { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
        );
        newRecord = true;
      }
    }

    return NextResponse.json({
      me: identity === ME ? serializeLocation(mine) : serializeLocation(otherDoc),
      her: identity === HER ? serializeLocation(mine) : serializeLocation(otherDoc),
      distanceMeters,
      closest: closest ? { distanceMeters: closest.closestDistanceMeters, recordedAt: closest.recordedAt } : null,
      newRecord,
    });
  } catch (err) {
    console.error("[POST /api/location] failed:", err);
    return NextResponse.json(
      { error: "Failed to update location", detail: isDev ? err.message : undefined },
      { status: 500 }
    );
  }
}

/** "Stop sharing" really removes your position, so no old pin is left behind. */
export async function DELETE() {
  const session = await auth();
  const identity = getIdentity(session);
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    await connectDB();
    await Location.deleteOne({ identity });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/location] failed:", err);
    return NextResponse.json({ error: "Failed to stop sharing" }, { status: 500 });
  }
}
