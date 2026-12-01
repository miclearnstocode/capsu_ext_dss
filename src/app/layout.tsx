import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./workspace.css";
import AppNavigation from "./components/app-navigation";
import { getUser } from "@/lib/flask-api/server";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CAPSU Extension Services",
  description: "CAPSU Extension Services Decision Support System",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) 


{
  const user = await getUser()
  
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {user ? <AppNavigation user={user}>{children}</AppNavigation> : children}
      </body>
    </html>
  );
}
