import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectDB } from "@/lib/db";
import { getIdentity } from "@/lib/identity";

const isDev = process.env.NODE_ENV !== "production";

/** An error whose message is safe to show to the person. */
export class UserError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Wraps a route handler: resolves identity from the session (never from
 * the request), connects to Mongo, and turns errors into JSON.
 */
export function withIdentity(name, handler) {
  return async (request, ctx) => {
    const identity = getIdentity(await auth());
    if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try {
      await connectDB();
      const params = ctx?.params ? await ctx.params : {};
      return NextResponse.json(await handler({ request, identity, params }));
    } catch (err) {
      if (err instanceof UserError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      console.error(`[${name}] failed:`, err);
      return NextResponse.json(
        { error: "Something went wrong", detail: isDev ? err.message : undefined },
        { status: 500 }
      );
    }
  };
}
