import {pageSeo} from '@/lib/seo';
import { Legal } from "@/components/legal";
import { getSettings } from "@/lib/settings";

export const metadata = pageSeo('/contacts');

export default async function ContactsPage() {
  const settings = await getSettings();
  return (
    <Legal title="Contacts">
      <p>Template — replace this text before you accept real payments or publish the site.</p>
      <p>Support email: <a className="text-foreground" href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a></p>
      <p>Signed-in users can also open a ticket from the Support page. Include the payment id or the key prefix when you write.</p>
    </Legal>
  );
}
