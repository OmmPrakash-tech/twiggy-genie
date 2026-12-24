"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { ApiError } from "../../lib/api";
import { useAuth } from "../../components/providers/auth-provider";

export default function SignupPage() {
  const router = useRouter();
  const { signUp } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (name.trim().length < 2 || name.trim().length > 100) {
      setError("Name must contain between 2 and 100 characters.");
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setError("Password must contain between 8 and 128 characters.");
      return;
    }

    setIsSubmitting(true);

    try {
      await signUp({
        name: name.trim(),
        email: email.trim(),
        password,
      });

      router.replace("/profile/setup");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to create your account. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090b0f] px-5 py-12 text-white">
      <div className="pointer-events-none absolute -left-40 top-0 h-[450px] w-[450px] rounded-full bg-orange-500/10 blur-[150px]" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[450px] w-[450px] rounded-full bg-orange-600/10 blur-[150px]" />

      <div className="relative grid w-full max-w-6xl items-center gap-14 lg:grid-cols-2">
        <section className="hidden lg:block">
          <Link href="/" className="inline-flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 text-xl font-black text-black">
              T
            </div>
            <span className="text-2xl font-bold">
              Twiggy <span className="text-orange-400">Genie</span>
            </span>
          </Link>

          <div className="mt-24">
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-400">
              A smarter way to order
            </p>

            <h1 className="mt-6 text-6xl font-bold leading-tight tracking-tight">
              Your next
              <br />
              <span className="glow-text">food obsession</span>
              <br />
              starts here.
            </h1>

            <p className="mt-7 max-w-md text-lg leading-8 text-gray-400">
              Create your account and discover a smarter,
              personalized food experience powered by AI.
            </p>
          </div>
        </section>

        <section className="mx-auto w-full max-w-md">
          <div className="mb-8 text-center lg:hidden">
            <Link href="/" className="text-3xl font-bold">
              Twiggy <span className="text-orange-400">Genie</span>
            </Link>
          </div>

          <div className="premium-card rounded-[28px] p-7 shadow-2xl shadow-black/30 sm:p-10">
            <div className="mb-8">
              <p className="text-sm font-semibold text-orange-400">
                GET STARTED
              </p>

              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                Create your account
              </h2>

              <p className="mt-3 text-sm leading-6 text-gray-400">
                Join Twiggy Genie and personalize your food journey.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="name" className="mb-2 block text-sm font-medium text-gray-300">
                  Full name
                </label>

                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-xl border border-white/10 bg-[#0d1016] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10"
                />
              </div>

              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-medium text-gray-300">
                  Email address
                </label>

                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/10 bg-[#0d1016] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10"
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-medium text-gray-300">
                  Password
                </label>

                <input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full rounded-xl border border-white/10 bg-[#0d1016] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10"
                />
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="premium-button w-full rounded-xl px-4 py-4 text-sm font-bold"
              >
                {isSubmitting ? "Creating account..." : "Create your account"}
              </button>
            </form>

            <div className="my-7 border-t border-white/10" />

            <p className="text-center text-sm text-gray-400">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-orange-400 hover:text-orange-300">
                Sign in
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
