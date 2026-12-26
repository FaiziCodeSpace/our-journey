import { withIdentity, UserError } from "@/lib/api";
import { getOtherIdentity, names } from "@/lib/identity";
import Letter from "@/lib/models/Letter";
import { notify } from "@/lib/notify";

/** The body of a locked letter never leaves the server for its recipient. */
function serialize(l, identity) {
  const mine = l.author === identity;
  const locked = new Date(l.openAt) > new Date();
  return {
    _id: String(l._id),
    author: l.author,
    title: l.title,
    openAt: l.openAt,
    openedAt: l.openedAt,
    createdAt: l.createdAt,
    mine,
    locked,
    body: mine || (!locked && l.openedAt) ? l.body : null,
  };
}

export const GET = withIdentity("GET /api/letters", async ({ identity }) => {
  const letters = await Letter.find().sort({ openAt: 1 }).lean();
  return letters.map((l) => serialize(l, identity));
});

export const POST = withIdentity("POST /api/letters", async ({ request, identity }) => {
  const { title, body, openAt } = await request.json().catch(() => ({}));
  if (typeof title !== "string" || !title.trim()) throw new UserError("Give your letter a title.");
  if (typeof body !== "string" || !body.trim()) throw new UserError("Write something first.");
  if (title.trim().length > 120) throw new UserError("That title is too long.");
  if (body.trim().length > 10000) throw new UserError("That letter is too long (10,000 characters max).");
  const when = new Date(openAt);
  if (Number.isNaN(when.getTime())) throw new UserError("Pick a date for it to open.");
  if (when <= new Date()) throw new UserError("Pick a time in the future.");

  const recipient = getOtherIdentity(identity);
  const letter = await Letter.create({
    author: identity, recipient, title: title.trim(), body: body.trim(), openAt: when,
  });
  await notify({
    to: recipient,
    from: identity,
    type: "letter_new",
    title: `${names(identity).subj} sealed a letter for you 🔒`,
    message: "Open the app to see when it unlocks.",
    url: "/?tab=letters",
  });
  return serialize(letter.toObject(), identity);
});
