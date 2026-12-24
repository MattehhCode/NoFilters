import type { Metadata } from "next";
import "./globals.css";

const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim()
  || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  title: "No Filters",
  description: "Party game per browser: domanda, risposte, reveal",
  metadataBase: new URL(appUrl),
  openGraph: {
    title: "No Filters",
    description: "Dillo come viene",
    type: "website",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "No Filters - Dillo come viene" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "No Filters",
    description: "Dillo come viene",
    images: ["/opengraph-image"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body>
        <main className="mx-auto flex min-h-[100svh] max-w-md flex-col items-center gap-4 p-4 sm:gap-6 sm:p-6">
          {children}
        </main>
      </body>
    </html>
  );
}
