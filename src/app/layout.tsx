import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "4D Estates — Agentic Real Estate Powered by Thenjiwe",
  description:
    "The first three dimensions show you the house. The fourth dimension makes it yours. Describe the life, the light, and the neighborhood you want — Thenjiwe brings the home to you.",
  openGraph: {
    title: "4D Estates — Agentic Real Estate Powered by Thenjiwe",
    description:
      "Stop scrolling. Describe the life, the light, and the neighborhood you’re looking for in your own words.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${inter.variable} ${jetbrainsMono.variable} scroll-smooth`}
    >
      <body className="bg-canvas text-ink font-sans antialiased selection:bg-terracotta/20 selection:text-ink">
        {children}
      </body>
    </html>
  );
}
