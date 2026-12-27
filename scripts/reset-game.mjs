// Sets one game's scores back to 0 and clears any unfinished round.
//   node scripts/reset-game.mjs know        (or: uno, battleship, water, back)
import nextEnv from "@next/env";
import mongoose from "mongoose";

const type = process.argv[2];
if (!["know", "uno", "battleship", "water", "back"].includes(type)) {
  console.log("Say which game: node scripts/reset-game.mjs know   (or uno, battleship, water, back)");
  process.exit(1);
}
nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error: console.error });
try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  const games = mongoose.connection.collection("games");
  const before = await games.findOne({ type });
  if (!before) console.log(`"${type}" has no saved scores, so it already starts at 0.`);
  else {
    await games.updateOne(
      { type },
      { $set: { status: "lobby", state: null, carry: null, winner: null, stats: { me: 0, her: 0, draw: 0 } }, $inc: { v: 1 } }
    );
    const after = await games.findOne({ type });
    console.log(`"${type}" before:`, before.stats, "now:", after.stats);
  }
} catch (err) {
  console.log("Couldn't reset it:", err.message.replace(/\/\/[^@]*@/, "//<hidden>@"));
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
