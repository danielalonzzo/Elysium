import type { Metadata, Viewport } from "next";
import MagicMouse from "@/src/ui/MagicMouse";
import { ORIGIN as origin, STATIC_SITE, url } from "@/src/core/config";
import "./globals.css";
import "./crm-pvp.css";
import "./vet3vet.css";

const indexable = !STATIC_SITE;

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: {
    default: "VetCenter – Centro Veterinário de Bragança | Dra. Ana Raquel Pereira (DGAV PT10208CL)",
    template: "%s | VetCenter Bragança",
  },
  description:
    "VetCenter – Centro Veterinário de Bragança (Rua de Vale D'Álvaro, Letra D). Dra. Ana Raquel Dias Pereira (OMV 2544). Consultas, cirurgia, análises, Cheque Veterinário OMV e Urgências 24h. DGAV PT10208CL.",
  authors: [{ name: "VetCenter – Centro Veterinário de Bragança" }],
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
  themeColor: "#1a3a63",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT" suppressHydrationWarning>
      <head>
        <meta name="app-version" content="ELYSIUM OS · VETCENTER BRAGANÇA 1.0 PT" />
      </head>
      <body suppressHydrationWarning>
        {children}
        <MagicMouse />
      </body>
    </html>
  );
}
