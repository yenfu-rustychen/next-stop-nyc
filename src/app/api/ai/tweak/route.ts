import { askJSON, overLimit } from "@/lib/claude";
import { MOODS } from "@/data/places";

type Body = {
  text: string;
  prefs: { moods: string[]; budget: number; walk: string; who: string; vibe: number };
  stops: { id: string; name: string; locked: boolean }[];
};
export type Tweak = {
  moods: string[];
  budget: number;
  walk: "less" | "some" | "lots";
  vibe: number;
  who: "solo" | "couple" | "friends" | "family";
  removeIds: string[];
  reply: string;
};

const schema = {
  type: "object",
  properties: {
    moods: { type: "array", items: { type: "string", enum: MOODS.map((m) => m.id) } },
    budget: { type: "integer", description: "max price level per stop: 0 free, 1 $, 2 $$, 3 $$$" },
    walk: { type: "string", enum: ["less", "some", "lots"], description: "walking preference" },
    vibe: { type: "number", description: "0 = tourist classics, 1 = local discoveries" },
    who: { type: "string", enum: ["solo", "couple", "friends", "family"] },
    removeIds: { type: "array", items: { type: "string" }, description: "ids of unlocked stops the user wants gone" },
    reply: { type: "string", description: "one short sentence confirming what changed" },
  },
  required: ["moods", "budget", "walk", "vibe", "who", "removeIds", "reply"],
  additionalProperties: false,
};

export async function POST(request: Request) {
  if (overLimit(request)) return Response.json({ error: "limit" }, { status: 429 });
  const body = (await request.json()) as Body;
  if (!body?.text || body.text.length > 300) return Response.json({ error: "bad request" }, { status: 400 });
  const prompt = `Translate the user's request into updated trip preferences.
Current prefs: ${JSON.stringify(body.prefs)}
Current stops: ${JSON.stringify(body.stops)}
Rules: never remove locked stops. "cheaper" lowers budget; "less walking" → walk less; "more local" → raise vibe toward 1; "classics" → lower vibe; kids → who family + kids mood; "skip X" → removeIds.
User says: "${body.text}"`;
  try {
    return Response.json(await askJSON<Tweak>(prompt, schema, 800));
  } catch {
    return Response.json({ error: "ai unavailable" }, { status: 503 });
  }
}
