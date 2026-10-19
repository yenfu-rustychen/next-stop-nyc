import { askJSON, overLimit } from "@/lib/claude";

type Body = {
  kind: "plan" | "live" | "recap";
  context: string;
  stops: { name: string; hood: string; time?: string; tip: string; how?: string; seen?: string }[];
};
export type Narration = { title: string; intro: string; lines: string[] };

const schema = {
  type: "object",
  properties: {
    title: { type: "string", description: "3-6 word title for this outing" },
    intro: { type: "string", description: "One or two sentences setting it up, mention timing/weather if relevant" },
    lines: { type: "array", items: { type: "string" }, description: "One short line per stop, same order, max 18 words each" },
  },
  required: ["title", "intro", "lines"],
  additionalProperties: false,
};

export async function POST(request: Request) {
  if (overLimit(request)) return Response.json({ error: "limit" }, { status: 429 });
  const body = (await request.json()) as Body;
  if (!body?.stops?.length || body.stops.length > 10) return Response.json({ error: "bad request" }, { status: 400 });
  const stops = body.stops
    .map((s, i) => `${i + 1}. ${s.time ? `${s.time} — ` : ""}${s.name} (${s.hood})${s.how ? ` · getting there: ${s.how}` : ""}\n   local tip: ${s.tip}${s.seen ? `\n   as seen in: ${s.seen}` : ""}`)
    .join("\n");
  const prompt =
    body.kind === "recap"
      ? `The user just finished (or planned) this NYC day. Context: ${body.context}\nStops:\n${stops}\nWrite a 3-6 word title for their day, and as the intro ONE punchy, warm sentence (max 22 words) recapping it like a friend would — specific to these places. lines must be an empty array.`
      : body.kind === "live"
      ? `The user is in NYC right now and tapped "Take me somewhere". Context: ${body.context}\nThe app picked:\n${stops}\nWrite a title, an intro that sells going right now (reference the train if given), and one line for the stop that makes them want to go.`
      : `The user planned a day in NYC. Context: ${body.context}\nItinerary:\n${stops}\nWrite a title for the day, a short intro, and one line per stop (why it's good at that moment / what to do there).`;
  try {
    // the plan write-up is the showpiece (Sonnet); LIVE pitches and the recap line are short and frequent (Haiku)
    const out = await askJSON<Narration>(prompt.slice(0, 6000), schema, 1500, body.kind === "plan" ? "smart" : "fast");
    return Response.json(out);
  } catch {
    return Response.json({ error: "ai unavailable" }, { status: 503 });
  }
}
