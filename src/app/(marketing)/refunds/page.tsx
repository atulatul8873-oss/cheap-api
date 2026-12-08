import {pageSeo} from '@/lib/seo';
import { Legal } from "@/components/legal";

export const metadata = pageSeo('/refunds');

export default function RefundsPage() {
  return (
    <Legal title="Refunds">
      <p>Template — replace this text before you accept real payments or publish the site.</p>
      <p>Balance is added after a confirmed crypto payment. Because the payment is settled by the network, refunds are not automatic. Write to the support email on the Contacts page with the payment id if a confirmed invoice was not applied.</p>
      <p>Unused balance may be reviewed case by case. Dollars already spent on model requests are not refundable. Edit this policy so it matches how you actually operate.</p>
    </Legal>
  );
}
