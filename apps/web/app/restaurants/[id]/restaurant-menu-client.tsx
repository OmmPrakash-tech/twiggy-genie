"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ApiError } from "../../../lib/api";
import {
  addDishToCart,
  getRestaurantMenu,
  type MenuDish,
  type MenuResponse,
} from "../../../lib/menu";
import { useAuth } from "../../../components/providers/auth-provider";

type VegFilter = "all" | MenuDish["vegType"];

function formatPrice(value: string | number) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `₹${amount.toFixed(2)}` : "Price unavailable";
}

function formatRating(value: string | number) {
  const rating = Number(value);
  return Number.isFinite(rating) ? rating.toFixed(1) : "N/A";
}

function dietLabel(vegType: MenuDish["vegType"]) {
  switch (vegType) {
    case "veg":
      return "Vegetarian";
    case "egg":
      return "Contains egg";
    case "nonveg":
      return "Non-vegetarian";
  }
}

export default function RestaurantMenuClient({
  restaurantId,
}: {
  restaurantId: string;
}) {
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();

  const [menu, setMenu] = useState<MenuResponse | null>(null);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");
  const [vegFilter, setVegFilter] = useState<VegFilter>("all");
  const [jainOnly, setJainOnly] = useState(false);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [addingDishId, setAddingDishId] = useState("");
  const [error, setError] = useState("");
  const [cartMessage, setCartMessage] = useState("");

  useEffect(() => {
    if (!authLoading && !token) {
      router.replace("/login");
    }
  }, [authLoading, token, router]);

  useEffect(() => {
    if (authLoading || !token) return;

    let cancelled = false;

    async function loadMenu() {
      setLoadingMenu(true);
      setError("");

      try {
        const result = await getRestaurantMenu(restaurantId, page);

        if (!cancelled) {
          setMenu(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Unable to load this restaurant's menu.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingMenu(false);
        }
      }
    }

    loadMenu();

    return () => {
      cancelled = true;
    };
  }, [authLoading, token, restaurantId, page, reloadKey]);

  const filteredDishes = useMemo(() => {
    const query = search.trim().toLowerCase();

    return (menu?.dishes ?? []).filter((dish) => {
      const matchesSearch =
        !query ||
        dish.name.toLowerCase().includes(query) ||
        (dish.description ?? "").toLowerCase().includes(query);
      const matchesDiet =
        vegFilter === "all" || dish.vegType === vegFilter;
      const matchesJain = !jainOnly || dish.jainFriendly;

      return matchesSearch && matchesDiet && matchesJain;
    });
  }, [menu, search, vegFilter, jainOnly]);

  async function handleAddToCart(dish: MenuDish) {
    if (!token) {
      router.replace("/login");
      return;
    }

    setAddingDishId(dish.id);
    setError("");
    setCartMessage("");

    try {
      const result = await addDishToCart(dish.id, 1, token);
      setCartMessage(result.message || `${dish.name} added to your cart.`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to add this dish to your cart.",
      );
    } finally {
      setAddingDishId("");
    }
  }

  if (authLoading || !token || loadingMenu) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090b0f] text-gray-400">
        Loading restaurant menu...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090b0f] text-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex items-center justify-between gap-4">
          <Link
            href="/customer"
            className="text-sm font-medium text-gray-400 transition hover:text-white"
          >
            ← Back to restaurants
          </Link>
          <Link
            href="/cart"
            className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-orange-300 transition hover:border-orange-400/40 hover:bg-orange-400/10"
          >
            View cart
          </Link>
        </header>

        {error && !menu ? (
          <section className="premium-card rounded-3xl p-8 text-center">
            <p role="alert" className="text-sm text-red-300">
              {error}
            </p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="premium-button mt-5 rounded-xl px-5 py-3 text-sm font-bold"
            >
              Try again
            </button>
          </section>
        ) : menu ? (
          <>
            <section className="premium-card mb-8 overflow-hidden rounded-3xl p-6 sm:p-9">
              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
                <div>
                  <p className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-orange-400">
                    {menu.restaurant.cuisine} · {menu.restaurant.city}
                  </p>
                  <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                    {menu.restaurant.name}
                  </h1>
                  <p className="mt-3 text-sm text-gray-400">
                    Browse the menu and choose something you’ll love.
                  </p>
                </div>
                <span
                  className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold ${
                    menu.restaurant.isOpen
                      ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                      : "border-red-500/20 bg-red-500/10 text-red-300"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      menu.restaurant.isOpen ? "bg-emerald-400" : "bg-red-400"
                    }`}
                  />
                  {menu.restaurant.isOpen ? "Open now" : "Currently closed"}
                </span>
              </div>
            </section>

            <section
              aria-label="Menu filters"
              className="premium-card mb-6 grid gap-4 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_220px_auto]"
            >
              <div>
                <label
                  htmlFor="dish-search"
                  className="mb-2 block text-xs font-semibold text-gray-400"
                >
                  Search dishes
                </label>
                <input
                  id="dish-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search the menu..."
                  className="w-full rounded-xl border border-white/10 bg-[#0d1016] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10"
                />
              </div>

              <div>
                <label
                  htmlFor="diet-filter"
                  className="mb-2 block text-xs font-semibold text-gray-400"
                >
                  Dietary preference
                </label>
                <select
                  id="diet-filter"
                  value={vegFilter}
                  onChange={(event) =>
                    setVegFilter(event.target.value as VegFilter)
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0d1016] px-4 py-3 text-sm text-white outline-none focus:border-orange-500"
                >
                  <option value="all">All dishes</option>
                  <option value="veg">Vegetarian</option>
                  <option value="egg">Contains egg</option>
                  <option value="nonveg">Non-vegetarian</option>
                </select>
              </div>

              <label className="flex cursor-pointer items-center gap-3 self-end rounded-xl border border-white/10 bg-[#0d1016] px-4 py-3 text-sm text-gray-300">
                <input
                  type="checkbox"
                  checked={jainOnly}
                  onChange={(event) => setJainOnly(event.target.checked)}
                  className="h-4 w-4 accent-orange-500"
                />
                Jain-friendly only
              </label>
            </section>

            {cartMessage && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                <p role="status">{cartMessage}</p>
                <Link
                  href="/cart"
                  className="font-semibold underline underline-offset-4"
                >
                  Go to cart
                </Link>
              </div>
            )}

            {error && menu && (
              <p
                role="alert"
                className="mb-5 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300"
              >
                {error}
              </p>
            )}

            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Menu</h2>
              <p className="text-sm text-gray-500">
                {filteredDishes.length} shown on page {menu.pagination.page}
              </p>
            </div>

            {filteredDishes.length === 0 ? (
              <div className="premium-card rounded-2xl px-6 py-12 text-center">
                <p className="text-gray-300">No dishes match these filters.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setVegFilter("all");
                    setJainOnly(false);
                  }}
                  className="mt-3 text-sm font-semibold text-orange-400 hover:text-orange-300"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredDishes.map((dish) => (
                  <article
                    key={dish.id}
                    className="premium-card flex flex-col rounded-2xl p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold">{dish.name}</h3>
                        <p className="mt-1 text-xs text-gray-500">
                          {dietLabel(dish.vegType)}
                          {dish.jainFriendly ? " · Jain-friendly" : ""}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-orange-500/10 px-3 py-1.5 text-sm font-bold text-orange-300">
                        {formatPrice(dish.price)}
                      </span>
                    </div>

                    {dish.description && (
                      <p className="mt-4 line-clamp-3 text-sm leading-6 text-gray-400">
                        {dish.description}
                      </p>
                    )}

                    <dl className="mt-5 grid grid-cols-3 gap-2 border-y border-white/10 py-4 text-center">
                      <div>
                        <dt className="text-[11px] uppercase tracking-wide text-gray-500">
                          Rating
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-amber-300">
                          ★ {formatRating(dish.rating)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] uppercase tracking-wide text-gray-500">
                          Spice
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-gray-200">
                          {dish.spiceLevel}/5
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] uppercase tracking-wide text-gray-500">
                          Prep time
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-gray-200">
                          {dish.prepMinutes} min
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-4 min-h-10">
                      <p className="text-xs font-semibold text-gray-400">
                        Allergens
                      </p>
                      <p className="mt-1 text-sm text-gray-500">
                        {dish.allergens.length
                          ? dish.allergens
                              .map((item) => item.allergen)
                              .join(", ")
                          : "No allergens listed"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddToCart(dish)}
                      disabled={
                        !menu.restaurant.isOpen ||
                        !dish.isAvailable ||
                        addingDishId === dish.id
                      }
                      className="premium-button mt-5 w-full rounded-xl px-4 py-3 text-sm font-bold"
                    >
                      {addingDishId === dish.id
                        ? "Adding..."
                        : !menu.restaurant.isOpen
                          ? "Restaurant closed"
                          : "Add to cart"}
                    </button>
                  </article>
                ))}
              </div>
            )}

            <nav
              aria-label="Menu pagination"
              className="mt-8 flex items-center justify-center gap-4"
            >
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={!menu.pagination.hasPreviousPage || loadingMenu}
                className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-gray-300 transition hover:border-orange-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-gray-400">
                Page {menu.pagination.page} of{" "}
                {Math.max(menu.pagination.totalPages, 1)}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={!menu.pagination.hasNextPage || loadingMenu}
                className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-gray-300 transition hover:border-orange-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          </>
        ) : (
          <section className="premium-card rounded-3xl p-8 text-center">
            <p className="text-gray-300">Restaurant menu is unavailable.</p>
          </section>
        )}
      </div>
    </main>
  );
}
