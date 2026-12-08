import { Card } from '@/components/ui/card';
import { SupportContactForm } from '@/components/support-contact-form';
import { requireAdmin } from '@/lib/guard';
import { prisma } from '@/lib/db';
import { TELEGRAM_SUPPORT_KEY } from '@/lib/support-contact';

export const metadata={title:'Support contact'};
export default async function AdminSupportContactPage(){
  await requireAdmin();
  const setting=await prisma.setting.findUnique({where:{key:TELEGRAM_SUPPORT_KEY},select:{value:true}});
  return <div className="max-w-xl space-y-4"><h1 className="text-lg font-medium">Support contact</h1><p className="text-sm text-muted">Set the Telegram link customers see on their Support page. Support tickets stay available.</p><Card className="p-5"><SupportContactForm value={setting?.value ?? ''}/></Card></div>;
}
