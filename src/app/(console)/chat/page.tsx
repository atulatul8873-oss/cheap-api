import { ChatPanel } from "@/components/chat-panel";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/guard";

export const metadata = { title: "Chat" };

export default async function ChatPage() {
  await requireUser();
  const models = await prisma.model.findMany({ where: { enabled: true, task: "chat" }, orderBy: { publicName: "asc" }, select: { publicName: true, freeForCustomers: true } });
  return <ChatPanel models={models.map(model => model.publicName)} freeModels={models.filter(model => model.freeForCustomers).map(model => model.publicName)} />;
}
