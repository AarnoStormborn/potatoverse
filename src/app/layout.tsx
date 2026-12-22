import type { Metadata } from "next";
import { Fira_Sans, Literata } from "next/font/google";
import Link from "next/link";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { AuthProvider } from "@/components/Auth";
import { Tabs } from "@/components/Tabs";
import { isSession, SESSION_COOKIE } from "@/server/auth";
import "./globals.css";

const sans = Fira_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "600"], variable: "--sans" });
const serif = Literata({ subsets: ["latin", "latin-ext"], variable: "--serif" });

export const metadata: Metadata = {
  title: "potatoverse",
  description: "Your board game collection",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const signedIn = isSession((await cookies()).get(SESSION_COOKIE)?.value ?? "");
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <AuthProvider signedIn={signedIn}>
          <div className="book">
            <Tabs />
            <div className="page">
              <Link className="brand" href="/">
                potatoverse
              </Link>
              <main>{children}</main>
            </div>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
