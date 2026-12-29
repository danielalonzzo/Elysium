import type { Metadata, Viewport } from "next";
import MagicMouse from "@/src/ui/MagicMouse";
import { ORIGIN as origin, STATIC_SITE, url } from "@/src/core/config";
import "./globals.css";
import "./crm-pvp.css";
import "./dr4patas.css";

const indexable = !STATIC_SITE;

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: {
    default: "Dr. 4 Patas (Mirandela 24h) & Consultório Veterinário de Mogadouro",
    template: "%s | Dr. 4 Patas & Mogadouro",
  },
  description:
    "Dr. 4 Patas – Centro Veterinário e Hotel em Mirandela (Dra. Madalena Lemos · Urgências 24h, Fisioterapia, Exóticos, Pet Hotel) e Consultório Veterinário de Mogadouro (Dra. Sónia Borges · Raio-X, Análises, Cirurgia).",
  authors: [{ name: "Dr. 4 Patas & Consultório Veterinário de Mogadouro" }],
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
  themeColor: "#7c1d34",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT" suppressHydrationWarning>
      <head>
        <meta name="app-version" content="ELYSIUM OS · DR4PATAS & MOGADOURO 1.0 PT" />
      </head>
      <body suppressHydrationWarning>
        {children}
        <MagicMouse />
      </body>
    </html>
  );
}
