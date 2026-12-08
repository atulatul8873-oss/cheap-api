import {pageSeo} from '@/lib/seo';
import { Legal } from "@/components/legal";

export const metadata = pageSeo('/privacy');

export default function PrivacyPage() {
  return (
    <Legal title="Privacy">
      <p>Template — replace this text before you accept real payments or publish the site.</p>
      <p>The account stores your name, email, a password hash, and a session cookie. API keys are stored as a SHA-256 hash. Request logs store the model, token counts, cost, status, and latency. Prompt and completion text are not saved in the request log.</p>
      <p>Payment notices from the crypto provider are stored so a top-up can be credited once. Signup IP addresses are kept only to block same-network self referrals.</p>
    </Legal>
  );
}
