import { log } from "@/lib/log";

type Message = { to: string; subject: string; text: string };

// Cloudflare Workers cannot open SMTP connections, so mail goes through Resend's HTTPS API.
export function mailIsConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendMail(message: Message) {
  const from = process.env.MAIL_FROM || "Apiproton <noreply@localhost>";
  if (!process.env.RESEND_API_KEY) throw new Error("Mail is not configured. Set RESEND_API_KEY.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text }),
  });
  if (!response.ok) {
    log("error", "mail-failed", { status: response.status });
    throw new Error("The mail service rejected the message.");
  }
}
