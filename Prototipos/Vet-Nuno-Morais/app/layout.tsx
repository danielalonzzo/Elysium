import type { Metadata, Viewport } from "next";
import MagicMouse from "@/src/ui/MagicMouse";
import { ORIGIN as origin, STATIC_SITE, url } from "@/src/core/config";
import "./globals.css";
import "./crm-pvp.css";
import "./nunomorais.css";

const indexable = !STATIC_SITE;

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: {
    default: "Centro Veterinário Dr. Nuno Morais (Macedo) & Alfavet (Alfândega da Fé)",
    template: "%s | Dr. Nuno Morais & Alfavet",
  },
  description:
    "Centro Veterinário Dr. Nuno Morais em Macedo de Cavaleiros (Av. D. Nuno Álvares Pereira, 37) e Alfavet – Centro Veterinário de Alfândega da Fé (Dra. Inês Pinto, DGAV PT10118CN).",
  authors: [{ name: "Centro Veterinário Dr. Nuno Morais & Alfavet" }],
  robots: { index: indexable, follow: indexable },
  alternates: {
    canonical: origin + "/",
    languages: { "pt-PT": origin + "/", en: `${origin}/en`, "x-default": origin + "/" },
  },
  manifest: url("/manifest.webmanifest"),
  icons: {
    icon: [{ url: url("/favicon.svg"), type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#174d38",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT" suppressHydrationWarning>
      <head>
        <meta name="app-version" content="ELYSIUM OS · MACEDO & ALFAVET 1.0 PT" />
      </head>
      <body suppressHydrationWarning>
        {children}
        <MagicMouse />
      </body>
    </html>
  );
}
