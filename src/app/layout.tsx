import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./workspace.css";
import AppNavigation from "./components/app-navigation";
import { SYSTEM_SUBTITLE, SYSTEM_TITLE } from "./system-title";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: SYSTEM_TITLE, template: `%s | ${SYSTEM_TITLE}` },
  description: SYSTEM_SUBTITLE,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AppNavigation>{children}</AppNavigation>
      </body>
    </html>
  );
}
