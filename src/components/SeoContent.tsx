import { FAQ, PAGES, type PageKey } from "@/lib/seo";

/**
 * The page's text for crawlers, AI assistants and screen readers. The app renders client-only, so without this the
 * server HTML has no words in it. It's visually hidden (the app draws over the whole screen) but it describes exactly
 * what the app on this page does.
 */
export function SeoContent({ page }: { page: PageKey }) {
  const p = PAGES[page];
  const others = (Object.keys(PAGES) as PageKey[]).filter((k) => k !== page);
  return (
    <div className="sr-only">
      <h1>{p.h1}</h1>
      <p>{p.intro}</p>
      <ul>
        {p.points.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <h2>Questions</h2>
      <dl>
        {FAQ.map((f) => (
          <div key={f.q}>
            <dt>{f.q}</dt>
            <dd>{f.a}</dd>
          </div>
        ))}
      </dl>
      <nav aria-label="Sections">
        {others.map((k) => (
          <a key={k} href={PAGES[k].path}>
            {PAGES[k].h1}
          </a>
        ))}
      </nav>
    </div>
  );
}
