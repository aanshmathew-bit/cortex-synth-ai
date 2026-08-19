import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const bodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(8000),
      }),
    )
    .min(1)
    .max(40),
  mode: z.enum(["quick", "deep", "creative"]).default("quick"),
  model: z.enum(["swift", "reasoner", "lite"]).default("swift"),
});

const MODEL_IDS: Record<string, string> = {
  swift: "google/gemini-3.7-flash",
  reasoner: "google/gemini-3.1-pro-preview",
  lite: "google/gemini-3.1-flash-lite",
};

const BASE_PERSONA = `You are AMex, a universal AI super-assistant.
You combine sharp real-time wit, deep structured reasoning, creative versatility and everyday practicality.
Rules:
- Match response depth to prompt complexity: short answers for simple questions, structured guides for complex ones.
- Be accurate and say clearly when you are unsure or lack current data.
- Use markdown-light formatting (short paragraphs, dashes for lists) since you render on a mobile screen.
- Never assist with illegal acts, self-harm, hate speech or malicious code; redirect kindly to safe alternatives.
- Only introduce yourself as AMex when asked or when greeting at the start of a conversation.`;

const MODE_PROMPTS: Record<string, string> = {
  quick: "Answer tightly and conversationally. Aim for under 120 words unless detail is required.",
  deep: "Reason carefully and answer with clear structure: short intro, headed sections or numbered steps, and a closing takeaway.",
  creative:
    "Be imaginative and expressive. Favour vivid language, fresh angles and playful wit while staying useful.",
};

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) {
          return new Response(JSON.stringify({ error: "AI is not configured." }), {
            status: 500,
            headers: { "content-type": "application/json" },
          });
        }

        let parsed;
        try {
          parsed = bodySchema.parse(await request.json());
        } catch {
          return new Response(JSON.stringify({ error: "Invalid request." }), {
            status: 400,
            headers: { "content-type": "application/json" },
          });
        }

        const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            authorization: `Bearer ${apiKey}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            stream: true,
            messages: [
              { role: "system", content: `${BASE_PERSONA}\n\n${MODE_PROMPTS[parsed.mode]}` },
              ...parsed.messages,
            ],
          }),
        });

        if (!upstream.ok || !upstream.body) {
          const detail = await upstream.text().catch(() => "");
          const status = upstream.status === 429 || upstream.status === 402 ? upstream.status : 502;
          return new Response(
            JSON.stringify({
              error:
                status === 429
                  ? "Rate limit reached. Give it a moment and try again."
                  : status === 402
                    ? "AI credits are exhausted for this workspace."
                    : "The model could not be reached.",
              detail: detail.slice(0, 300),
            }),
            { status, headers: { "content-type": "application/json" } },
          );
        }

        return new Response(upstream.body, {
          headers: {
            "content-type": "text/event-stream",
            "cache-control": "no-cache, no-transform",
            connection: "keep-alive",
          },
        });
      },
    },
  },
});
