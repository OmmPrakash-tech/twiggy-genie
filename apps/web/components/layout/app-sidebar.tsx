"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  Sparkles,
  ShoppingBag,
  Package,
  MapPin,
  SlidersHorizontal,
  LogOut,
  type LucideIcon,
} from "lucide-react";

import { useAuth } from "../providers/auth-provider";

const navigation: {
  section: string;
  items: {
    label: string;
    href: string;
    icon: LucideIcon;
  }[];
}[] = [
  {
    section: "WORKSPACE",
    items: [
      { label: "Discover", href: "/restaurants", icon: Compass },
      { label: "AI Assistant", href: "/assistant", icon: Sparkles },
      { label: "My Cart", href: "/cart", icon: ShoppingBag },
      { label: "My Orders", href: "/orders", icon: Package },
    ],
  },
  {
    section: "ACCOUNT",
    items: [
      { label: "Addresses", href: "/addresses", icon: MapPin },
      {
        label: "Preferences",
        href: "/profile/setup",
        icon: SlidersHorizontal,
      },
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
    <aside className="hidden w-[260px] shrink-0 flex-col border-r border-white/[0.07] bg-[#0D0F14] px-5 py-7 lg:flex">
      {/* Brand */}
      <Link href="/customer" className="flex items-center gap-3 px-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-orange-600 text-xl font-black text-black shadow-lg shadow-orange-500/10">
          T
        </div>

        <span className="text-xl font-bold tracking-tight text-white">
          Twiggy <span className="text-orange-400">Genie</span>
        </span>
      </Link>

      {/* Navigation */}
      <div className="mt-14 space-y-9">
        {navigation.map((group) => (
          <div key={group.section}>
            <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#737B89]">
              {group.section}
            </p>

            <nav className="space-y-1.5">
              {group.items.map((item) => {
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`group flex items-center gap-3 rounded-xl border px-3 py-3 transition-all duration-200 ${
                      active
                        ? "border-orange-500/15 bg-orange-500/[0.09] text-orange-400"
                        : "border-transparent text-[#9CA3AF] hover:bg-white/[0.04] hover:text-white"
                    }`}
                  >
                    <Icon
                      size={19}
                      strokeWidth={active ? 2.2 : 1.7}
                      className={`shrink-0 transition-colors ${
                        active
                          ? "text-orange-400"
                          : "text-[#858B98] group-hover:text-white"
                      }`}
                    />

                    <span className="text-[13px] font-medium tracking-wide">
                      {item.label}
                    </span>

                    {active && (
                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-orange-400" />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      {/* User account */}
      <div className="mt-auto rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-orange-500/20 bg-orange-500/10 text-sm font-bold text-orange-400">
            {user?.name?.charAt(0).toUpperCase() ?? "U"}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {user?.name ?? "User"}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-gray-500">
              {user?.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.08] px-3 py-2.5 text-xs font-medium text-gray-400 transition hover:border-red-500/20 hover:bg-red-500/[0.05] hover:text-red-400"
        >
          <LogOut size={15} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
