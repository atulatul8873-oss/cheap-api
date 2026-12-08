import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/mail";

const DAY = 24 * 60 * 60 * 1000;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function issueEmailToken(userId: string, email: string, purpose: "verify" | "reset") {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + (purpose === "verify" ? DAY : 60 * 60 * 1000));
  await prisma.emailToken.deleteMany({ where: { userId, purpose } });
  await prisma.emailToken.create({ data: { userId, purpose, tokenHash: hashToken(token), expiresAt } });
  const origin = (process.env.APP_URL || "http://127.0.0.1:4317").replace(/\/$/, "");
  const path = purpose === "verify" ? `/verify?token=${token}` : `/reset?token=${token}`;
  const subject = purpose === "verify" ? "Confirm your Apiproton email" : "Reset your Apiproton password";
  const text = purpose === "verify"
    ? `Confirm this address to finish creating your Apiproton account:\n\n${origin}${path}\n\nThe link expires in 24 hours.`
    : `Use this link to choose a new password:\n\n${origin}${path}\n\nThe link expires in one hour. If you did not ask for this, ignore it.`;
  await sendMail({ to: email, subject, text });
  return token;
}

export async function consumeEmailToken(token: string, purpose: "verify" | "reset") {
  const row = await prisma.emailToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!row || row.purpose !== purpose || row.expiresAt.getTime() <= Date.now()) return null;
  await prisma.emailToken.delete({ where: { id: row.id } });
  return row.user;
}
