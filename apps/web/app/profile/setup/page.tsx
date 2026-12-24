
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ApiError } from "../../../lib/api";
import {
  getProfile,
  updateProfile,
  type Diet,
} from "../../../lib/profile";
import { useAuth } from "../../../components/providers/auth-provider";

const ALLERGEN_OPTIONS = [
  "peanuts",
  "tree nuts",
  "milk",
  "dairy",
  "soy",
  "wheat",
  "gluten",
  "eggs",
  "shellfish",
  "fish",
  "sesame",
];

const DIET_OPTIONS: { value: Diet; label: string; description: string }[] = [
  {
    value: "veg",
    label: "Vegetarian",
    description: "Plant-based food",
  },
  {
    value: "jain",
    label: "Jain",
    description: "Jain-friendly dishes",
  },
  {
    value: "eggetarian",
    label: "Eggetarian",
    description: "Vegetarian food with eggs",
  },
  {
    value: "nonveg",
    label: "Non-vegetarian",
    description: "All food categories",
  },
];

export default function ProfileSetupPage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [city, setCity] = useState("");
  const [diet, setDiet] = useState<Diet>("veg");
  const [budget, setBudget] = useState("500");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (isLoading) return;

    if (!token) {
      router.replace("/login");
      return;
    }

    let cancelled = false;

    async function loadProfile() {
      try {
        const result = await getProfile(token!);

        if (cancelled) return;

        if (result.user.profile) {
          setCity(result.user.profile.city);
          setDiet(result.user.profile.diet);
          setBudget(String(result.user.profile.defaultBudget));
        }

        setAllergens(result.allergens);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Unable to load your profile.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingProfile(false);
        }
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [isLoading, token, router]);

  function toggleAllergen(value: string) {
    setAllergens((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const numericBudget = Number(budget);

    if (!city.trim() || city.trim().length < 2) {
      setError("Enter a valid delivery city.");
      return;
    }

    if (
      !Number.isFinite(numericBudget) ||
      numericBudget < 0 ||
      numericBudget > 1000000
    ) {
      setError("Enter a valid budget between ₹0 and ₹10,00,000.");
      return;
    }

    if (!token) {
      router.replace("/login");
      return;
    }

    setSubmitting(true);

    try {
      await updateProfile(
        {
          city: city.trim(),
          diet,
          defaultBudget: numericBudget,
          allergens,
        },
        token,
      );

      setSuccess("Your preferences have been saved.");

      router.replace("/customer");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to save your profile.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoading || loadingProfile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090b0f] text-gray-400">
        Loading your preferences...
      </main>
    );
  }

  if (!user || !token) return null;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#090b0f] px-5 py-10 text-white sm:px-8">
      <div className="pointer-events-none absolute -left-40 top-0 h-[450px] w-[450px] rounded-full bg-orange-500/10 blur-[150px]" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[450px] w-[450px] rounded-full bg-orange-600/10 blur-[150px]" />

      <div className="relative mx-auto max-w-5xl">

        {/* Header */}
        <header className="flex items-center justify-between gap-4">
          <Link href="/customer" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 font-black text-black">
              T
            </div>

            <span className="text-xl font-bold">
              Twiggy <span className="text-orange-400">Genie</span>
            </span>
          </Link>

          <Link
            href="/customer"
            className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-gray-400 transition hover:border-orange-500/40 hover:text-orange-400"
          >
            ← Back to home
          </Link>
        </header>

        {/* Page heading */}
        <section className="mb-9 mt-14 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-400">
            YOUR PERSONAL FOOD PROFILE
          </p>

          <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">
            Food that fits
            <br />
            <span className="glow-text">your lifestyle.</span>
          </h1>

          <p className="mt-5 text-sm leading-7 text-gray-400 sm:text-base">
            Set your food preferences, budget and allergens.
            Twiggy Genie uses these details to help personalize
            your restaurant and dish discovery.
          </p>
        </section>

        <form onSubmit={handleSubmit}>
          <div className="grid gap-6 lg:grid-cols-[1fr_300px]">

            {/* Main form */}
            <div className="space-y-6">

              {/* Delivery city */}
              <section className="premium-card rounded-2xl p-6 sm:p-8">
                <div className="mb-6">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
                    01 · LOCATION
                  </p>

                  <h2 className="mt-2 text-xl font-bold">
                    Where should we deliver?
                  </h2>

                  <p className="mt-2 text-sm text-gray-500">
                    Choose your preferred delivery city.
                  </p>
                </div>

                <label
                  htmlFor="city"
                  className="mb-2 block text-sm font-medium text-gray-300"
                >
                  Delivery city
                </label>

                <input
                  id="city"
                  value={city}
                  onChange={(event) => setCity(event.target.value)}
                  placeholder="e.g. Bengaluru"
                  minLength={2}
                  maxLength={100}
                  required
                  className="w-full rounded-xl border border-white/10 bg-[#0d1016] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10"
                />
              </section>

              {/* Dietary preference */}
              <section className="premium-card rounded-2xl p-6 sm:p-8">
                <div className="mb-6">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
                    02 · FOOD PREFERENCE
                  </p>

                  <h2 className="mt-2 text-xl font-bold">
                    What do you prefer?
                  </h2>

                  <p className="mt-2 text-sm text-gray-500">
                    Select your dietary preference.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {DIET_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setDiet(option.value)}
                      aria-pressed={diet === option.value}
                      className={`rounded-xl border p-4 text-left transition ${
                        diet === option.value
                          ? "border-orange-500/60 bg-orange-500/10"
                          : "border-white/10 bg-[#0d1016] hover:border-white/20"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-white">
                          {option.label}
                        </span>

                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            diet === option.value
                              ? "border-orange-500 bg-orange-500 text-black"
                              : "border-gray-600"
                          }`}
                        >
                          {diet === option.value && (
                            <span className="text-xs font-bold">✓</span>
                          )}
                        </span>
                      </div>

                      <p className="mt-2 text-xs text-gray-500">
                        {option.description}
                      </p>
                    </button>
                  ))}
                </div>
              </section>

              {/* Budget */}
              <section className="premium-card rounded-2xl p-6 sm:p-8">
                <div className="mb-6">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
                    03 · SPENDING PREFERENCE
                  </p>

                  <h2 className="mt-2 text-xl font-bold">
                    What's your food budget?
                  </h2>

                  <p className="mt-2 text-sm text-gray-500">
                    Set your default budget in Indian rupees.
                  </p>
                </div>

                <label
                  htmlFor="budget"
                  className="mb-2 block text-sm font-medium text-gray-300"
                >
                  Default food budget
                </label>

                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-orange-400">
                    ₹
                  </span>

                  <input
                    id="budget"
                    type="number"
                    min="0"
                    max="1000000"
                    step="1"
                    required
                    value={budget}
                    onChange={(event) => setBudget(event.target.value)}
                    placeholder="500"
                    className="w-full rounded-xl border border-white/10 bg-[#0d1016] py-3.5 pl-10 pr-4 text-sm text-white outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10"
                  />
                </div>
              </section>

              {/* Allergens */}
              <section className="premium-card rounded-2xl p-6 sm:p-8">
                <div className="mb-6">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
                    04 · FOOD SAFETY
                  </p>

                  <h2 className="mt-2 text-xl font-bold">
                    Ingredients to avoid
                  </h2>

                  <p className="mt-2 text-sm text-gray-500">
                    Select allergens you want to exclude from food discovery.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {ALLERGEN_OPTIONS.map((allergen) => {
                    const selected = allergens.includes(allergen);

                    return (
                      <label
                        key={allergen}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
                          selected
                            ? "border-orange-500/50 bg-orange-500/10"
                            : "border-white/10 bg-[#0d1016] hover:border-white/20"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleAllergen(allergen)}
                          className="h-4 w-4 accent-orange-500"
                        />

                        <span className="text-xs capitalize text-gray-300">
                          {allergen}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <p className="mt-5 text-xs leading-5 text-gray-500">
                  Allergen filters help exclude dishes with matching
                  recorded allergen data. Always verify ingredients
                  and cross-contact risks directly with the restaurant.
                </p>
              </section>

              {/* Errors */}
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-500/20 bg-red-500/10 px-5 py-4 text-sm text-red-400"
                >
                  {error}
                </div>
              )}

              {success && (
                <div
                  role="status"
                  className="rounded-xl border border-green-500/20 bg-green-500/10 px-5 py-4 text-sm text-green-400"
                >
                  {success}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="premium-button w-full rounded-xl px-5 py-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting
                  ? "Saving your preferences..."
                  : "Save preferences and continue →"}
              </button>
            </div>

            {/* Profile summary */}
            <aside className="space-y-5">
              <div className="premium-card rounded-2xl p-6 lg:sticky lg:top-8">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
                  YOUR PROFILE
                </p>

                <div className="mt-6 flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-500/10 text-lg font-bold text-orange-400">
                    {user.name.charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {user.name}
                    </p>

                    <p className="truncate text-xs text-gray-500">
                      {user.email}
                    </p>
                  </div>
                </div>

                <div className="my-6 border-t border-white/10" />

                <div className="space-y-5">
                  <div>
                    <p className="text-xs text-gray-500">
                      Delivery city
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      {city.trim() || "Not selected"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">
                      Dietary preference
                    </p>
                    <p className="mt-1 text-sm font-semibold capitalize">
                      {DIET_OPTIONS.find((item) => item.value === diet)?.label}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">
                      Default budget
                    </p>
                    <p className="mt-1 text-sm font-semibold text-orange-400">
                      ₹{Number(budget || 0).toLocaleString("en-IN")}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">
                      Selected allergens
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      {allergens.length} selected
                    </p>
                  </div>
                </div>

                <div className="mt-7 rounded-xl border border-orange-500/15 bg-orange-500/5 p-4">
                  <p className="text-xs font-semibold text-orange-300">
                    Personalized discovery
                  </p>

                  <p className="mt-2 text-xs leading-5 text-gray-400">
                    Your saved preferences will be available to Twiggy
                    Genie when searching for suitable food.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </form>

        <footer className="mt-10 border-t border-white/10 py-6 text-center text-xs text-gray-600">
          Twiggy Genie · Your preferences, your food experience.
        </footer>
      </div>
    </main>
  );
}
