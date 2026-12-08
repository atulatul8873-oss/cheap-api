import { ProfilePanel } from "@/components/profile-panel";
import { requireUser } from "@/lib/guard";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  return (
    <div>
      <h1 className="mb-4 text-lg font-medium tracking-tight">Profile</h1>
      <ProfilePanel name={user.name} email={user.email} theme={user.theme} />
    </div>
  );
}
