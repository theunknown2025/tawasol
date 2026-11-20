import AccountSettingsCard from "@/components/account/AccountSettingsCard";

export default function MemberProfilPage() {
  return (
    <div className="p-8">
      <h1 className="mb-6 text-2xl font-bold text-foreground">Mon profil</h1>
      <AccountSettingsCard />
    </div>
  );
}
