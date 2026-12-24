"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { ApiError } from "../../lib/api";
import { useAuth } from "../../components/providers/auth-provider";

export default function LoginPage() {
  const router = useRouter();
  const { signIn } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    setIsSubmitting(true);

    try {
      await signIn({ email: email.trim(), password });
      router.replace("/customer");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to sign in. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-screen overflow-hidden bg-[#090b0f] text-white">
      <div className="pointer-events-none absolute -left-40 top-0 h-[500px] w-[500px] rounded-full bg-orange-500/10 blur-[150px]" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[450px] w-[450px] rounded-full bg-orange-600/10 blur-[150px]" />

      <div className="relative mx-auto grid min-h-screen w-full max-w-7xl items-center gap-12 px-6 py-12 lg:grid-cols-2 lg:px-12">
        <section className="hidden lg:block">
          <Link href="/" className="inline-flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 text-xl font-black text-black shadow-lg shadow-orange-500/20">
              T
            </div>
            <span className="text-2xl font-bold tracking-tight">
              Twiggy <span className="text-orange-400">Genie</span>
            </span>
          </Link>

          <div className="mt-24 max-w-xl">
            <p className="mb-5 text-xs font-bold uppercase tracking-[0.3em] text-orange-400">
              Your food. Your assistant.
            </p>

            <h1 className="text-6xl font-bold leading-[1.12] tracking-tight">
              Food discovery,
              <br />
              <span className="glow-text">reimagined.</span>
            </h1>

            <p className="mt-7 max-w-md text-lg leading-8 text-[#9299a5]">
              Discover restaurants, explore menus and manage
              your food orders through an intelligent assistant
              built around your preferences.
            </p>

            <div className="mt-14 grid max-w-md grid-cols-2 gap-4">
              <div className="premium-card rounded-2xl p-5">
                <p className="text-2xl font-bold text-orange-400">AI</p>
                <p className="mt-2 text-sm text-gray-400">
                  Intelligent food discovery
                </p>
              </div>

              <div className="premium-card rounded-2xl p-5">
                <p className="text-2xl font-bold text-orange-400">MCP</p>
                <p className="mt-2 text-sm text-gray-400">
                  Assistant-powered ordering
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-md">
          <div className="mb-10 text-center lg:hidden">
            <Link href="/" className="text-3xl font-bold">
              Twiggy <span className="text-orange-400">Genie</span>
            </Link>
          </div>

          <div className="premium-card rounded-[28px] p-7 shadow-2xl shadow-black/30 sm:p-10">
            <div className="mb-9">
              <p className="text-sm font-semibold text-orange-400">
                WELCOME BACK
              </p>

              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                Sign in to your account
              </h2>

              <p className="mt-3 text-sm leading-6 text-gray-400">
                Continue your personalized food experience.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-medium text-gray-300"
                >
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
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-medium text-gray-300"
                >
                  Password
                </label>

                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-white/10 bg-[#0d1016] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="premium-button w-full rounded-xl px-4 py-4 text-sm font-bold"
              >
                {isSubmitting ? "Signing in..." : "Sign in to Twiggy Genie"}
              </button>
            </form>

            <div className="my-8 border-t border-white/10" />

            <p className="text-center text-sm text-gray-400">
              New to Twiggy Genie?{" "}
              <Link
                href="/signup"
                className="font-semibold text-orange-400 transition hover:text-orange-300"
              >
                Create an account
              </Link>
            </p>
          </div>

          <p className="mt-7 text-center text-xs text-gray-600">
            Discover better food. Make smarter choices.
          </p>
        </section>
      </div>
    </main>
  );
}
