import type { Metadata, Viewport } from "next";
import MagicMouse from "@/src/ui/MagicMouse";
import { ORIGIN as origin, STATIC_SITE, url } from "@/src/core/config";
import "./globals.css";
import "./crm-pvp.css";
import "./facanha.css";

const indexable = !STATIC_SITE;

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: {
    default: "Centro Veterinário Dr. Jorge Façanha | Vila Flor & Carrazeda de Ansiães",
    template: "%s | Centro Veterinário Dr. Jorge Façanha",
  },
  description:
    "Consultórios médico-veterinários sob direção do Dr. Jorge Eduardo Claudino Façanha em Vila Flor (Rua do Hospital, 12) e Carrazeda de Ansiães (Rua Ten. Aviador Melo Rodrigues, 85), e protocolos em Torre de Moncorvo. DGAV PT10119CN.",
  authors: [{ name: "Jorge Eduardo Claudino Façanha, Unipessoal Lda." }],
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
  themeColor: "#1d3f58",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT" suppressHydrationWarning>
      <head>
        <meta name="app-version" content="ELYSIUM OS · FAÇANHA MULTI-SEDE 1.0 PT" />
      </head>
      <body suppressHydrationWarning>
        {children}
        <MagicMouse />
      </body>
    </html>
  );
}
