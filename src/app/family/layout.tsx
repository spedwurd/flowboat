// Layout for the family area: a simple top bar with navigation and sign-out.
import Link from "next/link";
import { signOut } from "@/app/actions";
import { Icon } from "@/components/Icon";

export default function FamilyLayout({ children }: LayoutProps<"/family">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line bg-white">
        <nav className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4 text-lg">
          <Link href="/family" className="mr-auto text-xl font-bold text-primary">
            Familiar <span className="font-normal text-muted">· Family</span>
          </Link>
          <Link href="/family" className="flex min-h-11 items-center gap-2 hover:underline">
            <Icon name="photo" className="size-5" /> Photos
          </Link>
          <Link href="/family/settings" className="flex min-h-11 items-center gap-2 hover:underline">
            <Icon name="lock" className="size-5" /> Settings
          </Link>
          <form action={signOut}>
            <button type="submit" className="min-h-11 text-muted hover:underline">
              Sign out
            </button>
          </form>
        </nav>
      </header>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-8">{children}</main>
    </div>
  );
}
