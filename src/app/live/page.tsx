import { ClientApp } from "@/components/ClientApp";
import { SeoContent } from "@/components/SeoContent";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("live");

// /live opens the app on that tab; the app keeps the path in step as you switch
export default function Page() {
  return (
    <>
      <SeoContent page="live" />
      <ClientApp />
    </>
  );
}
