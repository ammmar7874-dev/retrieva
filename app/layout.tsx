import type { Metadata } from "next";
import { ReactNode } from "react";
import { Archivo, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { ToastHost } from "@/components/ui";

const archivo = Archivo({ subsets: ["latin"], weight: ["300", "400", "500", "700", "800", "900"], variable: "--font-archivo" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Retrieva — Ask your documents. Get cited answers.",
  description: "Retrieva indexes your documents, retrieves the exact passages with BM25 or semantic embeddings, and answers with citations — live free AI (Pollinations, no key), extractive demo mode, or your own API key.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${plexMono.variable}`}>
      <body>
        <StoreProvider>
          {children}
          <ToastHost />
        </StoreProvider>
      </body>
    </html>
  );
}
