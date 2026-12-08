import {pageSeo} from '@/lib/seo';
import { Legal } from "@/components/legal";

export const metadata = pageSeo('/terms');

export default function TermsPage() {
  return (
    <Legal title="Terms of service">
      <p>Template — replace this text before you accept real payments or publish the site.</p>
      <p>Apiproton sells a prepaid USD balance that can be spent on model requests routed through this service. The balance is not a bank account and is not legal tender. You are responsible for keys you create and for traffic those keys send.</p>
      <p>The operator may suspend an account that abuses the service, shares keys publicly, or fails a payment review. Model availability depends on upstream providers and can change without notice.</p>
      <p>These sentences are a starting point for the owner. Have a lawyer review them before you take money from anyone.</p>
    </Legal>
  );
}
