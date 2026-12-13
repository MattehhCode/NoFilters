import type { Metadata } from "next";
import "./globals.css";

const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";

export const metadata: Metadata = {
  title: "No Filters",
  description: "Party game per browser: domanda, risposte, reveal",
  metadataBase: new URL(appUrl),
  openGraph: {
    title: "No Filters",
    description: "Dillo come viene",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body>
        <main className="mx-auto flex max-w-md flex-col items-center gap-6 p-6">{children}</main>
      </body>
    </html>
  );
}
