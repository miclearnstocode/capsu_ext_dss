"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Bell, ChartColumn, ClipboardCheck, Database, FileText, House, LayoutGrid, UsersRound } from "lucide-react";
import { api, type NotificationList, type User } from "@/lib/flask-api/client";
import { dashboardPath } from "@/lib/flask-api/role-routing";
import styles from "./app-navigation.module.css";
import SignOutDialog from "./sign-out-dialog";

const links = [
  { label: "Submit documents", href: "/submissions", icon: LayoutGrid },
  { label: "Review submissions", href: "/verify", icon: FileText },
  { label: "View records", href: "/view", icon: Database },
  { label: "Training reports", href: "/reports", icon: ChartColumn },
  { label: "Notifications", href: "/notifications", icon: Bell },
];

export default function AppNavigation({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isPublicPage = ["/login", "/register", "/privacy-policy", "/terms-of-use"].includes(pathname);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (isPublicPage) return;

    let active = true;
    api<User>("/session")
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => { active = false; };
  }, [isPublicPage]);

  return !isPublicPage && user ? (
    <Suspense fallback={children}>
      <AuthenticatedAppNavigation user={user}>{children}</AuthenticatedAppNavigation>
    </Suspense>
  ) : children;
}

function AuthenticatedAppNavigation({ user, children }: { user: User; children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isModal = searchParams.get("modal") === "1";
  const [unread, setUnread] = useState(0);
  const initial = user.email.charAt(0).toUpperCase() || "C";
  const isAdmin = user.role === "Admin";
  const dashboard = dashboardPath(user.role);
  const navigation = user.role === "Evaluator"
    ? [
        { label: "Evaluator dashboard", href: dashboard, icon: House },
        { label: "Submissions", href: "/evaluator/submissions", icon: ClipboardCheck },
        ...links.filter(({ href }) => href === "/verify" || href === "/reports" || href === "/notifications"),
      ]
    : [
        { label: isAdmin ? "Admin dashboard" : "Dashboard", href: dashboard, icon: House },
        ...links.filter(({ href }) => href !== "/submissions" || user.role === "Staff"),
        ...(isAdmin ? [{ label: "Manage accounts", href: "/admin/evaluators", icon: UsersRound }] : []),
      ];

  useEffect(() => {
    let active = true;
    if (isModal || pathname === "/notifications") {
      return () => { active = false; };
    }
    api<NotificationList>("/notifications?limit=1")
      .then(({ unread }) => { if (active) setUnread(unread); })
      .catch(() => { if (active) setUnread(0); });
    return () => { active = false; };
  }, [isModal, pathname, user.id]);

  if (isModal) {
    return <>{children}</>;
  }

  return (
    <div className={`${styles.shell} workspace-shell`}>
      <aside className={`${styles.sidebar} workspace-sidebar`} aria-label="Workspace navigation">
        <div className={styles.brand}>
          <Link href={dashboard} className={styles.logo} aria-label="CAPSU dashboard">
            <Image src="/capsulogo.png" alt="" width={49} height={49} priority />
          </Link>
          <span className={styles.brandTitle}>CAPSU ExTract+</span>
        </div>
        <nav className={styles.navigation} aria-label="Main navigation">
          {navigation.map(({ label, href, icon: Icon }) => {
            const active = pathname === href || (href !== dashboard && pathname.startsWith(`${href}/`));
            const badge = href === "/notifications" && !active && unread > 0;
            return (
              <Link
                key={href}
                href={href}
                className={styles.navLink}
                aria-label={badge ? `${label}, ${unread} unread` : label}
                title={label}
                aria-current={active ? "page" : undefined}
              >
                <Icon aria-hidden="true" />
                <span className={styles.navLabel}>{label}</span>
                {badge && <span className={styles.unread} aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
              </Link>
            );
          })}
        </nav>
        <SignOutDialog triggerClassName={`${styles.avatar} cursor-pointer`} avatar={initial} accountPage={pathname === "/account"} />
      </aside>
      {pathname === "/" ? children : <main className={`${styles.workspace} workspace-content`}>{children}</main>}
    </div>
  );
}
