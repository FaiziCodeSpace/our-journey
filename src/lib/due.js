import Letter from "@/lib/models/Letter";
import Entry from "@/lib/models/Entry";
import { IDENTITIES, names, getOtherIdentity } from "@/lib/identity";
import { notify } from "@/lib/notify";

/** Announces letters whose opening time has arrived. Safe to call often. */
export async function announceDueLetters() {
  const due = await Letter.find({ announced: false, openAt: { $lte: new Date() } })
    .select("author recipient title")
    .limit(20)
    .lean();
  for (const l of due) {
    await notify({
      to: l.recipient,
      from: l.author,
      type: "letter_ready",
      title: `A letter from ${names(l.author).obj} just unlocked 💌`,
      message: l.title,
      url: "/?tab=letters",
      key: `letter:${l._id}`,
    });
    await Letter.updateOne({ _id: l._id }, { $set: { announced: true } });
  }
  return due.length;
}

/** Once a day: "On this day, 2 years ago". Runs from the Vercel cron. */
export async function announceOnThisDay(now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  const matches = await Entry.find({
    $expr: {
      $and: [
        { $eq: [{ $month: "$date" }, now.getUTCMonth() + 1] },
        { $eq: [{ $dayOfMonth: "$date" }, now.getUTCDate()] },
        { $lt: [{ $year: "$date" }, now.getUTCFullYear()] },
      ],
    },
  })
    .sort({ date: 1 })
    .limit(1)
    .lean();
  const entry = matches[0];
  if (!entry) return 0;
  const years = now.getUTCFullYear() - new Date(entry.date).getUTCFullYear();
  for (const who of IDENTITIES) {
    await notify({
      to: who,
      from: getOtherIdentity(who),
      type: "on_this_day",
      title: `On this day, ${years} year${years === 1 ? "" : "s"} ago 💕`,
      message: entry.note.slice(0, 80),
      memoryId: entry._id,
      url: `/?memory=${entry._id}`,
      key: `otd:${day}:${who}`,
    });
  }
  return 1;
}
