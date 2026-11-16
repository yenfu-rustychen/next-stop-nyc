import type { Metadata } from "next";

// What search engines and AI assistants read about Next Stop NYC. The app itself renders client-only, so this copy is
// the page's server-rendered text (SeoContent), its metadata, its JSON-LD and llms.txt. Keep it true to the app.

export const SITE = "https://next-stop-nyc.vercel.app";
export const NAME = "Next Stop NYC";

export type PageKey = "home" | "3d" | "live" | "plan";

type Copy = { path: string; title: string; description: string; h1: string; intro: string; points: string[] };

export const PAGES: Record<PageKey, Copy> = {
  home: {
    path: "/",
    title: "Next Stop NYC: plan a day in New York, then go live",
    description:
      "A free NYC day planner and live guide. Build a day stop by stop, let it pick for you, follow subway, bus and ferry times live, check street cams, and explore all five boroughs in 3D.",
    h1: "Next Stop NYC: what should we do next in New York?",
    intro:
      "Next Stop NYC is a free web app for spending a day in New York City, whether you're visiting for the first time or have lived here all your life. It plans your day stop by stop, suggests what to do right now, and shows the subway, buses and ferries live, so the next stop is always easy.",
    points: [
      "Build my day: a whole day planned stop by stop, with the train or walk between each stop timed to the minute.",
      "Pick for me: one tap picks something to do nearby that's open now, filtered by mood (eat, coffee, shows, sports, art, outside, free).",
      "Live transit: real-time MTA subway arrivals, MTA buses you can follow on the map, and NYC Ferry boats, with service alerts.",
      "Live street cams: NYC DOT traffic cameras, so you can see the street before you go.",
      "On now: events, markets and shows happening near you right now.",
      "3D city: a toy-model New York with landmarks across Manhattan, Brooklyn, Queens, the Bronx and Staten Island, each with local tips and nearby places.",
    ],
  },
  "3d": {
    path: "/3d",
    title: "Explore New York in 3D: landmarks and local tips across five boroughs",
    description:
      "A toy-model 3D map of New York City. Fly to Times Square, the Empire State Building, the Brooklyn Bridge, the Bronx Zoo, Flushing and more, with local tips and nearby places for each.",
    h1: "Explore New York City in 3D",
    intro:
      "The 3D tab is a hand-built toy model of New York's five boroughs. Tap a borough, then a landmark, to fly there and get what it is, local tips, and the best places to eat, see and shop around it. The city changes with the time of day, the live weather and the holidays.",
    points: [
      "Manhattan: the Statue of Liberty, One World Trade, the High Line, the Empire State Building, Madison Square Garden, Times Square, Bryant Park and the Public Library, Grand Central, Chinatown, Central Park, Roosevelt Island and Harlem.",
      "Brooklyn: Williamsburg, the Brooklyn Bridge and DUMBO, Prospect Park, the Brooklyn Heights Promenade, Red Hook, Bushwick, the Brooklyn Museum and Coney Island.",
      "Queens: Gantry Plaza and the Pepsi sign, Citi Field, the Unisphere, Flushing, Astoria, Jackson Heights and Rockaway Beach.",
      "The Bronx: Yankee Stadium, the Bronx Zoo, the New York Botanical Garden, Arthur Avenue and City Island.",
      "Live touches: elevated 7 and 2/5 trains, ferries crossing the harbor, the Empire State lights at night, rain and snow from the live forecast.",
    ],
  },
  live: {
    path: "/live",
    title: "Live NYC subway, bus and ferry times, street cams and what's on now",
    description:
      "Real-time MTA subway arrivals and alerts, MTA buses and NYC Ferry boats on a live map, NYC DOT street cameras, events on now, and Pick for me: what to do in New York right now.",
    h1: "Live New York: trains, buses, ferries and what's on now",
    intro:
      "The LIVE tab shows New York as it is right now. See the trains near you and when they arrive, follow a bus or ferry route on the map, open a street camera before you head out, and let Pick for me choose something open nearby.",
    points: [
      "Subway: live MTA arrivals for every line, trains moving on the map, and service alerts.",
      "Buses: search any route (for example the M15 or Q44) and follow the buses live.",
      "Ferry: NYC Ferry routes and boats, including the East River and South Brooklyn routes.",
      "Street cams: tap a camera on the map to see the street live.",
      "Pick for me and On now: a nearby pick that's open now, by mood, and events happening right now.",
    ],
  },
  plan: {
    path: "/plan",
    title: "Build my day: a free NYC day planner, stop by stop",
    description:
      "Plan a day in New York City in seconds. Choose where you start, when, and your must-sees; Next Stop NYC builds the day stop by stop with the subway or walk between each stop timed.",
    h1: "Build my day: plan a day in New York City",
    intro:
      "Tell Next Stop where you're starting, the time you have, and anything you must see, and Build my day plans the rest: stops that are open when you arrive, meals at the right time, and the train or walk between each, timed to the minute. Change your mind and the plan changes with you.",
    points: [
      "Start anywhere: a station, an address, or where you're standing.",
      "Must-sees and timed events stay put; the rest of the day fits around them.",
      "Tweak it in words, like 'add something my kids would like', or make it cheaper, closer or more local.",
      "When you head out, the plan goes LIVE with real-time trains for each leg.",
    ],
  },
};

export const FAQ: { q: string; a: string }[] = [
  { q: "Is Next Stop NYC free?", a: "Yes. It's a free web app; open it in any browser and add it to your home screen. No account is needed." },
  { q: "How do I plan a day in New York City?", a: "Open the PLAN tab, set where you're starting and the hours you have, add any must-sees, and tap Build my day. It plans the stops and times the subway or walk between them." },
  { q: "Does it show live subway times?", a: "Yes. The LIVE tab shows real-time MTA subway arrivals and service alerts, and you can see trains moving on the map." },
  { q: "Can I track NYC buses and ferries?", a: "Yes. Search a bus route such as the M15 or Q44 to follow its buses live, or pick a NYC Ferry route to see the boats." },
  { q: "What does Pick for me do?", a: "It picks one thing to do near you that's open right now. Choose a mood first (eat, coffee, shows, sports, art) or let it surprise you." },
  { q: "Can I see street cameras?", a: "Yes. Turn on Cams in LIVE and tap one to see that New York street live, from NYC DOT traffic cameras." },
  { q: "Is it for tourists or locals?", a: "Both. Visitors use Build my day and the 3D city with local tips; New Yorkers use the live trains, Pick for me and what's on now." },
];

/** per-page metadata: title, description, canonical, Open Graph and Twitter (the images come from opengraph-image files) */
export function pageMetadata(key: PageKey): Metadata {
  const p = PAGES[key];
  return {
    title: p.title,
    description: p.description,
    alternates: { canonical: p.path },
    openGraph: { title: p.title, description: p.description, url: p.path, siteName: NAME, type: "website", locale: "en_US" },
    twitter: { card: "summary_large_image", title: p.title, description: p.description },
  };
}

/** JSON-LD: the web app, the site, and the FAQ */
export function jsonLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: NAME,
      url: SITE,
      description: PAGES.home.description,
      applicationCategory: "TravelApplication",
      operatingSystem: "Any (web browser, installable PWA)",
      browserRequirements: "Requires JavaScript",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      featureList: PAGES.home.points.map((x) => x.split(":")[0]),
      areaServed: { "@type": "City", name: "New York City" },
      image: `${SITE}/opengraph-image.jpg`,
    },
    { "@context": "https://schema.org", "@type": "WebSite", name: NAME, url: SITE },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
}
