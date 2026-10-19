import "server-only";
import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

/**
 * Two tiers, both overridable by env:
 * - "smart" (Sonnet): the plan write-up and understanding typed tweaks — where quality shows most, and rarer.
 * - "fast" (Haiku, ~40× cheaper than Opus): the "why go now" pitch on every LIVE suggestion and the recap line.
 */
const MODELS = {
  smart: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
  fast: process.env.ANTHROPIC_MODEL_FAST || "claude-haiku-5-5",
} as const;
export type Tier = keyof typeof MODELS;

// Haiku has no server-side refusal fallback, so only send that option to models that support it
const supportsFallback = (model: string) => !model.includes("haiku");

export const VOICE = `You are the voice of Next Stop NYC, a live NYC exploration app built around the subway.
Voice: a sharp, warm New Yorker friend. Short, punchy, specific. No hype words ("hidden gem", "vibrant", "bustling", "must-see").
Never invent facts about places beyond what you're given; you may add general, well-known NYC context. Never invent prices or hours. Fares are paid by tapping OMNY (the MetroCard is retired).`;

// Same question, same answer: reuse it for 6 hours instead of paying for it again (the same place pitched twice, a re-rendered plan)
const answers = new Map<string, { at: number; value: unknown }>();
const ANSWER_TTL = 6 * 3600_000;

/** One Claude call that must return JSON matching `schema`. */
export async function askJSON<T>(user: string, schema: Record<string, unknown>, maxTokens = 2000, tier: Tier = "smart"): Promise<T> {
  const model = MODELS[tier];
  const key = createHash("sha256").update(`${model}\n${JSON.stringify(schema)}\n${user}`).digest("hex");
  const hit = answers.get(key);
  if (hit && Date.now() - hit.at < ANSWER_TTL) return hit.value as T;

  const response = await client.beta.messages.create({
    model,
    max_tokens: maxTokens,
    ...(supportsFallback(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    system: VOICE,
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") throw new Error("refused");
  const text = response.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") throw new Error("no text");
  const value = JSON.parse(text.text) as T;

  if (answers.size > 1000) answers.delete(answers.keys().next().value!);
  answers.set(key, { at: Date.now(), value });
  return value;
}

/**
 * Per-visitor limits on AI calls, so one heavy user or a bot can't run up the bill:
 * 40 an hour and 150 a day per IP. In memory, so it's per server instance — a speed bump, not a vault.
 */
const usage = new Map<string, number[]>();
const PER_HOUR = 40, PER_DAY = 150;

export function overLimit(request: Request): boolean {
  const ip = (request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "local").split(",")[0].trim();
  const now = Date.now();
  const recent = (usage.get(ip) ?? []).filter((t) => now - t < 24 * 3600_000);
  if (recent.length >= PER_DAY || recent.filter((t) => now - t < 3600_000).length >= PER_HOUR) {
    usage.set(ip, recent);
    return true;
  }
  recent.push(now);
  usage.set(ip, recent);
  if (usage.size > 5000) usage.delete(usage.keys().next().value!);
  return false;
}
