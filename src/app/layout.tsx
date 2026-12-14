import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NavBar } from "@/components/nav-bar";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FoodTrack — Lista de la compra y comparador",
  description:
    "Gestiona tu lista de la compra compartida y compara precios por kg/L entre Mercadona y Lidl.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-control-primary focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-control-primary-ink"
        >
          Saltar al contenido
        </a>
        <NavBar />
        <main
          id="main-content"
          className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:pb-8"
        >
          {children}
        </main>
      </body>
    </html>
  );
}
