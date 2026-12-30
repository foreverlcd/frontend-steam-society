"use client";

import {
  CalendarDays,
  CircleHelp,
  Clock,
  Flag,
  House,
  Search,
  ShieldCheck,
  User,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { LogoutButton } from "@/components/layout/logout-button";
import { getProfile, type MentorProfile } from "@/lib/api/profiles";
import { useAuth } from "@/lib/auth/auth-context";
import { homePathForRole } from "@/lib/auth/roles";
import { cn } from "@/lib/cn";

interface NavItem {
  href: string;
  label: string;
  /** What it does, in the wide menu where there is room to say it. */
  long?: string;
  icon?: LucideIcon;
  /** Other sections that belong to this tab. */
  also?: string[];
}

const HOME: NavItem = { href: "/dashboard", label: "Inicio", icon: House };
const SESSIONS: NavItem = {
  href: "/dashboard/bookings",
  label: "Sesiones",
  long: "Mis sesiones",
  icon: CalendarDays,
};
const PROFILE: NavItem = {
  href: "/dashboard/profile",
  label: "Perfil",
  long: "Mi perfil",
  icon: User,
  also: ["/account"],
};

/** Four tabs at most, so everything stays visible on a phone. */
const TABS: Record<"mentee" | "mentor", NavItem[]> = {
  mentee: [
    HOME,
    {
      href: "/mentors",
      label: "Mentoras",
      long: "Buscar mentora",
      icon: Search,
    },
    SESSIONS,
    PROFILE,
  ],
  mentor: [
    HOME,
    SESSIONS,
    {
      href: "/dashboard/availability",
      label: "Horarios",
      long: "Mis horarios",
      icon: Clock,
      also: ["/dashboard/offerings"],
    },
    PROFILE,
  ],
};

const ROLE_LABELS = {
  mentee: "Busco mentora",
  mentor: "Mentora",
  admin: "Equipo Steam Society",
};

const ADMIN_LINKS: NavItem[] = [
  { href: "/admin", label: "Resumen", icon: House },
  { href: "/admin/reports", label: "Reportes", icon: Flag },
  { href: "/admin/mentors", label: "Mentoras", icon: UserCheck },
  { href: "/admin/people", label: "Personas", icon: Users },
  { href: "/admin/bookings", label: "Reservas", icon: CalendarDays },
  { href: "/account/security", label: "Seguridad", icon: ShieldCheck },
];

/** Opens the schedule tab; it can only be used once the profile is approved. */
function useApprovedMentor(isMentor: boolean): boolean {
  const [approved, setApproved] = useState(false);

  useEffect(() => {
    if (!isMentor) return;

    const controller = new AbortController();

    getProfile(controller.signal)
      .then(({ profile }) => {
        if (!controller.signal.aborted) {
          setApproved((profile as MentorProfile | null)?.status === "approved");
        }
      })
      // No profile yet, or a network failure: the page reports its own errors.
      .catch(() => undefined);

    return () => controller.abort();
  }, [isMentor]);

  return approved;
}

export function AppHeader() {
  const { user } = useAuth();
  const pathname = usePathname();
  const approved = useApprovedMentor(user?.role === "mentor");

  if (!user) {
    return null;
  }

  const isAdmin = user.role === "admin";
  const homePath = homePathForRole(user.role);
  const items =
    user.role === "mentee" || user.role === "mentor"
      ? TABS[user.role]
      : ADMIN_LINKS;
  const links = items
    .filter((item) => approved || item.href !== "/dashboard/availability")
    .map((item) => ({
      ...item,
      active: isActive(pathname, item, homePath),
    }));

  return (
    <>
      <header className="border-line bg-canvas/85 sticky top-0 z-20 border-b backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-2 sm:px-8 sm:py-3">
          <Link
            href={homePath}
            aria-label="Steam Society, inicio"
            className="focus-visible:ring-brand-500 focus-visible:ring-offset-canvas rounded-lg focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <Logo />
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-1 sm:flex"
          >
            {links.map((item) => (
              <TopLink key={item.href} {...item} />
            ))}
          </nav>

          <div className="flex items-center gap-1">
            <Link
              href="/help"
              target="_blank"
              rel="noreferrer"
              aria-label="Ayuda y seguridad (se abre en una pestaña nueva)"
              className="text-brand-700 hover:bg-brand-50 focus-visible:ring-brand-500 inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold transition focus-visible:ring-2 focus-visible:outline-none"
            >
              Ayuda
            </Link>
            {isAdmin ? <LogoutButton label="Salir" /> : null}
          </div>
        </div>

        {isAdmin ? (
          <nav
            aria-label="Navegación principal"
            className="border-line mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto border-t px-3 sm:hidden"
          >
            {links.map((item) => (
              <TopLink key={item.href} {...item} />
            ))}
          </nav>
        ) : null}
      </header>

      {isAdmin ? null : (
        <nav
          aria-label="Navegación principal"
          data-bottom-nav=""
          className="border-line fixed inset-x-0 bottom-0 z-20 flex border-t bg-white pb-[env(safe-area-inset-bottom)] sm:hidden"
        >
          {links.map(({ href, label, icon: Icon, active }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "focus-visible:ring-brand-500 flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
                active ? "text-brand-700 font-semibold" : "text-muted",
              )}
            >
              {Icon ? (
                <span
                  className={cn(
                    "rounded-full px-4 py-0.5",
                    active && "bg-brand-100",
                  )}
                >
                  <Icon aria-hidden="true" className="size-6" />
                </span>
              ) : null}
              {label}
            </Link>
          ))}
        </nav>
      )}

      <div className="border-line fixed inset-y-0 left-0 z-20 hidden w-60 flex-col overflow-y-auto border-r bg-white px-4 py-5 lg:flex">
        <Link
          href={homePath}
          aria-label="Steam Society, inicio"
          className="focus-visible:ring-brand-500 w-fit rounded-lg px-2 focus-visible:ring-2 focus-visible:outline-none"
        >
          <Logo />
        </Link>
        <nav aria-label="Navegación principal" className="mt-8 space-y-1">
          {links.map((item) => (
            <SideLink key={item.href} {...item} />
          ))}
        </nav>
        <div className="border-line mt-auto space-y-1 border-t pt-4">
          <SideLink
            href="/help"
            label="Ayuda"
            icon={CircleHelp}
            active={false}
          />
          <div className="px-3 pt-2">
            <p className="text-ink truncate text-sm font-semibold">
              {[user.firstName, user.lastName].filter(Boolean).join(" ") ||
                user.email}
            </p>
            <p className="text-muted text-xs">{ROLE_LABELS[user.role]}</p>
          </div>
          <LogoutButton
            label="Cerrar sesión"
            className="text-muted w-full justify-start px-3"
          />
        </div>
      </div>
    </>
  );
}

