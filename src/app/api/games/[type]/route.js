import { withIdentity, UserError } from "@/lib/api";
import { poll, perform } from "@/lib/games/store";

export const GET = withIdentity("GET /api/games/:type", ({ identity, params }) => poll(params.type, identity));

export const POST = withIdentity("POST /api/games/:type", async ({ request, identity, params }) => {
  const action = await request.json().catch(() => null);
  if (!action || typeof action.kind !== "string") throw new UserError("Bad request.");
  return perform(params.type, identity, action);
});
