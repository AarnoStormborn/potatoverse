import type { Metadata } from "next";
import { Fira_Sans, Literata } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { AuthProvider } from "@/components/Auth";
import { Brand } from "@/components/Brand";
import { Tabs } from "@/components/Tabs";
import { VIEW_COOKIE } from "@/lib/view-mode";
import { isSession, SESSION_COOKIE } from "@/server/auth";
import "./globals.css";

const sans = Fira_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "600"], variable: "--sans" });
const serif = Literata({ subsets: ["latin", "latin-ext"], variable: "--serif" });

export const metadata: Metadata = {
  title: "potatoverse",
  description: "Your board game collection",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const signedIn = isSession(jar.get(SESSION_COOKIE)?.value ?? "");
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <AuthProvider signedIn={signedIn} initialViewOnly={jar.get(VIEW_COOKIE)?.value === "1"}>
          <div className="book">
            <Tabs />
            <div className="page">
              <Brand />
              <main>{children}</main>
            </div>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
