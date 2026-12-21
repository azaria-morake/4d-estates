import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { AboutChatClient } from "@/components/AboutChatClient";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "About 4D Estates — Ask Thenjiwe",
  description:
    "Don’t read our story. Just ask Thenjiwe what 4D Estates is building, how it works for buyers and realtors, and why it’s called 4D.",
};

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />
      <main className="flex-1">
        <AboutChatClient />
      </main>
      <Footer />
    </div>
  );
}
