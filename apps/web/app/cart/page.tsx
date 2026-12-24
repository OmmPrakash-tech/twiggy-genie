
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  getCart,
  updateCartItem,
  removeCartItem,
  clearCart,
  type CartResponse,
} from "../../lib/cart";

import { ApiError } from "../../lib/api";
import { useAuth } from "../../components/providers/auth-provider";

export default function CartPage() {
  const router = useRouter();
  const { user, token, isLoading, signOut } = useAuth();

  const [cart, setCart] = useState<CartResponse | null>(null);
  const [loadingCart, setLoadingCart] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [error, setError] = useState("");

  const loadCart = useCallback(async () => {
    if (!token) return;

    setLoadingCart(true);
    setError("");

    try {
      const result = await getCart(token);
      setCart(result);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load your cart.",
      );
    } finally {
      setLoadingCart(false);
    }
  }, [token]);

  useEffect(() => {
    if (!isLoading && !token) {
      router.replace("/login");
    }
  }, [isLoading, token, router]);

  useEffect(() => {
    if (!isLoading && token) {
      loadCart();
    }
  }, [isLoading, token, loadCart]);

  async function changeQuantity(itemId: string, quantity: number) {
    if (!token || quantity < 1 || quantity > 99) return;

    setUpdatingId(itemId);
    setError("");

    try {
      await updateCartItem(itemId, quantity, token);
      await loadCart();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to update quantity.",
      );
    } finally {
      setUpdatingId("");
    }
  }

  async function deleteItem(itemId: string) {
    if (!token) return;

    setUpdatingId(itemId);
    setError("");

    try {
      await removeCartItem(itemId, token);
      await loadCart();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to remove this item.",
      );
    } finally {
      setUpdatingId("");
    }
  }

  async function handleClearCart() {
    if (!token) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove every item from your cart?",
    );

    if (!confirmed) return;

    setUpdatingId("all");
    setError("");

    try {
      await clearCart(token);
      await loadCart();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to clear your cart.",
      );
    } finally {
      setUpdatingId("");
    }
  }

  function handleLogout() {
    signOut();
    router.replace("/login");
  }

  if (isLoading || !token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090b0f] text-gray-400">
        Loading cart...
      </main>
    );
  }

  const items = cart?.cart?.items ?? [];

  const subtotal = Number(cart?.subtotal ?? 0);

  return (
    <main className="min-h-screen bg-[#090b0f] text-white">
      <div className="flex min-h-screen">

        {/* Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#0d1016] p-6 lg:flex">
          <Link href="/customer" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 font-black text-black">
              T
            </div>
            <span className="text-xl font-bold">
              Twiggy <span className="text-orange-400">Genie</span>
            </span>
          </Link>

          <nav className="mt-14 space-y-2">
            <Link
              href="/customer"
              className="block rounded-xl px-4 py-3 text-sm text-gray-400 transition hover:bg-white/5 hover:text-white"
            >
              Discover
            </Link>

            <Link
              href="/cart"
              className="block rounded-xl border border-orange-500/20 bg-orange-500/10 px-4 py-3 text-sm font-semibold text-orange-400"
            >
              My Cart
            </Link>

            <Link
              href="/orders"
              className="block rounded-xl px-4 py-3 text-sm text-gray-400 transition hover:bg-white/5 hover:text-white"
            >
              My Orders
            </Link>

            <Link
              href="/profile/setup"
              className="block rounded-xl px-4 py-3 text-sm text-gray-400 transition hover:bg-white/5 hover:text-white"
            >
              Preferences
            </Link>
          </nav>

          <div className="mt-auto">
            <p className="truncate text-sm font-semibold">
              {user?.name}
            </p>
            <p className="mt-1 truncate text-xs text-gray-500">
              {user?.email}
            </p>
            <button
              onClick={handleLogout}
              className="mt-4 w-full rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-400 hover:text-red-400"
            >
              Sign out
            </button>
          </div>
        </aside>

        {/* Main content */}
        <section className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-12">
          <header className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">
                YOUR SELECTION
              </p>
              <h1 className="mt-2 text-3xl font-bold">
                My Cart
              </h1>
            </div>

            <Link
              href="/customer"
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-gray-300 transition hover:border-orange-500/40 hover:text-orange-400"
            >
              ← Continue exploring
            </Link>
          </header>

          <div className="mt-10">
            {error && (
              <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
                {error}
              </div>
            )}

            {loadingCart ? (
              <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
                <div className="h-72 animate-pulse rounded-2xl bg-[#141820]" />
                <div className="h-52 animate-pulse rounded-2xl bg-[#141820]" />
              </div>
            ) : items.length === 0 ? (
              <div className="premium-card rounded-3xl px-6 py-20 text-center">
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-orange-500/10 text-4xl">
                  🛒
                </div>

                <h2 className="mt-7 text-2xl font-bold">
                  Your cart is empty
                </h2>

                <p className="mx-auto mt-3 max-w-sm text-sm leading-7 text-gray-400">
                  Discover restaurants and add your favourite dishes
                  to get started.
                </p>

                <Link
                  href="/customer"
                  className="premium-button mt-8 inline-flex rounded-xl px-7 py-3.5 text-sm font-bold"
                >
                  Explore restaurants →
                </Link>
              </div>
            ) : (
              <div className="grid items-start gap-7 lg:grid-cols-[1fr_340px]">

                {/* Cart items */}
                <section className="space-y-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-400">
                      {cart?.itemCount} items in your cart
                    </p>

                    <button
                      onClick={handleClearCart}
                      disabled={updatingId !== ""}
                      className="text-xs text-red-400 transition hover:text-red-300 disabled:opacity-50"
                    >
                      Clear cart
                    </button>
                  </div>

                  {items.map((item) => {
                    const price = Number(item.unitPrice);
                    const lineTotal = price * item.quantity;

                    return (
                      <article
                        key={item.id}
                        className="premium-card rounded-2xl p-5 sm:p-6"
                      >
                        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                          <div className="flex items-start gap-4">
                            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#352217] to-[#171a21] text-3xl">
                              🍽️
                            </div>

                            <div className="min-w-0">
                              <h3 className="font-bold">
                                {item.dish.name}
                              </h3>

                              <p className="mt-1 text-xs text-gray-400">
                                {item.dish.restaurant.name}
                              </p>

                              <p className="mt-2 text-sm font-semibold text-orange-400">
                                ₹{price.toFixed(2)}
                              </p>

                              <div className="mt-2 flex flex-wrap gap-2">
                                <span className="rounded-full bg-white/5 px-2.5 py-1 text-[10px] capitalize text-gray-400">
                                  {item.dish.vegType}
                                </span>

                                <span className="rounded-full bg-white/5 px-2.5 py-1 text-[10px] text-gray-400">
                                  Spice {item.dish.spiceLevel}/5
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-5 sm:flex-col sm:items-end">
                            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0d1016] p-1">
                              <button
                                disabled={updatingId !== "" || item.quantity <= 1}
                                onClick={() =>
                                  changeQuantity(item.id, item.quantity - 1)
                                }
                                className="h-8 w-8 rounded-lg text-gray-300 hover:bg-white/10 disabled:opacity-30"
                              >
                                −
                              </button>

                              <span className="min-w-5 text-center text-sm font-bold">
                                {updatingId === item.id ? "..." : item.quantity}
                              </span>

                              <button
                                disabled={updatingId !== "" || item.quantity >= 99}
                                onClick={() =>
                                  changeQuantity(item.id, item.quantity + 1)
                                }
                                className="h-8 w-8 rounded-lg text-orange-400 hover:bg-orange-500/10 disabled:opacity-30"
                              >
                                +
                              </button>
                            </div>

                            <div className="text-right">
                              <p className="font-bold">
                                ₹{lineTotal.toFixed(2)}
                              </p>

                              <button
                                disabled={updatingId !== ""}
                                onClick={() => deleteItem(item.id)}
                                className="mt-2 text-xs text-red-400 hover:text-red-300 disabled:opacity-50"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>

                        {item.dish.allergens.length > 0 && (
                          <p className="mt-4 border-t border-white/5 pt-3 text-xs text-gray-500">
                            Contains:{" "}
                            {item.dish.allergens
                              .map((allergen) => allergen.allergen)
                              .join(", ")}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </section>

                {/* Summary */}
                <aside className="premium-card rounded-2xl p-6 lg:sticky lg:top-8">
                  <h2 className="text-lg font-bold">
                    Order summary
                  </h2>

                  <div className="mt-7 space-y-4">
                    <div className="flex justify-between text-sm text-gray-400">
                      <span>Items</span>
                      <span>{cart?.itemCount}</span>
                    </div>

                    <div className="flex justify-between text-sm text-gray-400">
                      <span>Subtotal</span>
                      <span>₹{subtotal.toFixed(2)}</span>
                    </div>

                    <div className="flex justify-between text-sm text-gray-400">
                      <span>Delivery fee</span>
                      <span className="text-gray-500">Calculated at preview</span>
                    </div>

                    <div className="border-t border-white/10 pt-5">
                      <div className="flex justify-between">
                        <span className="font-semibold">Subtotal</span>
                        <span className="text-xl font-bold text-orange-400">
                          ₹{subtotal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => router.push("/checkout")}
                    className="premium-button mt-7 w-full rounded-xl px-4 py-4 text-sm font-bold"
                  >
                    Proceed to checkout →
                  </button>

                  <p className="mt-4 text-center text-xs leading-5 text-gray-500">
                    Your order will not be placed until you review
                    and explicitly confirm it.
                  </p>
                </aside>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

