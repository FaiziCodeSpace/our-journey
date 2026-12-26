import { withIdentity } from "@/lib/api";
import { summary } from "@/lib/games/store";

export const GET = withIdentity("GET /api/games", ({ identity }) => summary(identity));
