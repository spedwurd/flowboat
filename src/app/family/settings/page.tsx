// Family settings: name, Patient-mode PIN, privacy information, and "Delete all my data".
import { requirePatient, isDemoUser } from "@/lib/data";
import { SettingsForm } from "@/components/family/SettingsForm";
import { DeleteAccount } from "@/components/family/DeleteAccount";

export default async function SettingsPage() {
  const { user, patient } = await requirePatient();

  return (
    <>
      <h1 className="text-3xl font-bold">Settings</h1>

      <SettingsForm name={patient.display_name} hasPin={Boolean(patient.patient_mode_pin_hash)} />

      <section className="flex flex-col gap-3 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-line">
        <h2 className="text-2xl font-bold">Your privacy</h2>
        <ul className="flex list-disc flex-col gap-2 pl-6 text-lg">
          <li>Photos and voice recordings are stored in private storage. Only your family account can open them.</li>
          <li>Location data is removed from photos before they are uploaded.</li>
          <li>Photos are sent to Claude (by Anthropic) only to suggest words. Faces are never identified.</li>
          <li>Familiar has no ads and no tracking or analytics tools.</li>
          <li>Familiar is a student prototype. It isn&apos;t a medical device and isn&apos;t certified for medical records (HIPAA).</li>
        </ul>
      </section>

      <DeleteAccount isDemo={isDemoUser(user.email)} />
    </>
  );
}
