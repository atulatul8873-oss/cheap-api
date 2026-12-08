"use server";

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/guard';
import { adminHref } from '@/lib/admin-path';
import { prisma } from '@/lib/db';
import { recordAudit } from '@/lib/audit';
import { normalizeTelegramUrl, TELEGRAM_SUPPORT_KEY } from '@/lib/support-contact';

export async function saveSupportContact(input: {intent:'save';telegram:string}|{intent:'remove'}) {
  const admin=await requireAdmin();
  const remove=input?.intent==='remove';
  const value=remove ? '' : input?.intent==='save' && typeof input.telegram==='string' ? normalizeTelegramUrl(input.telegram) : null;
  if (!remove && !value) return {ok:false,message:'Enter a Telegram username or a direct t.me link. Your saved contact was not changed.'};
  await prisma.setting.upsert({where:{key:TELEGRAM_SUPPORT_KEY},create:{key:TELEGRAM_SUPPORT_KEY,value:value!},update:{value:value!}});
  await recordAudit(admin.id,remove?'support.telegram.clear':'support.telegram.set').catch(() => undefined);
  revalidatePath('/support');
  revalidatePath(adminHref('/support-contact'));
  return {ok:true,value:value!,message:remove?'Telegram contact hidden.':'Telegram contact saved.'};
}
