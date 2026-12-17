import Gallery from "@/components/Gallery";
import { coverPackUrl } from "@/lib/art";
import { TEMPLATES } from "@/lib/cards";

export default function Home() {
  return (
    <>
      <link rel="preload" as="fetch" href={coverPackUrl(TEMPLATES[0].slug)}
        crossOrigin="anonymous" fetchPriority="high" />
      <Gallery />
    </>
  );
}
