import Gallery from "@/components/Gallery";
import { COVER_MANIFEST } from "@/lib/art";
import { INITIAL_FAN } from "@/lib/cards";

export default function Home() {
  return (
    <>
      {INITIAL_FAN.map(({ slug }, index) => {
        const maps = COVER_MANIFEST[slug].maps;
        if (!maps) return null;
        return [maps.base, maps.illustration, maps.foil, maps.height].map((href) => href && (
          <link key={href} rel="preload" as="image" href={href} crossOrigin="anonymous"
            fetchPriority={index === 0 && href === maps.base ? "high" : "low"} />
        ));
      })}
      <Gallery />
    </>
  );
}
