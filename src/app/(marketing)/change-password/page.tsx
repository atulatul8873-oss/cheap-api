import {privateMetadata} from '@/lib/seo';
export const metadata=privateMetadata;
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/guard';
import { TemporaryPasswordForm } from '@/components/temporary-password-form';

export default async function ChangeTemporaryPasswordPage() {
  const user = await requireUser({allowTemporaryPassword:true});
  if (!user.mustChangePassword) redirect('/profile');
  return <main className="mx-auto max-w-md px-4 py-12"><TemporaryPasswordForm /></main>;
}
