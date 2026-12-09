import type { Metadata } from "next";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { StoreHydrator } from "@/components/providers/StoreHydrator";
import { RequestProductButton } from "@/components/layout/RequestProductButton";
import { AnalyticsTracker } from "@/components/providers/AnalyticsTracker";
import { serverApiRequest } from "@/lib/server-api";
import type { CategorySummary } from "@/types/product";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { CartDrawerProvider } from "@/components/cart/CartDrawerProvider";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "https://www.zylixstore.online"),
  title: {
    default: "ZylixStore — Electronics. Better Living.",
    template: "%s | ZylixStore",
  },
  description:
    "ZylixStore is Nigeria's electronics store for televisions, audio, home and kitchen appliances, air conditioners, and power solutions. Powered by Durchex D.A.M Company LTD.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The menu's categories travel with the page itself, so the browser doesn't
  // have to make a separate request for them on every visit. They change
  // rarely, so a 10-minute cache is plenty; if the lookup fails the header
  // falls back to fetching them itself.
  const categoryResult = await serverApiRequest<{ categories: CategorySummary[] }>("/categories", {
    revalidate: 600,
    tags: ["categories"],
  });
  const menuCategories = (categoryResult?.categories ?? []).filter((c) => !c.parentId);

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col overflow-x-hidden pb-14 font-sans antialiased md:pb-0">
        <ThemeProvider>
          <StoreHydrator />
          <AnalyticsTracker />
          <SessionProvider>
            <CartDrawerProvider>
              <AnnouncementBar />
              <Header initialCategories={menuCategories} />
              <div className="flex-1">{children}</div>
              <Footer />
              <MobileTabBar />
              <RequestProductButton />
            </CartDrawerProvider>
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
