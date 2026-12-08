import {privateMetadata} from '@/lib/seo';
export const metadata=privateMetadata;
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/guard";


export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <Shell
      user={{
        id: user.id,
        email: user.email,
        name: user.name,
        balanceCredits: user.balanceCredits,
        theme: user.theme,
      }}
    >
      {children}
    </Shell>
  );
}
