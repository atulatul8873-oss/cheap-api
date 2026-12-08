import {privateMetadata} from '@/lib/seo';
import Link from "next/link";
import { prisma } from "@/lib/db";
import { consumeEmailToken } from "@/lib/email-token";

export const metadata = { ...privateMetadata, title: "Confirm email" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  const user = token ? await consumeEmailToken(token, "verify") : null;
  if (user) await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-lg font-medium tracking-tight">Email confirmation</h1>
      <p className="mt-3 text-sm">{user ? "Your email is confirmed. You can sign in." : "That confirmation link is invalid or expired."}</p>
      <p className="mt-4 text-sm"><Link href="/login">Log in</Link></p>
    </main>
  );
}