/** Home links match exactly; section links also match their sub-pages. */
function isActive(
  pathname: string | null,
  item: NavItem,
  homePath: string,
): boolean {
  if (!pathname) {
    return false;
  }

  if (item.href === homePath) {
    return pathname === item.href;
  }

  return [item.href, ...(item.also ?? [])].some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
}

function TopLink({
  href,
  label,
  icon: Icon,
  active,
}: NavItem & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "text-muted hover:bg-brand-50 hover:text-ink focus-visible:ring-brand-500 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition focus-visible:ring-2 focus-visible:outline-none",
        active && "bg-brand-50 text-brand-700",
      )}
    >
      {Icon ? <Icon aria-hidden="true" className="size-4" /> : null}
      {label}
    </Link>
  );
}

function SideLink({
  href,
  label,
  long,
  icon: Icon,
  active,
}: NavItem & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-visible:ring-brand-500 flex min-h-12 items-center gap-3 rounded-xl px-3 text-base font-medium transition focus-visible:ring-2 focus-visible:outline-none",
        active
          ? "bg-brand-600 font-semibold text-white"
          : "text-ink hover:bg-brand-50",
      )}
    >
      {Icon ? <Icon aria-hidden="true" className="size-5 shrink-0" /> : null}
      {long ?? label}
    </Link>
  );
}
