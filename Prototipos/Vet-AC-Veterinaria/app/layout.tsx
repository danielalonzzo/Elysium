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
    default: "AC.Veterinária – Clínica & Loja Veterinária | Av. das Cantarias, 52 Bragança",
    template: "%s | AC.Veterinária Bragança",
  },
  description:
    "AC.Veterinária (Acveterinária, Unipessoal Lda. · NIF 514 964 642) na Avenida das Cantarias, n.º 52, Loja V em Bragança. Clínica, cirurgia com/sem internamento, animais de companhia e produção, e loja de alimentos e medicamentos veterinários.",
  authors: [{ name: "Acveterinária, Unipessoal Lda." }],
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
  themeColor: "#8f2d38",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT" suppressHydrationWarning>
      <head>
        <meta name="app-version" content="ELYSIUM OS · AC.VETERINÁRIA 1.0 PT" />
      </head>
      <body suppressHydrationWarning>
        {children}
        <MagicMouse />
      </body>
    </html>
  );
}
