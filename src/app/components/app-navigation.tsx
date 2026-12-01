"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Database, FileText, House, LayoutGrid } from "lucide-react";
import { api, type NotificationList, type User } from "@/lib/flask-api/client";
import { dashboardPath } from "@/lib/flask-api/role-routing";
import styles from "./app-navigation.module.css";

const links = [
  { label: "Submit documents", href: "/submit", icon: LayoutGrid },
  { label: "Verify documents", href: "/verify", icon: FileText },
  { label: "View records", href: "/view", icon: Database },
  { label: "Notifications", href: "/notifications", icon: Bell },
];

export default function AppNavigation({ user, children }: { user: User; children: ReactNode }) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const initial = user.email.charAt(0).toUpperCase() || "C";
  const isAdmin = user.role === "Admin";
  const dashboard = dashboardPath(user.role);
  const navigation = [
    { label: isAdmin ? "Admin dashboard" : "Dashboard", href: dashboard, icon: House },
    ...links.filter(({ href }) => !isAdmin || href !== "/submit"),
  ];

  useEffect(() => {
    let active = true;
    if (pathname === "/notifications") {
      return () => { active = false; };
    }
    api<NotificationList>("/notifications?limit=1")
      .then(({ unread }) => { if (active) setUnread(unread); })
      .catch(() => { if (active) setUnread(0); });
    return () => { active = false; };
  }, [pathname, user.id]);

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar} aria-label="Workspace navigation">
        <Link href={dashboard} className={styles.logo} aria-label="CAPSU dashboard">
          <Image src="/capsulogo.png" alt="" width={49} height={49} priority />
        </Link>
        <nav className={styles.navigation} aria-label="Main navigation">
          {navigation.map(({ label, href, icon: Icon }) => {
            const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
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
                {badge && <span className={styles.unread} aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
              </Link>
            );
          })}
        </nav>
        <Link href="/account" className={styles.avatar} aria-current={pathname === "/account" ? "page" : undefined} aria-label="My account" title="My account">
          {initial}
        </Link>
      </aside>
      {(pathname === "/" || pathname === "/admin") ? children : <main className={`${styles.workspace} workspace-content`}>{children}</main>}
    </div>
  );
}
