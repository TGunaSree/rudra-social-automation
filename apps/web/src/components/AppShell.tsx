"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CalendarClock,
  CheckSquare,
  LayoutDashboard,
  LogOut,
  Radio,
  Sparkles,
  Wand2,
} from "lucide-react";
import { clearSession, getStoredToken, getStoredUser, type User } from "@/lib/api";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Dashboard",
    icon: LayoutDashboard,
    accent: "from-indigo-500 to-blue-500",
  },
  {
    href: "/studio",
    label: "AI Content Studio",
    icon: Wand2,
    accent: "from-violet-500 to-fuchsia-500",
  },
  {
    href: "/approvals",
    label: "Approvals & History",
    icon: CheckSquare,
    accent: "from-emerald-500 to-teal-500",
  },
  {
    href: "/schedule",
    label: "Schedule & Publish",
    icon: CalendarClock,
    accent: "from-amber-500 to-pink-500",
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    setUser(getStoredUser());
    setReady(true);
  }, [router]);

  function handleLogout() {
    clearSession();
    router.replace("/login");
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-4 shadow-lg">
          <Sparkles className="h-5 w-5 animate-spin text-violet-600" />
          <span className="text-sm font-semibold text-slate-700">
            Loading PrismSocial AI...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Vibrant Gradient Sidebar */}
      <aside className="relative flex w-full flex-col justify-between bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 p-5 text-white lg:sticky lg:top-0 lg:h-screen lg:w-72 lg:shrink-0">
        <div>
          <Link href="/" className="flex items-center gap-3">
            <div className="prism-gradient flex h-11 w-11 items-center justify-center rounded-2xl shadow-lg shadow-fuchsia-500/30">
              <Sparkles className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white">
                PrismSocial AI
              </h1>
              <p className="text-[11px] font-medium text-indigo-200/80">
                RUDRA Content &amp; Publishing
              </p>
            </div>
          </Link>

          <nav className="mt-8 grid grid-cols-2 gap-2 lg:grid-cols-1">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                    active
                      ? `bg-gradient-to-r ${item.accent} text-white shadow-lg shadow-indigo-950/50`
                      : "text-indigo-100/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 space-y-3 border-t border-white/10 pt-4">
          <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200 ring-1 ring-emerald-400/25">
            <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-400" />
            <span>Mock Meta Provider Active</span>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white">
                {user?.name ?? "Demo Evaluator"}
              </p>
              <p className="truncate text-[11px] text-indigo-200/70">
                {user?.email ?? "demo@rudraomniverse.com"}
              </p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg p-1.5 text-indigo-200 transition hover:bg-rose-500/20 hover:text-rose-200"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
