// Login / create-account page for family members. (Patients never log in: see Patient mode.)
import Link from "next/link";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-12">
      <Link href="/" className="text-lg text-muted underline underline-offset-4">
        ← Familiar
      </Link>
      <h1 className="text-3xl font-bold">Family sign in</h1>
      <p className="text-lg text-muted">
        Family members set up photos and voice hints. The person practicing never needs to log in.
      </p>
      <LoginForm />
    </main>
  );
}
