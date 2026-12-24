
import Link from "next/link";
import HeroCarousel from "../components/landing/hero-carousel";

const features = [
  {
    icon: "✦",
    title: "AI-powered discovery",
    description: "Tell Twiggy what you're craving. Let AI help you discover your next favourite meal.",
  },
  {
    icon: "◈",
    title: "Explore restaurants",
    description: "Discover restaurants, cuisines and menus in one seamless experience.",
  },
  {
    icon: "↗",
    title: "Effortless ordering",
    description: "From choosing your meal to checkout, enjoy a simpler ordering experience.",
  },
];

const steps = [
  { number: "01", title: "Tell us what you crave", description: "Describe your mood, taste or favourite cuisine." },
  { number: "02", title: "Discover your meal", description: "Explore restaurants and find something you'll love." },
  { number: "03", title: "Order and enjoy", description: "Complete your order and follow its progress." },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#0B0B0F] text-white">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#0B0B0F]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 text-xl font-black text-black">
              T
            </div>
            <span className="text-xl font-bold tracking-tight">
              Twiggy <span className="text-orange-400">Genie</span>
            </span>
          </Link>

          <div className="hidden items-center gap-8 text-sm text-gray-400 md:flex">
            <Link href="#home" className="transition hover:text-white">Home</Link>
            <Link href="#features" className="transition hover:text-white">Features</Link>
            <Link href="#how-it-works" className="transition hover:text-white">How it works</Link>
            <Link href="/restaurants" className="transition hover:text-white">Explore food</Link>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/login" className="hidden rounded-full px-4 py-2.5 text-sm font-semibold text-gray-300 transition hover:text-white sm:block">
              Log in
            </Link>
            <Link href="/signup" className="rounded-full bg-orange-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-orange-400 hover:shadow-lg hover:shadow-orange-500/20">
              Get started <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section id="home" className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-24 pt-16 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:pb-32 lg:pt-24">
        <div className="pointer-events-none absolute -left-48 top-0 h-[500px] w-[500px] rounded-full bg-orange-500/[0.08] blur-[130px]" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-400/20 bg-orange-400/[0.08] px-4 py-2 text-xs font-semibold tracking-wide text-orange-300">
            <span className="h-2 w-2 rounded-full bg-orange-400 shadow-[0_0_12px_#fb923c]" />
            YOUR AI-POWERED FOOD COMPANION
          </div>

          <h1 className="mt-8 text-5xl font-bold leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl">
            Cravings meet
            <br />
            <span className="bg-gradient-to-r from-orange-300 via-orange-500 to-amber-400 bg-clip-text text-transparent">
              intelligence.
            </span>
          </h1>

          <p className="mt-7 max-w-xl text-base leading-8 text-gray-400 sm:text-lg">
            Finding your next favourite meal should be effortless.
            Discover restaurants, explore flavours and order food
            with the help of your personal AI food companion.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <Link href="/assistant" className="rounded-full bg-orange-500 px-7 py-4 text-sm font-bold text-black shadow-lg shadow-orange-500/20 transition hover:-translate-y-1 hover:bg-orange-400">
              <span aria-hidden="true">✦ </span> Order with AI <span aria-hidden="true">↗</span>
            </Link>
            <Link href="/restaurants" className="rounded-full border border-white/15 bg-white/[0.04] px-7 py-4 text-sm font-semibold text-white transition hover:border-orange-400/50 hover:bg-white/[0.08]">
              Explore restaurants
            </Link>
          </div>

          <div className="mt-12 flex flex-wrap gap-8 border-t border-white/[0.08] pt-7">
            <div>
              <p className="text-sm font-bold text-white">Smart discovery</p>
              <p className="mt-1 text-xs text-gray-500">Find what you love</p>
            </div>
            <div>
              <p className="text-sm font-bold text-white">One conversation</p>
              <p className="mt-1 text-xs text-gray-500">Simpler food ordering</p>
            </div>
            <div>
              <p className="text-sm font-bold text-white">Your preferences</p>
              <p className="mt-1 text-xs text-gray-500">Personalized experience</p>
            </div>
          </div>
        </div>

        {/* Automatic food image carousel */}
        <HeroCarousel />
      </section>

      {/* Features */}
      <section id="features" className="border-y border-white/[0.06] bg-[#101015] px-5 py-24 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-orange-400">WHY TWIGGY GENIE</p>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
              Food discovery, <span className="text-orange-400">reimagined.</span>
            </h2>
            <p className="mt-5 leading-7 text-gray-400">
              More than finding a restaurant. A smarter way to decide what to eat and make ordering simpler.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title} className="group rounded-3xl border border-white/[0.08] bg-[#17171D] p-7 transition duration-300 hover:-translate-y-1 hover:border-orange-500/30">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500/10 text-2xl text-orange-400 transition group-hover:bg-orange-500/20">
                  {feature.icon}
                </div>
                <h3 className="mt-7 text-xl font-bold">{feature.title}</h3>
                <p className="mt-3 text-sm leading-7 text-gray-400">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-orange-400">THE EXPERIENCE</p>
          <h2 className="mt-4 text-3xl font-bold sm:text-5xl">Three steps. One delicious journey.</h2>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-gray-400">
            From the first craving to the final bite, make food ordering easier.
          </p>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {steps.map((step) => (
            <div key={step.number} className="rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#19191F] to-[#111116] p-8">
              <p className="text-5xl font-black tracking-tight text-orange-500/50">{step.number}</p>
              <h3 className="mt-7 text-xl font-bold">{step.title}</h3>
              <p className="mt-3 text-sm leading-7 text-gray-400">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 pb-24 sm:px-8">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[32px] border border-orange-400/20 bg-gradient-to-br from-[#26170F] via-[#1B1515] to-[#121218] px-7 py-16 text-center sm:px-12">
          <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 rounded-full bg-orange-500/15 blur-[90px]" />
          <div className="relative">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-orange-300">YOUR NEXT MEAL IS WAITING</p>
            <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-bold sm:text-5xl">
              Let your cravings lead the way.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-gray-400">
              Start exploring restaurants or let your AI companion help you find something delicious.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link href="/assistant" className="rounded-full bg-orange-500 px-7 py-4 text-sm font-bold text-black transition hover:bg-orange-400">
                Talk to Twiggy AI ↗
              </Link>
              <Link href="/restaurants" className="rounded-full border border-white/15 px-7 py-4 text-sm font-semibold transition hover:bg-white/10">
                Browse restaurants
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.07] px-5 py-9 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 sm:flex-row">
          <Link href="/" className="text-lg font-bold">
            Twiggy <span className="text-orange-400">Genie</span>
          </Link>
          <p className="text-xs text-gray-500">
            Discover food differently. © 2026 Twiggy Genie.
          </p>
          <div className="flex gap-6 text-xs text-gray-400">
            <Link href="/restaurants" className="hover:text-orange-400">Restaurants</Link>
            <Link href="/login" className="hover:text-orange-400">Login</Link>
            <Link href="/signup" className="hover:text-orange-400">Sign up</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
