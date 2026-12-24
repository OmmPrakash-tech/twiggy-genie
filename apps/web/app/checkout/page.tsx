
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAuth } from "../../components/providers/auth-provider";
import { getProfile, type UserAddress } from "../../lib/profile";
import {
  createCheckoutPreview,
  confirmCheckout,
  type CheckoutPreviewResponse,
  type Order,
} from "../../lib/orders";
import { ApiError } from "../../lib/api";

export default function CheckoutPage() {
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();

  const [address, setAddress] = useState<UserAddress | null>(null);
  const [preview, setPreview] =
    useState<CheckoutPreviewResponse | null>(null);
  const [order, setOrder] = useState<Order | null>(null);

  const [loading, setLoading] = useState(true);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return;

    if (!token) {
      router.replace("/login");
      return;
    }

    let active = true;

    async function loadCheckout() {
      try {
        setLoading(true);
        setError("");

        const profile = await getProfile(token!);

        if (!active) return;

        setAddress(profile.default_address);

        if (!profile.default_address) {
          setError(
            "No default delivery address found. Add an address before checkout.",
          );
          return;
        }

        const result = await createCheckoutPreview(token!);

        if (!active) return;

        setPreview(result);
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof ApiError
            ? err.message
            : "Unable to load checkout details.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadCheckout();

    return () => {
      active = false;
    };
  }, [authLoading, token, router]);

  async function handleConfirmOrder() {
    if (!token || !preview || confirmLoading || order) return;

    try {
      setConfirmLoading(true);
      setError("");

      const result = await confirmCheckout(
        token,
        preview.preview.confirmationId,
        preview.confirmationToken,
      );

      setOrder(result.order);
      setPreview(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to place your order. Please try again.",
      );
    } finally {
      setConfirmLoading(false);
    }
  }

  async function regeneratePreview() {
    if (!token || previewLoading) return;

    try {
      setPreviewLoading(true);
      setError("");

      const result = await createCheckoutPreview(token);
      setPreview(result);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to refresh your order preview.",
      );
    } finally {
      setPreviewLoading(false);
    }
  }

  if (authLoading || loading) {
    return (
      <main className="min-h-screen bg-[#090a0d] text-white grid place-items-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
          <p className="text-sm text-zinc-400">Preparing your checkout...</p>
        </div>
      </main>
    );
  }

  if (order) {
    return (
      <main className="min-h-screen bg-[#090a0d] text-white grid place-items-center px-5">
        <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#13151b] p-8 text-center">
          <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-emerald-500/15 text-3xl text-emerald-400">
            ✓
          </div>

          <p className="text-xs font-bold tracking-[0.25em] text-orange-400">
            ORDER CONFIRMED
          </p>

          <h1 className="mt-3 text-3xl font-bold">
            Order placed successfully.
          </h1>

          <p className="mt-3 text-sm text-zinc-400">
            Your order at {order.restaurant.name} has been placed.
          </p>

          <p className="mt-5 break-all rounded-xl bg-black/30 p-3 text-xs text-zinc-400">
            Order ID: {order.id}
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/orders"
              className="flex-1 rounded-xl bg-orange-500 px-5 py-3 font-bold text-black hover:bg-orange-400"
            >
              View orders
            </Link>

            <Link
              href="/customer"
              className="flex-1 rounded-xl border border-white/10 px-5 py-3 font-semibold hover:bg-white/5"
            >
              Continue browsing
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090a0d] px-5 py-12 text-white">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/cart"
          className="text-sm text-zinc-400 hover:text-orange-400"
        >
          ← Back to cart
        </Link>

        <header className="mb-10 mt-6">
          <p className="text-xs font-bold tracking-[0.25em] text-orange-400">
            FINAL STEP
          </p>
          <h1 className="mt-3 text-4xl font-bold">
            Checkout<span className="text-orange-500">.</span>
          </h1>
          <p className="mt-2 text-zinc-400">
            Review your delivery details and order before confirming.
          </p>
        </header>

        {error && (
          <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
            <button
              onClick={regeneratePreview}
              disabled={previewLoading}
              className="ml-3 font-semibold underline disabled:opacity-50"
            >
              {previewLoading ? "Refreshing..." : "Refresh preview"}
            </button>
          </div>
        )}

        {!preview ? (
          <section className="rounded-2xl border border-white/10 bg-[#13151b] p-8 text-center">
            <h2 className="text-xl font-semibold">
              Checkout preview unavailable
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Check your delivery address and cart, then try again.
            </p>

            <Link
              href="/cart"
              className="mt-5 inline-block rounded-xl bg-orange-500 px-5 py-3 font-bold text-black"
            >
              Return to cart
            </Link>
          </section>
        ) : (
          <div className="grid gap-7 lg:grid-cols-[1fr_380px]">
            <div className="space-y-6">
              <section className="rounded-2xl border border-white/10 bg-[#13151b] p-6">
                <h2 className="text-lg font-semibold">
                  Delivery address
                </h2>

                <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-4">
                  <p className="font-semibold">
                    {address?.label || "Default address"}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-zinc-400">
                    {preview.preview.deliveryAddress.addressLine}
                  </p>
                  <p className="text-sm text-zinc-400">
                    {preview.preview.deliveryAddress.city}
                  </p>
                </div>
              </section>

              <section className="rounded-2xl border border-white/10 bg-[#13151b] p-6">
                <p className="text-xs font-bold tracking-widest text-orange-400">
                  RESTAURANT
                </p>
                <h2 className="mt-2 text-xl font-bold">
                  {preview.preview.restaurant.name}
                </h2>

                <div className="mt-5 divide-y divide-white/10">
                  {preview.preview.items.map((item) => (
                    <div
                      key={item.dishId}
                      className="flex justify-between gap-4 py-4"
                    >
                      <div>
                        <p className="font-medium">{item.name}</p>
                        <p className="mt-1 text-sm text-zinc-500">
                          ₹{item.unitPrice} × {item.quantity}
                        </p>
                      </div>

                      <p className="font-semibold">
                        ₹{item.lineTotal}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <aside className="h-fit rounded-2xl border border-white/10 bg-[#13151b] p-6">
              <h2 className="text-xl font-bold">Order summary</h2>

              <div className="mt-6 space-y-4 text-sm">
                <div className="flex justify-between text-zinc-400">
                  <span>Subtotal</span>
                  <span>
                    ₹{preview.preview.subtotal}
                  </span>
                </div>

                <div className="flex justify-between text-zinc-400">
                  <span>Delivery and other charges</span>
                  <span>Included</span>
                </div>

                <div className="border-t border-white/10 pt-4">
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total</span>
                    <span className="text-orange-400">
                      ₹{preview.preview.total}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 rounded-xl bg-orange-500/10 p-3 text-xs leading-5 text-orange-300">
                Review the items, quantities, address and total carefully.
                Your order will only be placed after you confirm below.
              </div>

              <button
                onClick={handleConfirmOrder}
                disabled={confirmLoading}
                className="mt-6 w-full rounded-xl bg-orange-500 px-5 py-4 font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {confirmLoading
                  ? "Placing order..."
                  : `Confirm and place order · ₹${preview.preview.total}`}
              </button>

              <p className="mt-3 text-center text-xs text-zinc-500">
                Preview expires at{" "}
                {new Date(preview.preview.expiresAt).toLocaleTimeString()}
              </p>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
