// The frame around every patient screen: a calm header, plus a way back for the family.
// In Patient mode that's the press-and-hold "Family" button; when a family member is just
// previewing practice, it's a normal link.
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { FamilyExitButton } from "./FamilyExitButton";

interface Props {
  patientName: string;
  patientMode: boolean;
  hasPin: boolean;
  children: React.ReactNode;
}

export function PatientShell({ patientName, patientMode, hasPin, children }: Props) {
  return (
    <div className="flex min-h-dvh flex-col bg-cream text-2xl">
      <header className="flex items-center justify-between gap-4 px-5 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
        <p className="text-2xl font-bold text-primary">Hi, {patientName}</p>
        {patientMode ? (
          <FamilyExitButton hasPin={hasPin} />
        ) : (
          <Link href="/family" className="flex min-h-12 items-center gap-2 rounded-xl px-4 text-base text-muted ring-1 ring-line">
            <Icon name="back" className="size-5" /> Family area
          </Link>
        )}
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {children}
      </main>
    </div>
  );
}
