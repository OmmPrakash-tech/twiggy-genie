
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ApiError } from "../../lib/api";
import {
  cancelOrder,
  getOrders,
  getOrder,
  type Order,
  type OrderStatus,
  type Pagination,
} from "../../lib/orders";
import { useAuth } from "../../components/providers/auth-provider";

function formatCurrency(value: string, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getStatusStyle(status: OrderStatus) {
  switch (status) {
    case "DELIVERED":
      return "border-green-500/20 bg-green-500/10 text-green-400";
    case "CANCELLED":
      return "border-red-500/20 bg-red-500/10 text-red-400";
    case "PREPARING":
    case "READY":
    case "OUT_FOR_DELIVERY":
      return "border-orange-500/20 bg-orange-500/10 text-orange-400";
    default:
      return "border-blue-500/20 bg-blue-500/10 text-blue-400";
  }
}

function formatStatus(status: OrderStatus) {
  return status.replaceAll("_", " ");
}

function getDeliveryAddress(snapshot: string) {
  try {
    const parsed = JSON.parse(snapshot);
    return [
      parsed.label,
      parsed.addressLine,
      parsed.city,
    ].filter(Boolean).join(", ");
  } catch {
    return snapshot || "Address unavailable";
  }
}

export default function OrdersPage() {
  const router = useRouter();
  const { user, token, isLoading } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    setError("");

    try {
      const result = await getOrders(token, page, 10);
      setOrders(result.orders);
      setPagination(result.pagination);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load your orders.",
      );
    } finally {
      setLoading(false);
    }
  }, [token, page]);

  useEffect(() => {
    if (isLoading) return;

    if (!token) {
      router.replace("/login");
      return;
    }

    loadOrders();
  }, [isLoading, token, router, loadOrders]);

  async function openDetails(orderId: string) {
    if (!token) return;

    setDetailsLoading(true);
    setError("");

    try {
      const result = await getOrder(orderId, token);
      setSelectedOrder(result.order);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load order details.",
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  async function handleCancel(order: Order) {
    if (!token || order.status !== "PLACED") return;

    const confirmed = window.confirm(
      `Cancel your order from ${order.restaurant.name}? This action cannot be undone.`,
    );

    if (!confirmed) return;

    setCancellingId(order.id);
    setError("");

    try {
      await cancelOrder(
        order.id,
        token,
        "Cancelled by customer",
      );

      if (selectedOrder?.id === order.id) {
        setSelectedOrder(null);
      }

      await loadOrders();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to cancel this order.",
      );
    } finally {
      setCancellingId(null);
    }
  }

  if (isLoading || (loading && orders.length === 0 && !error)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090b0f] text-gray-400">
        Loading your orders...
      </main>
    );
  }

  if (!user || !token) return null;

  return (
    <main className="min-h-screen bg-[#090b0f] px-5 py-10 text-white sm:px-8">
      <div className="pointer-events-none fixed -left-40 top-0 h-96 w-96 rounded-full bg-orange-500/10 blur-[150px]" />

      <div className="relative mx-auto max-w-6xl">

        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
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
            ← Discover food
          </Link>
        </header>

        {/* Heading */}
        <section className="mb-10 mt-14">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-orange-400">
            YOUR ORDER HISTORY
          </p>

          <h1 className="mt-4 text-4xl font-bold sm:text-5xl">
            My <span className="text-orange-400">orders.</span>
          </h1>

          <p className="mt-4 text-sm text-gray-400">
            View your purchases, order details and delivery information.
          </p>
        </section>

        {/* Summary */}
        <section className="mb-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#12151b] p-5">
            <p className="text-xs text-gray-500">Total orders</p>
            <p className="mt-2 text-3xl font-bold">
              {pagination?.total ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#12151b] p-5">
            <p className="text-xs text-gray-500">Current page</p>
            <p className="mt-2 text-3xl font-bold">
              {pagination?.page ?? 1}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#12151b] p-5">
            <p className="text-xs text-gray-500">Orders per page</p>
            <p className="mt-2 text-3xl font-bold">10</p>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
          >
            {error}
            <button
              onClick={loadOrders}
              className="ml-3 underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Orders */}
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Recent orders</h2>

            <button
              onClick={loadOrders}
              disabled={loading}
              className="text-sm text-orange-400 hover:text-orange-300 disabled:opacity-50"
            >
              {loading ? "Refreshing..." : "↻ Refresh"}
            </button>
          </div>

          {!loading && orders.length === 0 && !error && (
            <div className="rounded-2xl border border-white/10 bg-[#12151b] px-6 py-16 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-orange-500/10 text-2xl">
                ◇
              </div>

              <h3 className="mt-5 text-xl font-bold">
                No orders yet
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                Your completed purchases will appear here.
              </p>

              <Link
                href="/customer"
                className="mt-7 inline-flex rounded-xl bg-orange-500 px-6 py-3 text-sm font-bold text-black transition hover:bg-orange-400"
              >
                Explore restaurants →
              </Link>
            </div>
          )}

          {orders.map((order) => (
            <article
              key={order.id}
              className="rounded-2xl border border-white/10 bg-[#12151b] p-5 transition hover:border-orange-500/20 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-gray-500">
                    ORDER PLACED
                  </p>

                  <p className="mt-1 text-sm font-medium">
                    {formatDate(order.createdAt)}
                  </p>

                  <h3 className="mt-4 text-lg font-bold">
                    {order.restaurant.name}
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    {order.restaurant.city ?? "Restaurant"}
                  </p>
                </div>

                <div className="text-right">
                  <span
                    className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-bold ${getStatusStyle(order.status)}`}
                  >
                    {formatStatus(order.status)}
                  </span>

                  <p className="mt-4 text-lg font-bold text-orange-400">
                    {formatCurrency(order.total, order.currency)}
                  </p>
                </div>
              </div>

              <div className="my-5 border-t border-white/10" />

              <div className="space-y-2">
                {order.items.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between gap-4 text-sm"
                  >
                    <span className="text-gray-400">
                      {item.quantity} × {item.dishNameSnapshot}
                    </span>

                    <span className="text-gray-300">
                      {formatCurrency(item.lineTotal, order.currency)}
                    </span>
                  </div>
                ))}

                {order.items.length > 3 && (
                  <p className="text-xs text-gray-500">
                    +{order.items.length - 3} more items
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  onClick={() => openDetails(order.id)}
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-gray-300 transition hover:border-orange-500/40 hover:text-orange-400"
                >
                  View details
                </button>

                {order.status === "PLACED" && (
                  <button
                    onClick={() => handleCancel(order)}
                    disabled={cancellingId === order.id}
                    className="rounded-xl border border-red-500/20 px-4 py-2.5 text-sm font-semibold text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                  >
                    {cancellingId === order.id
                      ? "Cancelling..."
                      : "Cancel order"}
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="mt-8 flex items-center justify-between gap-4">
            <button
              disabled={!pagination.hasPreviousPage || loading}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-gray-300 hover:border-orange-500/40 disabled:opacity-30"
            >
              ← Previous
            </button>

            <span className="text-sm text-gray-500">
              Page {pagination.page} of {pagination.totalPages}
            </span>

            <button
              disabled={!pagination.hasNextPage || loading}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-gray-300 hover:border-orange-500/40 disabled:opacity-30"
            >
              Next →
            </button>
          </div>
        )}

        <footer className="mt-14 border-t border-white/10 py-6 text-center text-xs text-gray-600">
          Twiggy Genie · Your food journey, in one place.
        </footer>
      </div>

      {/* Order details modal */}
      {(detailsLoading || selectedOrder) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!detailsLoading) setSelectedOrder(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-details-title"
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-[#12151b] p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {detailsLoading ? (
              <p className="py-12 text-center text-sm text-gray-400">
                Loading order details...
              </p>
            ) : selectedOrder ? (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold tracking-widest text-orange-400">
                      ORDER DETAILS
                    </p>

                    <h2
                      id="order-details-title"
                      className="mt-2 text-xl font-bold"
                    >
                      {selectedOrder.restaurant.name}
                    </h2>
                  </div>

                  <button
                    onClick={() => setSelectedOrder(null)}
                    aria-label="Close order details"
                    className="text-xl text-gray-400 hover:text-white"
                  >
                    ×
                  </button>
                </div>

                <div className="mt-5">
                  <span
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold ${getStatusStyle(selectedOrder.status)}`}
                  >
                    {formatStatus(selectedOrder.status)}
                  </span>
                </div>

                <p className="mt-5 text-xs text-gray-500">
                  Placed {formatDate(selectedOrder.createdAt)}
                </p>

                <div className="my-6 border-t border-white/10" />

                <h3 className="font-semibold">Items</h3>

                <div className="mt-4 space-y-4">
                  {selectedOrder.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between gap-4 text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          {item.dishNameSnapshot}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          Quantity: {item.quantity}
                        </p>
                      </div>

                      <p className="font-semibold">
                        {formatCurrency(
                          item.lineTotal,
                          selectedOrder.currency,
                        )}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="my-6 border-t border-white/10" />

                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Subtotal</span>
                  <span>
                    {formatCurrency(
                      selectedOrder.subtotal,
                      selectedOrder.currency,
                    )}
                  </span>
                </div>

                <div className="mt-3 flex justify-between text-base font-bold">
                  <span>Total</span>
                  <span className="text-orange-400">
                    {formatCurrency(
                      selectedOrder.total,
                      selectedOrder.currency,
                    )}
                  </span>
                </div>

                <div className="my-6 border-t border-white/10" />

                <h3 className="font-semibold">Delivery address</h3>

                <p className="mt-2 text-sm leading-6 text-gray-400">
                  {getDeliveryAddress(
                    selectedOrder.deliveryAddressSnapshot,
                  )}
                </p>

                {selectedOrder.events &&
                  selectedOrder.events.length > 0 && (
                    <>
                      <div className="my-6 border-t border-white/10" />

                      <h3 className="font-semibold">Order timeline</h3>

                      <div className="mt-4 space-y-4">
                        {selectedOrder.events.map((event) => (
                          <div
                            key={event.id}
                            className="border-l-2 border-orange-500/40 pl-4"
                          >
                            <p className="text-sm font-semibold">
                              {formatStatus(event.status)}
                            </p>

                            {event.note && (
                              <p className="mt-1 text-xs text-gray-500">
                                {event.note}
                              </p>
                            )}

                            <p className="mt-1 text-xs text-gray-600">
                              {formatDate(event.createdAt)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                {selectedOrder.status === "PLACED" && (
                  <button
                    onClick={() => handleCancel(selectedOrder)}
                    disabled={cancellingId === selectedOrder.id}
                    className="mt-7 w-full rounded-xl border border-red-500/30 py-3 text-sm font-semibold text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                  >
                    {cancellingId === selectedOrder.id
                      ? "Cancelling..."
                      : "Cancel this order"}
                  </button>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </main>
  );
}
