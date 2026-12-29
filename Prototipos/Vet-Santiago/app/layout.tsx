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
    default: "VetSantiago – Clínica Veterinária em Bragança & Vinhais | Dr. Duarte Diz Lopes",
    template: "%s | VetSantiago Bragança",
  },
  description:
    "VetSantiago – Clínica Veterinária no Largo de São Tiago, 30 em Bragança (+ Consultório de Vinhais DGAV PT10068CN). Dr. Duarte Diz Lopes. Planos de Saúde, Consultório do Gato, Especialidades e Urgências 24h.",
  authors: [{ name: "Clínica Veterinária Dr. Duarte Diz Lopes, Lda." }],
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
  themeColor: "#142822",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT" suppressHydrationWarning>
      <head>
        <meta name="app-version" content="ELYSIUM OS · VETSANTIAGO 1.0 PT" />
      </head>
      <body suppressHydrationWarning>
        {children}
        <MagicMouse />
      </body>
    </html>
  );
}
