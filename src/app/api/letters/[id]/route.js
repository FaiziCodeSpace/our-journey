import { isValidObjectId } from "mongoose";
import { withIdentity, UserError } from "@/lib/api";
import Letter from "@/lib/models/Letter";

/** Opens a letter. The server checks the date, not the browser. */
export const POST = withIdentity("POST /api/letters/:id", async ({ identity, params }) => {
  if (!isValidObjectId(params.id)) throw new UserError("Letter not found.", 404);
  const letter = await Letter.findOne({ _id: params.id, recipient: identity });
  if (!letter) throw new UserError("Letter not found.", 404);
  if (letter.openAt > new Date()) throw new UserError("Not yet! This one is still locked 🔒", 403);
  if (!letter.openedAt) {
    letter.openedAt = new Date();
    letter.announced = true;
    await letter.save();
  }
  return { body: letter.body, openedAt: letter.openedAt };
});

export const DELETE = withIdentity("DELETE /api/letters/:id", async ({ identity, params }) => {
  if (!isValidObjectId(params.id)) throw new UserError("Letter not found.", 404);
  const { deletedCount } = await Letter.deleteOne({ _id: params.id, author: identity });
  if (!deletedCount) throw new UserError("You can only delete letters you wrote.", 403);
  return { ok: true };
});
