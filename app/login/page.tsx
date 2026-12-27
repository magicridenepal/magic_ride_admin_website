import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 py-12">
      <LoginForm />
      <p className="mt-6 max-w-sm text-center text-xs text-subtle">
        This page is only for Magic Ride staff. Everything you do here is recorded.
      </p>
    </div>
  );
}
