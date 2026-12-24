"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../components/providers/auth-provider";
import AppSidebar from "../../components/layout/app-sidebar";

const actions = [
  {
    icon: "⌕",
    title: "Explore restaurants",
    description: "Discover restaurants, cuisines and menus.",
    href: "/restaurants",
    label: "Explore now",
  },
  {
    icon: "✦",
    title: "Order with Twiggy AI",
    description: "Tell your AI companion what you're craving.",
    href: "/assistant",
    label: "Start chatting",
  },
  {
    icon: "▣",
    title: "Your orders",
    description: "View your previous orders and their status.",
    href: "/orders",
    label: "View orders",
  },
  {
    icon: "◈",
    title: "Your cart",
    description: "Continue with the items you've selected.",
    href: "/cart",
    label: "Open cart",
  },
];

export default function CustomerDashboard() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !token) {
      router.replace("/login");
    }
  }, [isLoading, token, router]);

  if (isLoading || !token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0B0B0F] text-gray-400">
        Loading your dashboard...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0B0B0F] text-white">
      <div className="flex min-h-screen">
        <AppSidebar />

        <section className="min-w-0 flex-1 px-5 py-7 sm:px-8 lg:px-12">
          <header className="flex items-center justify-between">
            <div>
              <Link href="/customer" className="text-xl font-bold lg:hidden">
                Twiggy <span className="text-orange-400">Genie</span>
              </Link>
              <p className="hidden text-xs uppercase tracking-[0.2em] text-gray-500 lg:block">
                CUSTOMER WORKSPACE
              </p>
            </div>

            <Link
              href="/profile/setup"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-orange-500/30 bg-orange-500/10 font-bold text-orange-400"
              aria-label="Your profile"
            >
              {user?.name?.charAt(0).toUpperCase() ?? "U"}
            </Link>
          </header>

          {/* Welcome */}
          <section className="mt-12">
            <p className="text-sm font-semibold text-orange-400">
              YOUR PERSONAL FOOD SPACE
            </p>

            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">
              Welcome back,{" "}
              <span className="text-orange-400">
                {user?.name?.split(" ")[0] ?? "Foodie"}.
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-7 text-gray-400 sm:text-base">
              What are you craving today? Discover something delicious
              or let your AI food companion help you decide.
            </p>
          </section>

          {/* Main hero */}
          <section className="relative mt-10 overflow-hidden rounded-[28px] border border-orange-500/20 bg-gradient-to-br from-[#29180F] via-[#19151A] to-[#11131A] p-7 sm:p-10">
            <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-orange-500/15 blur-[90px]" />

            <div className="relative max-w-2xl">
              <span className="rounded-full border border-orange-400/20 bg-orange-400/10 px-4 py-2 text-xs font-semibold text-orange-300">
                ✦ MEET YOUR AI FOOD COMPANION
              </span>

              <h2 className="mt-7 text-3xl font-bold leading-tight sm:text-4xl">
                Don't know what to eat?
                <br />
                <span className="text-orange-400">
                  Just ask Twiggy.
                </span>
              </h2>

              <p className="mt-4 max-w-lg text-sm leading-7 text-gray-400">
                Describe your cravings, explore recommendations and
                discover food through a natural conversation.
              </p>

              <Link
                href="/assistant"
                className="premium-button mt-7 inline-flex rounded-xl px-6 py-3.5 text-sm font-bold"
              >
                Start AI ordering ↗
              </Link>
            </div>
          </section>

          {/* Quick actions */}
          <section className="mt-12">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
                  YOUR WORKSPACE
                </p>
                <h2 className="mt-2 text-2xl font-bold">
                  What would you like to do?
                </h2>
              </div>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {actions.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className="premium-card group rounded-2xl p-6 transition duration-300 hover:-translate-y-1 hover:border-orange-500/40"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/10 text-2xl text-orange-400">
                    {action.icon}
                  </div>

                  <h3 className="mt-6 text-lg font-bold transition group-hover:text-orange-400">
                    {action.title}
                  </h3>

                  <p className="mt-3 min-h-12 text-sm leading-6 text-gray-400">
                    {action.description}
                  </p>

                  <p className="mt-5 text-sm font-semibold text-orange-400">
                    {action.label} →
                  </p>
                </Link>
              ))}
            </div>
          </section>

          {/* Bottom discovery CTA */}
          <section className="mt-12 rounded-2xl border border-white/[0.08] bg-[#14141A] p-7 sm:p-9">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-bold">
                  Ready to discover your next favourite meal?
                </h2>
                <p className="mt-2 text-sm text-gray-400">
                  Browse restaurants and explore their menus.
                </p>
              </div>

              <Link
                href="/restaurants"
                className="premium-button inline-flex shrink-0 justify-center rounded-xl px-6 py-3.5 text-sm font-bold"
              >
                Explore restaurants ↗
              </Link>
            </div>
          </section>

          <footer className="mt-14 border-t border-white/10 py-6 text-center text-xs text-gray-600">
            Twiggy Genie · Your personal AI food companion.
          </footer>
        </section>
      </div>
    </main>
  );
}
