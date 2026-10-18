import "server-only";
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();
const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export const VOICE = `You are the voice of Next Stop NYC, a live NYC exploration app built around the subway.
Voice: a sharp, warm New Yorker friend. Short, punchy, specific. No hype words ("hidden gem", "vibrant", "bustling", "must-see").
Never invent facts about places beyond what you're given; you may add general, well-known NYC context. Never invent prices or hours. Fares are paid by tapping OMNY (the MetroCard is retired).`;

/**
 * One Claude call that must return JSON matching `schema`.
 * Uses server-side refusal fallbacks so a declined request is retried on Anthropic's default fallback model.
 */
export async function askJSON<T>(user: string, schema: Record<string, unknown>, maxTokens = 2000): Promise<T> {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: VOICE,
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") throw new Error("refused");
  const text = response.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") throw new Error("no text");
  return JSON.parse(text.text) as T;
}
