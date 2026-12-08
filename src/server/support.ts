"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { adminHref } from "@/lib/admin-path";
import { requireAdmin, requireUser } from "@/lib/guard";
import type { ActionResult } from "@/server/auth";

export async function createTicketAction(input: { subject: string; body: string }): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (subject.length < 3 || subject.length > 120) return { ok: false, error: "Add a subject between 3 and 120 characters." };
  if (body.length < 3 || body.length > 5000) return { ok: false, error: "Describe the issue in 5000 characters or less." };
  const ticket = await prisma.ticket.create({
    data: { userId: user.id, subject, status: "open", messages: { create: { authorId: user.id, body, isAdmin: false } } },
  });
  revalidatePath("/support");
  return { ok: true, id: ticket.id };
}

export async function replyTicketAction(input: { ticketId: string; body: string }): Promise<ActionResult> {
  const user = await requireUser();
  const body = input.body.trim();
  if (body.length < 1 || body.length > 5000) return { ok: false, error: "Write a reply." };
  const ticket = await prisma.ticket.findUnique({ where: { id: input.ticketId } });
  if (!ticket || ticket.userId !== user.id) return { ok: false, error: "Ticket not found." };
  if (ticket.status === "closed") return { ok: false, error: "This ticket is closed." };
  await prisma.ticketMessage.create({ data: { ticketId: ticket.id, authorId: user.id, body, isAdmin: false } });
  await prisma.ticket.update({ where: { id: ticket.id }, data: { status: "open" } });
  revalidatePath(`/support/${ticket.id}`);
  revalidatePath("/support");
  revalidatePath("/admin/tickets");
  return { ok: true };
}

export async function closeTicketAction(ticketId: string): Promise<ActionResult> {
  const user = await requireUser();
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!ticket || ticket.userId !== user.id) return { ok: false, error: "Ticket not found." };
  await prisma.ticket.update({ where: { id: ticket.id }, data: { status: "closed" } });
  revalidatePath(`/support/${ticket.id}`);
  revalidatePath("/support");
  return { ok: true };
}

export async function adminReplyTicketAction(input: { ticketId: string; body: string }): Promise<ActionResult> {
  const admin = await requireAdmin();
  const body = input.body.trim();
  if (body.length < 1 || body.length > 5000) return { ok: false, error: "Write a reply." };
  const ticket = await prisma.ticket.findUnique({ where: { id: input.ticketId } });
  if (!ticket) return { ok: false, error: "Ticket not found." };
  if (ticket.status === "closed") return { ok: false, error: "This ticket is closed." };
  await prisma.ticketMessage.create({ data: { ticketId: ticket.id, authorId: admin.id, body, isAdmin: true } });
  await prisma.ticket.update({ where: { id: ticket.id }, data: { status: "answered" } });
  revalidatePath(`/support/${ticket.id}`);
  revalidatePath(adminHref("/tickets"));
  revalidatePath(adminHref(`/tickets/${ticket.id}`));
  revalidatePath("/admin/tickets");
  return { ok: true };
}

export async function adminCloseTicketAction(ticketId: string): Promise<ActionResult> {
  await requireAdmin();
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!ticket) return { ok: false, error: "Ticket not found." };
  await prisma.ticket.update({ where: { id: ticket.id }, data: { status: "closed" } });
  revalidatePath(adminHref("/tickets"));
  revalidatePath(adminHref(`/tickets/${ticket.id}`));
  revalidatePath("/admin/tickets");
  return { ok: true };
}
