import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { DiscoverPlaceholder } from "@/components/DiscoverPlaceholder";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Discover Properties — 4D Estates",
  description:
    "The live property discovery layer is currently being prepared for our evaluation cohort. Talk to Thenjiwe or join early access.",
};

export default function DiscoverPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar />
      <main className="flex-1">
        <DiscoverPlaceholder />
      </main>
      <Footer />
    </div>
  );
}
