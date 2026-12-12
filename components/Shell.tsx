"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/useAuth";
import { Spinner } from "./ui";
import AskChat from "./AskChat";
import { RunsProvider, stepLabel, useRuns } from "@/lib/RunsProvider";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/guidance", label: "Guidance" },
  { href: "/holdings", label: "Holdings" },
  { href: "/history", label: "History" },
  { href: "/glossary", label: "Glossary" },
];

function RunBanner({ path }: { path: string }) {
  const { update, guidance } = useRuns();
  const keys = Object.keys(update.steps);
  const done = keys.filter((k) => update.steps[k].status === "done").length;
  const cur = keys.find((k) => update.steps[k].status === "running");
  const items: { text: string; href: string }[] = [];
  if (update.busy && path !== "/") items.push({ text: `Update running: ${cur ? stepLabel(cur) : "starting"} (${done} of ${keys.length || "?"})`, href: "/" });
  if (guidance.busy && path !== "/guidance") items.push({ text: "Guidance running", href: "/guidance" });
  if (!items.length) return null;
  return (
    <div className="mx-auto max-w-5xl space-y-1 px-4 pt-3">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className="flex items-center gap-2 rounded-xl bg-chip px-3 py-2 text-sm">
          <Spinner /> {i.text}
        </Link>
      ))}
    </div>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { user, ready, sb } = useAuth();
  const isLogin = path === "/login";

  useEffect(() => {
    if (ready && !user && !isLogin) router.replace("/login");
  }, [ready, user, isLogin, router]);

  if (isLogin) return <>{children}</>;
  if (!ready || !user)
    return (
      <div className="flex min-h-screen items-center justify-center text-muted">
        <Spinner />
      </div>
    );

  return (
    <RunsProvider sb={sb}>
    <div className="min-h-screen pb-24 md:pb-10">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-sm font-bold text-bg">A</span>
            ASX Compass
          </Link>
          <nav className="hidden gap-1 md:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={`rounded-lg px-3 py-1.5 text-sm ${path === n.href ? "bg-chip font-medium" : "text-muted hover:text-fg"}`}>
                {n.label}
              </Link>
            ))}
          </nav>
          <button onClick={() => sb.auth.signOut().then(() => router.replace("/login"))} className="text-sm text-muted hover:text-fg">
            Sign out
          </button>
        </div>
      </header>
      <RunBanner path={path} />
      <AskChat />
      <main className="mx-auto max-w-5xl px-4 pt-4">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-panel/95 backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`py-3 text-center text-[11px] ${path === n.href ? "font-semibold text-accent" : "text-muted"}`}>
              {n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
    </RunsProvider>
  );
}
