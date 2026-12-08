// Landing page: what Familiar is, plus "Try the demo" and "Family sign in".
import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { DemoButton } from "@/components/DemoButton";
import { createClient } from "@/lib/supabase/server";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "photo", title: "Their own photos", text: "Practice naming the people and things in their real life, not stock pictures." },
  { icon: "sparkle", title: "Set up in minutes", text: "AI suggests words for each photo. The family checks them and adds names." },
  { icon: "mic", title: "Family voice hints", text: "When a word won't come, hear a loved one say it: “It's me, Ethan!”" },
  { icon: "hint", title: "Just enough help", text: "Hints go step by step, from a clue to the first sound to the whole word." },
];

export default async function Home({ searchParams }: PageProps<"/">) {
  const { deleted } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-6 py-12">
      {deleted && (
        <p role="status" className="rounded-2xl bg-soft p-4 text-lg">
          Your account and all of your family&apos;s data have been deleted.
        </p>
      )}
      <header className="flex flex-col gap-4">
        <p className="text-xl font-bold text-primary">Familiar</p>
        <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
          Word practice built from the people and places they love.
        </h1>
        <p className="text-xl text-muted">
          For stroke survivors with aphasia, finding the right word can be hard. Familiar turns family photos and
          family voices into calm, daily practice at home.
        </p>
      </header>

      <div className="flex flex-col gap-4 sm:flex-row">
        {user ? (
          <Link
            href="/family"
            className="flex min-h-16 items-center justify-center gap-3 rounded-2xl bg-primary px-8 text-xl font-bold text-white hover:bg-primary-dark"
          >
            <Icon name="home" /> Continue
          </Link>
        ) : (
          <>
            <DemoButton />
            <Link
              href="/login"
              className="flex min-h-16 items-center justify-center gap-3 rounded-2xl border-2 border-primary bg-white px-8 text-xl font-bold text-primary hover:bg-soft"
            >
              <Icon name="person" /> Family sign in
            </Link>
          </>
        )}
      </div>

      <ul className="grid gap-4 sm:grid-cols-2">
        {FEATURES.map((feature) => (
          <li key={feature.title} className="flex gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line">
            <span className="text-primary">
              <Icon name={feature.icon} className="size-8" />
            </span>
            <div>
              <h2 className="text-xl font-bold">{feature.title}</h2>
              <p className="text-lg text-muted">{feature.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <footer className="mt-auto flex flex-col gap-2 border-t border-line pt-6 text-base text-muted">
        <p className="flex items-center gap-2">
          <Icon name="lock" className="size-5" /> Photos and recordings are private to your family. No ads, no
          trackers.
        </p>
        <p>A student prototype for the Diamond Challenge. Familiar supports, but doesn&apos;t replace, speech therapy.</p>
      </footer>
    </main>
  );
}
