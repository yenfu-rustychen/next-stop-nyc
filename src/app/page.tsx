import { ClientApp } from "@/components/ClientApp";
import { SeoContent } from "@/components/SeoContent";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("home");

export default function Page() {
  return (
    <>
      <SeoContent page="home" />
      <ClientApp />
    </>
  );
}
