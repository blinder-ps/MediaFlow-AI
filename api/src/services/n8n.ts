import { env } from "../env";
import { prisma } from "../prisma";

export async function sendToN8nWebhook(payload: unknown, opts?: { webhookUrl?: string }) {
  let url = opts?.webhookUrl ?? env.N8N_WEBHOOK_URL;
  if (!url) {
    const row = await prisma.settings.findUnique({ where: { key: "n8n.webhookUrl" } });
    if (row?.value) url = typeof row.value === "string" ? row.value : (row.value as any)?.url;
  }
  if (!url) return { ok: false, reason: "N8N_WEBHOOK_URL not configured" };

  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });

  return { ok: res.ok, status: res.status, body: await res.text() };
}

