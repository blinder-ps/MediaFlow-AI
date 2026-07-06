import { z } from "zod";
import type { GeneratedAiFields } from "./grokAI";

const Intent = z.enum(["tease", "romantic", "playful", "dominant", "explicit"]);
const Category = z.enum(["soft", "medium", "explicit"]);

const GeneratedSchema = z.object({
  short_description: z.string().min(1),
  long_description: z.string().min(1),
  tags: z.array(z.string()).min(1),
  triggers: z.array(z.string()).default([]),
  intent: Intent,
  category: Category,
});

function extractJson(text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON found in AI response");
  }
  return trimmed.slice(start, end + 1);
}

function cleanText(s: string) {
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseGeneratedAiFields(text: string): GeneratedAiFields {
  const jsonString = extractJson(text);
  const parsed = JSON.parse(jsonString) as unknown;
  const validated = GeneratedSchema.parse(parsed);

  const shortDesc = cleanText(validated.short_description).slice(0, 200);
  const longDesc = cleanText(validated.long_description).slice(0, 2000);
  const tags = Array.from(
    new Set(validated.tags.map((t) => cleanText(t).toLowerCase()).filter(Boolean))
  ).slice(0, 12);

  let triggers = validated.triggers.map((t) => cleanText(t)).filter(Boolean).slice(0, 12);
  if (triggers.length === 0) {
    triggers = [shortDesc, `more ${validated.intent}`, `${validated.category}`].filter(Boolean);
  }

  return {
    short_description: shortDesc,
    long_description: longDesc,
    description: longDesc,
    tags,
    triggers,
    intent: validated.intent,
    category: validated.category,
  };
}
