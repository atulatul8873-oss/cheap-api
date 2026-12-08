"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { adminCloseTicketAction, adminReplyTicketAction, closeTicketAction, createTicketAction, replyTicketAction } from "@/server/support";

export function NewTicketForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const result = await createTicketAction({ subject: String(data.get("subject") ?? ""), body: String(data.get("body") ?? "") });
      if (!result.ok) { setError(result.error); return; }
      router.push(`/support/${result.id}`);
      router.refresh();
    }}>
      <Input name="subject" placeholder="Subject" required />
      <Textarea name="body" placeholder="What happened?" required />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit">Open ticket</Button>
    </form>
  );
}

export function ReplyForm({ ticketId, closed }: { ticketId: string; closed: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  if (closed) return <p className="text-sm text-muted">This ticket is closed.</p>;
  return (
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      const body = String(new FormData(event.currentTarget).get("body") ?? "");
      const result = await replyTicketAction({ ticketId, body });
      if (!result.ok) { setError(result.error); return; }
      event.currentTarget.reset();
      router.refresh();
    }}>
      <Textarea name="body" placeholder="Write a reply" required />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit">Send</Button>
        <Button type="button" variant="outline" onClick={async () => { await closeTicketAction(ticketId); router.refresh(); }}>Close ticket</Button>
      </div>
    </form>
  );
}

export function AdminReplyForm({ ticketId, closed }: { ticketId: string; closed: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  if (closed) return <p className="text-sm text-muted">This ticket is closed.</p>;
  return (
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      const body = String(new FormData(event.currentTarget).get("body") ?? "");
      const result = await adminReplyTicketAction({ ticketId, body });
      if (!result.ok) { setError(result.error); return; }
      event.currentTarget.reset();
      router.refresh();
    }}>
      <Textarea name="body" placeholder="Reply to the customer" required />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit">Send reply</Button>
        <Button type="button" variant="outline" onClick={async () => { await adminCloseTicketAction(ticketId); router.refresh(); }}>Close ticket</Button>
      </div>
    </form>
  );
}
