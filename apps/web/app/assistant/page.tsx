"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAuth } from "../../components/providers/auth-provider";
import { ApiError } from "../../lib/api";
import {
  approveOrder,
  sendChatMessage,
  type AgentDish,
} from "../../lib/agent";
import { addCartItem } from "../../lib/cart";

type Message = {
  id: number;
  role: "assistant" | "user";
  text: string;
  dishes?: AgentDish[];
  confirmationId?: string;
  approvalStatus?: "approving" | "approved";
  approvalError?: string;
};

const WELCOME_MESSAGE =
  "Hi! I’m your Twiggy Genie food assistant. Tell me what you’re craving, and I’ll help you find something you’ll love.";

function renderInlineMarkdown(text: string) {
  return text.split(/(\*\*.*?\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={index} className="font-semibold text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

function AssistantMessage({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);

  return (
    <div className="space-y-2">
      {lines.map((line, index) => {
        const trimmed = line.trim();

        if (!trimmed) return <div key={index} className="h-1" />;

        if (/^[-*]\s+/.test(trimmed)) {
          return (
            <div key={index} className="flex gap-2 pl-2">
              <span className="text-orange-400">•</span>
              <span>
                {renderInlineMarkdown(trimmed.replace(/^[-*]\s+/, ""))}
              </span>
            </div>
          );
        }

        return (
          <p key={index} className="leading-7">
            {renderInlineMarkdown(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

const SUGGESTED_PROMPTS = [
  "Find me a great vegetarian dinner",
  "What should I eat if I want something spicy?",
  "Suggest a quick meal under ₹300",
];

function DishRecommendationCard({
  dish,
  token,
}: {
  dish: AgentDish;
  token: string;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [isAdded, setIsAdded] = useState(false);
  const [cartError, setCartError] = useState("");

  async function handleAddToCart() {
    if (isAdding || isAdded || !dish.isAvailable || !dish.restaurant.isOpen) {
      return;
    }

    setIsAdding(true);
    setCartError("");

    try {
      await addCartItem(dish.id, 1, token);
      setIsAdded(true);
    } catch (error) {
      setCartError(
        error instanceof Error ? error.message : "Could not add this dish.",
      );
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-white/10 bg-[#151922]">
      <div className="flex h-28 items-center justify-center border-b border-white/[0.06] bg-gradient-to-br from-orange-500/10 via-[#191d27] to-[#25202a]">
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
          Twiggy Genie · Menu item
        </span>
      </div>

      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold text-white">{dish.name}</h3>
            <Link
              href={`/restaurants/${encodeURIComponent(dish.restaurant.id)}`}
              className="mt-1 inline-block text-xs text-gray-400 transition hover:text-orange-300"
            >
              {dish.restaurant.name} · {dish.restaurant.city}
            </Link>
          </div>

          <span className="shrink-0 rounded-lg bg-white/[0.06] px-2 py-1 text-sm font-bold text-orange-300">
            ₹{Number(dish.price).toLocaleString("en-IN")}
          </span>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px] text-gray-400">
          <span className="rounded-md bg-white/[0.05] px-2 py-1">
            {dish.vegType === "veg"
              ? "Vegetarian"
              : dish.vegType === "egg"
                ? "Contains egg"
                : "Non-vegetarian"}
          </span>

          {dish.jainFriendly && (
            <span className="rounded-md bg-white/[0.05] px-2 py-1">
              Jain-friendly
            </span>
          )}

          <span className="rounded-md bg-white/[0.05] px-2 py-1">
            ★ {Number(dish.rating).toFixed(1)}
          </span>

          <span className="rounded-md bg-white/[0.05] px-2 py-1">
            {dish.prepMinutes} min
          </span>

          <span className="rounded-md bg-white/[0.05] px-2 py-1">
            Spice {dish.spiceLevel}/5
          </span>
        </div>

        {dish.allergens.length > 0 && (
          <p className="text-xs text-amber-300">
            Allergens: {dish.allergens.map((item) => item.allergen).join(", ")}
          </p>
        )}

        {cartError && (
          <p role="alert" className="text-xs text-red-400">
            {cartError}
          </p>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={
              isAdding ||
              isAdded ||
              !dish.isAvailable ||
              !dish.restaurant.isOpen
            }
            className="flex-1 rounded-xl bg-orange-500 px-3 py-2.5 text-xs font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isAdding
              ? "Adding..."
              : isAdded
                ? "Added to cart"
                : !dish.isAvailable || !dish.restaurant.isOpen
                  ? "Unavailable"
                  : "Add to cart"}
          </button>

          <Link
            href="/cart"
            className="rounded-xl border border-white/10 px-3 py-2.5 text-xs font-semibold text-gray-300 transition hover:border-orange-400/40 hover:text-orange-300"
          >
            Cart
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function AssistantPage() {
  const router = useRouter();
  const { user, token, isLoading, signOut } = useAuth();
  const [messages, setMessages] = useState<Message[]>([
    { id: 0, role: "assistant", text: WELCOME_MESSAGE },
  ]);
  const [input, setInput] = useState("");
  const [interactionId, setInteractionId] = useState<string>();
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const nextMessageId = useRef(1);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isLoading && !token) {
      router.replace("/login");
    }
  }, [isLoading, token, router]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  function startNewConversation() {
    if (isSending) return;

    const welcomeId = nextMessageId.current++;
    setMessages([
      {
        id: welcomeId,
        role: "assistant",
        text: WELCOME_MESSAGE,
      },
    ]);
    setInteractionId(undefined);
    setInput("");
    setError("");
  }

  async function handleApproveOrder(
    messageId: number,
    confirmationId: string,
  ) {
    if (!token) return;

    setMessages((current) =>
      current.map((message) =>
        message.id === messageId
          ? {
              ...message,
              approvalStatus: "approving",
              approvalError: undefined,
            }
          : message,
      ),
    );

    try {
      await approveOrder(confirmationId, token);

      setMessages((current) =>
        current.map((message) =>
          message.id === messageId
            ? { ...message, approvalStatus: "approved" }
            : message,
        ),
      );
    } catch (err) {
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId
            ? {
                ...message,
                approvalStatus: undefined,
                approvalError:
                  err instanceof Error
                    ? err.message
                    : "Order approval failed. Please try again.",
              }
            : message,
        ),
      );
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = input.trim();

    if (!message || !token || isSending) return;

    setInput("");
    setError("");
    const userMessageId = nextMessageId.current++;
    setMessages((current) => [
      ...current,
      { id: userMessageId, role: "user", text: message },
    ]);
    setIsSending(true);

    try {
      const response = await sendChatMessage(
        {
          message,
          ...(interactionId ? { previousInteractionId: interactionId } : {}),
        },
        token,
      );

      setInteractionId(response.interactionId);
      const assistantMessageId = nextMessageId.current++;
      setMessages((current) => [
        ...current,
        {
          id: assistantMessageId,
          role: "assistant",
          text: response.text,
          dishes: response.recommendations?.dishes ?? [],
          confirmationId: response.pendingConfirmationId ?? undefined,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to reach your assistant. Please try again.",
      );
    } finally {
      setIsSending(false);
    }
  }

  function handleSignOut() {
    signOut();
    router.replace("/login");
  }

  if (isLoading || !token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090b0f] text-gray-400">
        Loading your assistant...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090b0f] text-white">
      <div className="flex min-h-screen">
        <aside className="hidden w-72 shrink-0 flex-col border-r border-white/10 bg-[#0d1016] p-6 lg:flex">
          <Link href="/customer" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 font-black text-black">
              T
            </span>
            <span className="text-xl font-bold">
              Twiggy <span className="text-orange-400">Genie</span>
            </span>
          </Link>

          <button
            type="button"
            onClick={startNewConversation}
            disabled={isSending}
            className="mt-12 flex items-center justify-center gap-2 rounded-xl border border-orange-500/25 bg-orange-500/10 px-4 py-3 text-sm font-semibold text-orange-300 transition hover:bg-orange-500/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span aria-hidden="true">＋</span> New conversation
          </button>

          <div className="mt-10">
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.22em] text-gray-500">
              Workspace
            </p>
            <nav className="space-y-1">
              <Link
                href="/customer"
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-gray-400 transition hover:bg-white/5 hover:text-white"
              >
                <span aria-hidden="true">⌂</span> Discover
              </Link>
              <Link
                href="/cart"
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-gray-400 transition hover:bg-white/5 hover:text-white"
              >
                <span aria-hidden="true">▣</span> My Cart
              </Link>
              <Link
                href="/orders"
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-gray-400 transition hover:bg-white/5 hover:text-white"
              >
                <span aria-hidden="true">◷</span> My Orders
              </Link>
            </nav>
          </div>

          <div className="mt-auto rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="truncate text-sm font-semibold">
              {user?.name ?? "User"}
            </p>
            <p className="mt-1 truncate text-xs text-gray-500">{user?.email}</p>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-4 w-full rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-400 transition hover:border-red-500/30 hover:text-red-400"
            >
              Sign out
            </button>
          </div>
        </aside>

        <section className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4 sm:px-8">
            <div className="flex items-center gap-3">
              <Link href="/customer" className="text-lg font-bold lg:hidden">
                Twiggy <span className="text-orange-400">Genie</span>
              </Link>
              <div className="hidden lg:block">
                <p className="text-sm font-semibold">Food assistant</p>
                <p className="mt-0.5 text-xs text-gray-500">
                  Your personal food discovery companion
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-2 rounded-full border border-emerald-500/15 bg-emerald-500/[0.06] px-3 py-1.5 text-[11px] font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Ready to help
              </span>
              <button
                type="button"
                onClick={startNewConversation}
                disabled={isSending}
                className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300 transition hover:border-orange-500/40 hover:text-orange-300 disabled:cursor-not-allowed disabled:opacity-50 lg:hidden"
              >
                New chat
              </button>
            </div>
          </header>

          <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 sm:px-8">
            <div className="flex flex-1 flex-col justify-end py-8 sm:py-12">
              {messages.length === 1 && (
                <div className="mb-10 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] border border-orange-400/20 bg-gradient-to-br from-orange-400/15 to-orange-600/5 text-3xl shadow-lg shadow-orange-900/10">
                    ✦
                  </div>
                  <p className="mt-6 text-xs font-bold uppercase tracking-[0.25em] text-orange-400">
                    Your food, your way
                  </p>
                  <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                    What sounds good?
                  </h1>
                  <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-gray-400">
                    Get tailored ideas for your next meal, from a quick bite to
                    a new favourite restaurant.
                  </p>
                </div>
              )}

              <section
                aria-label="Conversation history"
                aria-live="polite"
                className="space-y-6"
              >
                {messages.map((message) => (
                  <article
                    key={message.id}
                    className={`flex gap-3 sm:gap-4 ${
                      message.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {message.role === "assistant" && (
                      <div
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-orange-400/15 bg-orange-400/10 text-sm text-orange-300"
                      >
                        ✦
                      </div>
                    )}
                    <div
                      className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3.5 text-sm leading-7 sm:max-w-[75%] sm:px-5 ${
                        message.role === "user"
                          ? "rounded-br-md bg-gradient-to-br from-orange-400 to-orange-600 text-[#1b120a]"
                          : "rounded-tl-md border border-white/[0.07] bg-[#141820] text-gray-200"
                      }`}
                    >
                      <>
                        {message.role === "assistant" ? (
                          <AssistantMessage text={message.text} />
                        ) : (
                          message.text
                        )}

                        {message.role === "assistant" &&
                          message.dishes &&
                          message.dishes.length > 0 && (
                            <div className="mt-4 grid w-full min-w-0 gap-3 sm:grid-cols-2">
                              {message.dishes.map((dish) => (
                                <DishRecommendationCard
                                  key={dish.id}
                                  dish={dish}
                                  token={token}
                                />
                              ))}
                            </div>
                          )}

                        {message.role === "assistant" &&
                          message.confirmationId && (
                            <div className="mt-4 space-y-2">
                              {message.approvalError && (
                                <p role="alert" className="text-xs text-red-400">
                                  {message.approvalError}
                                </p>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  handleApproveOrder(
                                    message.id,
                                    message.confirmationId!,
                                  )
                                }
                                disabled={
                                  message.approvalStatus === "approving" ||
                                  message.approvalStatus === "approved"
                                }
                                className="w-full rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {message.approvalStatus === "approving"
                                  ? "Confirming order..."
                                  : message.approvalStatus === "approved"
                                    ? "Order confirmed"
                                    : "Confirm Order"}
                              </button>

                              {message.approvalStatus === "approved" && (
                                <p className="text-xs text-emerald-400">
                                  Your order has been successfully confirmed.
                                </p>
                              )}
                            </div>
                          )}
                      </>
                    </div>
                    {message.role === "user" && (
                      <div
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-xs font-semibold text-gray-300"
                      >
                        {user?.name?.charAt(0).toUpperCase() ?? "Y"}
                      </div>
                    )}
                  </article>
                ))}

                {isSending && (
                  <div
                    role="status"
                    className="flex items-center gap-3 text-sm text-gray-400"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-orange-400/15 bg-orange-400/10 text-orange-300">
                      ✦
                    </span>
                    <span className="animate-pulse">
                      Finding something delicious...
                    </span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </section>

              {messages.length === 1 && (
                <div className="mt-8 grid gap-2 sm:grid-cols-3">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setInput(prompt)}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-left text-xs leading-5 text-gray-300 transition hover:border-orange-500/30 hover:bg-orange-500/[0.05] hover:text-orange-200"
                    >
                      <span className="mb-1 block text-orange-400">↗</span>
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="sticky bottom-0 bg-gradient-to-t from-[#090b0f] via-[#090b0f] to-transparent pb-5 pt-4 sm:pb-7">
              {error && (
                <div
                  role="alert"
                  className="mb-3 flex items-center justify-between gap-4 rounded-xl border border-red-500/20 bg-red-500/[0.07] px-4 py-3 text-sm text-red-300"
                >
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => setError("")}
                    aria-label="Dismiss error"
                    className="shrink-0 text-red-300/70 hover:text-red-200"
                  >
                    ×
                  </button>
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-white/10 bg-[#141820] p-2 shadow-2xl shadow-black/30 transition focus-within:border-orange-500/30"
              >
                <label htmlFor="assistant-message" className="sr-only">
                  Message your food assistant
                </label>
                <textarea
                  id="assistant-message"
                  rows={2}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Ask anything about what to eat..."
                  className="max-h-40 min-h-14 w-full resize-y bg-transparent px-3 py-2 text-sm leading-6 text-white outline-none placeholder:text-gray-500"
                  disabled={isSending}
                />
                <div className="flex items-center justify-between border-t border-white/[0.06] px-2 pt-2">
                  <p className="text-[10px] text-gray-500">
                    Shift + Enter for a new line
                  </p>
                  <button
                    type="submit"
                    disabled={isSending || !input.trim()}
                    className="premium-button flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold"
                  >
                    {isSending ? "Thinking..." : "Send"}
                    <span aria-hidden="true">↑</span>
                  </button>
                </div>
              </form>
              <p className="mt-3 text-center text-[10px] text-gray-600">
                Your assistant can help explore and plan. Orders are never
                placed without your explicit confirmation.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
