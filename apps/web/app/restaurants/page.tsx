
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { getRestaurants, type Restaurant } from "../../lib/restaurants";
import { useAuth } from "../../components/providers/auth-provider";
import AppSidebar from "../../components/layout/app-sidebar";

const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
];

const CUISINES = [
  "All",
  "North Indian",
  "South Indian",
  "Chinese",
  "Italian",
  "Desserts",
  "Fast Food",
];

function priceLabel(band: number) {
  return ["", "₹", "₹₹", "₹₹₹", "₹₹₹₹"][band] ?? "₹";
}

export default function HomePage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [city, setCity] = useState("Bengaluru");
  const [search, setSearch] = useState("");
  const [cuisine, setCuisine] = useState("All");
  const [openOnly, setOpenOnly] = useState(true);
  const [loadingRestaurants, setLoadingRestaurants] = useState(true);
  const [error, setError] = useState("");

  const loadRestaurants = useCallback(async () => {
    setLoadingRestaurants(true);
    setError("");

    try {
      const result = await getRestaurants({
        city,
        search: search.trim() || undefined,
        cuisine: cuisine === "All" ? undefined : cuisine,
        isOpen: openOnly,
        sortBy: "rating",
        page: 1,
        limit: 30,
      });

      setRestaurants(result.restaurants);
    } catch {
      setError("Unable to load restaurants. Check that the API server is running.");
    } finally {
      setLoadingRestaurants(false);
    }
  }, [city, search, cuisine, openOnly]);

  useEffect(() => {
    if (!isLoading && !token) {
      router.replace("/login");
    }
  }, [isLoading, token, router]);

  useEffect(() => {
    if (!isLoading && token) {
      loadRestaurants();
    }
  }, [isLoading, token, loadRestaurants]);

  if (isLoading || !token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090b0f] text-gray-400">
        Loading Twiggy Genie...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090b0f] text-white">
      <div className="flex min-h-screen">
        <AppSidebar />

        {/* Main content */}
        <section className="min-w-0 flex-1 px-5 py-7 sm:px-8 lg:px-12">
          <header className="flex items-center justify-between gap-4">
            <div className="lg:hidden">
              <Link href="/restaurants" className="text-xl font-bold">
                Twiggy <span className="text-orange-400">Genie</span>
              </Link>
            </div>

            <div className="hidden sm:block">
              <p className="text-xs text-gray-500">
                YOUR PERSONAL FOOD DISCOVERY
              </p>
              <p className="mt-1 text-sm text-gray-300">
                Good food starts with good choices.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-sm text-gray-400 sm:inline">
                {user?.name}
              </span>

              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-orange-500/30 bg-orange-500/10 font-bold text-orange-400">
                {user?.name?.charAt(0).toUpperCase() ?? "U"}
              </div>
            </div>
          </header>

          {/* Hero */}
          <section className="relative mt-10 overflow-hidden rounded-[28px] border border-orange-500/15 bg-gradient-to-br from-[#24180f] via-[#17151a] to-[#11151c] p-7 sm:p-10 lg:p-12">
            <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-orange-500/15 blur-[100px]" />

            <div className="relative max-w-2xl">
              <span className="inline-flex rounded-full border border-orange-400/20 bg-orange-400/10 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-orange-300">
                AI-powered food discovery
              </span>

              <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                Find your next
                <br />
                <span className="glow-text">favourite meal.</span>
              </h1>

              <p className="mt-5 max-w-lg text-sm leading-7 text-gray-400 sm:text-base">
                Explore restaurants, discover new flavours and find food
                that matches your preferences.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <span className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-xs text-gray-300">
                  ✦ Personalized discovery
                </span>
                <span className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-xs text-gray-300">
                  ✦ Smart food choices
                </span>
              </div>
            </div>
          </section>

          {/* Search */}
          <section className="mt-10">
            <div className="flex flex-col gap-4 sm:flex-row">
              <div className="relative flex-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg text-gray-500">
                  ⌕
                </span>

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search restaurants, cuisines..."
                  className="w-full rounded-xl border border-white/10 bg-[#141820] py-4 pl-12 pr-4 text-sm text-white outline-none transition placeholder:text-gray-500 focus:border-orange-500/50"
                />
              </div>

              <select
                value={city}
                onChange={(event) => setCity(event.target.value)}
                className="rounded-xl border border-white/10 bg-[#141820] px-5 py-4 text-sm text-white outline-none focus:border-orange-500/50"
              >
                {CITIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* Filters */}
          <section className="mt-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold uppercase tracking-[0.15em] text-gray-400">
                Explore cuisines
              </h2>

              <button
                onClick={() => setOpenOnly((value) => !value)}
                className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                  openOnly
                    ? "border-orange-500/30 bg-orange-500/10 text-orange-400"
                    : "border-white/10 text-gray-400"
                }`}
              >
                {openOnly ? "● Open now" : "All restaurants"}
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-2">
              {CUISINES.map((item) => (
                <button
                  key={item}
                  onClick={() => setCuisine(item)}
                  className={`shrink-0 rounded-full border px-5 py-2.5 text-xs font-semibold transition ${
                    cuisine === item
                      ? "border-orange-500 bg-orange-500 text-black"
                      : "border-white/10 bg-[#141820] text-gray-400 hover:border-orange-500/40 hover:text-white"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          {/* Restaurants */}
          <section className="mt-10 pb-16">
            <div className="mb-6 flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">
                  CURATED FOR YOU
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Restaurants to explore
                </h2>
              </div>

              <button
                onClick={loadRestaurants}
                className="text-xs font-semibold text-orange-400 hover:text-orange-300"
              >
                Refresh ↻
              </button>
            </div>

            {loadingRestaurants ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((item) => (
                  <div
                    key={item}
                    className="h-52 animate-pulse rounded-2xl border border-white/5 bg-[#141820]"
                  />
                ))}
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-8 text-center">
                <p className="text-sm text-red-400">{error}</p>
                <button
                  onClick={loadRestaurants}
                  className="mt-4 text-sm font-semibold text-orange-400"
                >
                  Try again
                </button>
              </div>
            ) : restaurants.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#141820] p-12 text-center">
                <p className="text-lg font-semibold">No restaurants found</p>
                <p className="mt-2 text-sm text-gray-500">
                  Try changing your city or filters.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {restaurants.map((restaurant) => (
                  <Link
                    key={restaurant.id}
                    href={`/restaurants/${restaurant.id}`}
                    className="group premium-card overflow-hidden rounded-2xl transition duration-300 hover:-translate-y-1 hover:border-orange-500/30"
                  >
                    <div className="relative flex h-36 items-center justify-center overflow-hidden bg-gradient-to-br from-[#302015] via-[#211b1b] to-[#151923]">
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,138,50,0.15),transparent_70%)]" />

                      <span className="relative text-5xl opacity-80 transition duration-300 group-hover:scale-110">
                        🍽️
                      </span>

                      <span className="absolute left-4 top-4 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-[10px] font-semibold text-gray-200 backdrop-blur">
                        {restaurant.isOpen ? "● OPEN" : "CLOSED"}
                      </span>

                      <span className="absolute right-4 top-4 rounded-full bg-black/50 px-3 py-1.5 text-xs font-semibold text-orange-300 backdrop-blur">
                        ★ {Number(restaurant.rating).toFixed(1)}
                      </span>
                    </div>

                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-lg font-bold transition group-hover:text-orange-400">
                          {restaurant.name}
                        </h3>

                        <span className="shrink-0 text-xs text-gray-400">
                          {priceLabel(restaurant.priceBand)}
                        </span>
                      </div>

                      <p className="mt-2 text-sm text-gray-400">
                        {restaurant.cuisine}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {restaurant.city}
                      </p>

                      <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                        <span className="text-xs text-gray-500">
                          Explore menu
                        </span>
                        <span className="text-sm font-semibold text-orange-400 transition group-hover:translate-x-1">
                          →
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <footer className="border-t border-white/10 py-6 text-center text-xs text-gray-600">
            Twiggy Genie · Discover food differently.
          </footer>
        </section>
      </div>
    </main>
  );
}
