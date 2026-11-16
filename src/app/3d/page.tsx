import { ClientApp } from "@/components/ClientApp";
import { SeoContent } from "@/components/SeoContent";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("3d");

// /3d opens the app on that tab; the app keeps the path in step as you switch
export default function Page() {
  return (
    <>
      <SeoContent page="3d" />
      <ClientApp />
    </>
  );
}
