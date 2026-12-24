
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { ApiError } from "@/lib/api";
import {
  createAddress,
  deleteAddress,
  getAddresses,
  updateAddress,
  type AddressInput,
} from "@/lib/addresses";
import type { UserAddress } from "@/lib/profile";

type AddressForm = {
  label: string;
  addressLine: string;
  city: string;
};

const emptyForm: AddressForm = {
  label: "Home",
  addressLine: "",
  city: "",
};

export default function AddressesPage() {
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();

  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState<AddressForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const loadAddresses = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    setError("");

    try {
      const response = await getAddresses(token);
      setAddresses(response.addresses);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load your addresses.",
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!authLoading && !token) {
      router.replace("/login");
      return;
    }

    if (token) {
      void loadAddresses();
    }
  }, [authLoading, token, router, loadAddresses]);

  function openAddForm() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEditForm(address: UserAddress) {
    setEditingId(address.id);
    setForm({
      label: address.label ?? "",
      addressLine: address.addressLine,
      city: address.city,
    });
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token || saving) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const input: AddressInput = {
      label: form.label.trim() || undefined,
      addressLine: form.addressLine.trim(),
      city: form.city.trim(),
    };

    try {
      if (editingId) {
        await updateAddress(editingId, input, token);
        setSuccess("Address updated successfully.");
      } else {
        await createAddress(
          {
            ...input,
            isDefault: addresses.length === 0,
          },
          token,
        );
        setSuccess("Address added successfully.");
      }

      closeForm();
      await loadAddresses();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save the address.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSetDefault(addressId: string) {
    if (!token) return;

    setError("");
    setSuccess("");

    try {
      await updateAddress(addressId, { isDefault: true }, token);
      setSuccess("Default delivery address updated.");
      await loadAddresses();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update the default address.",
      );
    }
  }

  async function handleDelete(address: UserAddress) {
    if (!token) return;

    const confirmed = window.confirm(
      `Delete this ${address.label || "saved"} address?`,
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await deleteAddress(address.id, token);
      setSuccess("Address deleted successfully.");
      await loadAddresses();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not delete the address.",
      );
    }
  }

  if (authLoading || loading) {
    return (
      <main className="min-h-screen bg-[#080b12] text-white flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-2 border-white/10 border-t-orange-400" />
          <p className="text-sm text-slate-400">Loading your addresses...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#080b12] text-white">
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              onClick={() => router.push("/customer")}
              className="mb-5 text-sm text-slate-400 transition hover:text-white"
            >
              ← Back to dashboard
            </button>

            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-orange-400">
              Delivery preferences
            </p>

            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Saved addresses
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
              Manage your delivery locations and choose where your orders
              should arrive.
            </p>
          </div>

          <button
            onClick={openAddForm}
            className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-400"
          >
            + Add address
          </button>
        </header>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
          >
            {success}
          </div>
        )}

        {showForm && (
          <section className="mb-8 rounded-2xl border border-white/10 bg-[#111722] p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">
                  {editingId ? "Edit address" : "Add a new address"}
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Enter the location where you want your food delivered.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg px-3 py-2 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="address-label"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  Address label
                </label>
                <input
                  id="address-label"
                  value={form.label}
                  onChange={(event) =>
                    setForm({ ...form, label: event.target.value })
                  }
                  maxLength={50}
                  placeholder="Home, Work, Hostel..."
                  className="w-full rounded-xl border border-white/10 bg-[#0a101a] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-orange-400"
                />
              </div>

              <div>
                <label
                  htmlFor="address-line"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  Full address
                </label>
                <textarea
                  id="address-line"
                  required
                  minLength={5}
                  maxLength={1000}
                  rows={3}
                  value={form.addressLine}
                  onChange={(event) =>
                    setForm({ ...form, addressLine: event.target.value })
                  }
                  placeholder="House number, street, landmark, area..."
                  className="w-full resize-y rounded-xl border border-white/10 bg-[#0a101a] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-orange-400"
                />
              </div>

              <div>
                <label
                  htmlFor="address-city"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  City
                </label>
                <input
                  id="address-city"
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.city}
                  onChange={(event) =>
                    setForm({ ...form, city: event.target.value })
                  }
                  placeholder="Enter your city"
                  className="w-full rounded-xl border border-white/10 bg-[#0a101a] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-orange-400"
                />
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-orange-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save changes"
                      : "Save address"}
                </button>

                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-xl border border-white/10 px-6 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/5"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        <section>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Your locations</h2>
            <span className="text-xs text-slate-500">
              {addresses.length} saved{" "}
              {addresses.length === 1 ? "address" : "addresses"}
            </span>
          </div>

          {addresses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-[#111722]/60 px-6 py-14 text-center">
              <div className="mb-4 text-4xl">⌖</div>
              <h3 className="text-lg font-semibold">
                No addresses saved yet
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-400">
                Add your first delivery address to continue with checkout.
              </p>
              <button
                onClick={openAddForm}
                className="mt-6 rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-orange-400"
              >
                Add your first address
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {addresses.map((address) => (
                <article
                  key={address.id}
                  className={`rounded-2xl border bg-[#111722] p-5 transition ${
                    address.isDefault
                      ? "border-orange-400/40 shadow-lg shadow-orange-500/5"
                      : "border-white/10 hover:border-white/20"
                  }`}
                >
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 text-xl">
                        {address.label?.toLowerCase() === "work"
                          ? "▣"
                          : address.label?.toLowerCase() === "hostel"
                            ? "⌂"
                            : "⌖"}
                      </div>

                      <div>
                        <h3 className="font-semibold">
                          {address.label || "Saved address"}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {address.city}
                        </p>
                      </div>
                    </div>

                    {address.isDefault && (
                      <span className="rounded-full border border-orange-400/20 bg-orange-400/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-orange-300">
                        Default
                      </span>
                    )}
                  </div>

                  <p className="min-h-12 text-sm leading-6 text-slate-300">
                    {address.addressLine}
                  </p>

                  <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/5 pt-4">
                    {!address.isDefault && (
                      <button
                        onClick={() => handleSetDefault(address.id)}
                        className="text-xs font-semibold text-orange-300 transition hover:text-orange-200"
                      >
                        Set as default
                      </button>
                    )}

                    <button
                      onClick={() => openEditForm(address)}
                      className="text-xs font-medium text-slate-400 transition hover:text-white"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => handleDelete(address)}
                      className="text-xs font-medium text-red-400 transition hover:text-red-300"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="mt-10 rounded-xl border border-white/5 bg-white/[0.02] px-5 py-4">
          <p className="text-xs leading-5 text-slate-500">
            Your saved addresses are associated with your account. The default
            address is used automatically when generating a checkout preview.
          </p>
        </div>
      </div>
    </main>
  );
}
