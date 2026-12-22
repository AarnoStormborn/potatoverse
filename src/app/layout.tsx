import type { Metadata } from "next";
import { Fira_Sans, Literata } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { Tabs } from "@/components/Tabs";
import "./globals.css";

const sans = Fira_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "600"], variable: "--sans" });
const serif = Literata({ subsets: ["latin", "latin-ext"], variable: "--serif" });

export const metadata: Metadata = {
  title: "Potatoverse",
  description: "Your board game collection",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <div className="book">
          <Tabs />
          <div className="page">
            <Link className="brand" href="/">
              Potatoverse
            </Link>
            <main>{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
