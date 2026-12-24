"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../providers/auth-provider";

const navigation = [
  {
    section: "WORKSPACE",
    items: [
      { label: "Discover", href: "/", icon: "⌂" },
      { label: "AI Assistant", href: "/assistant", icon: "✦" },
      { label: "My Cart", href: "/cart", icon: "▣" },
      { label: "My Orders", href: "/orders", icon: "◷" },
    ],
  },
  {
    section: "ACCOUNT",
    items: [
      { label: "Addresses", href: "/addresses", icon: "⌖" },
      { label: "Preferences", href: "/profile/setup", icon: "⚙" },
    ],
  },
];

export default function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();

  function handleLogout() {
    signOut();
    router.replace("/login");
  }

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#0d1016] p-6 lg:flex">
      <Link href="/" className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 font-black text-black">
          T
        </div>

        <span className="text-xl font-bold">
          Twiggy <span className="text-orange-400">Genie</span>
        </span>
      </Link>

      <div className="mt-14 space-y-8">
        {navigation.map((group) => (
          <div key={group.section}>
            <p className="mb-4 text-[10px] font-bold uppercase tracking-[0.25em] text-gray-500">
              {group.section}
            </p>

            <nav className="space-y-2">
              {group.items.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium transition ${
                      active
                        ? "border-orange-500/20 bg-orange-500/10 text-orange-400"
                        : "border-transparent text-gray-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span className="w-5 text-center" aria-hidden="true">
                      {item.icon}
                    </span>
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      <div className="mt-auto rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <p className="truncate text-sm font-semibold">
          {user?.name ?? "User"}
        </p>

        <p className="mt-1 truncate text-xs text-gray-500">
          {user?.email}
        </p>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-4 w-full rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-400 transition hover:border-red-500/30 hover:text-red-400"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
