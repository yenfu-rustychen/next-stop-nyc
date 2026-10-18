// Curated NYC places — the personality layer. Hours are approximate local-time
// windows (24h, close may exceed 24 for after-midnight); always worth a quick check.

export type Mood =
  | "food"
  | "coffee"
  | "art"
  | "outdoors"
  | "shopping"
  | "hidden"
  | "iconic"
  | "night"
  | "photo"
  | "kids"
  | "weird"
  | "architecture"
  | "film";

/** A film or TV appearance — the "as seen in" layer. */
export type Screen = { title: string; year: string; kind: "film" | "tv"; scene: string };

export type Place = {
  id: string;
  name: string;
  hood: string;
  lat: number;
  lon: number;
  moods: Mood[];
  /** 0 free · 1 $ · 2 $$ · 3 $$$ */
  price: 0 | 1 | 2 | 3;
  indoor: boolean;
  /** typical visit length, minutes */
  mins: number;
  /** approx open window [open, close] in hours; omitted = always open */
  hours?: [number, number];
  /** days closed, 0 = Sunday */
  closed?: number[];
  blurb: string;
  tip: string;
  /** film / TV appearances at or of this spot */
  screen?: Screen[];
};

export const MOODS: { id: Mood; label: string; emoji: string }[] = [
  { id: "food", label: "Food", emoji: "🍜" },
  { id: "coffee", label: "Coffee", emoji: "☕" },
  { id: "art", label: "Art", emoji: "🎨" },
  { id: "outdoors", label: "Parks", emoji: "🌳" },
  { id: "architecture", label: "Architecture", emoji: "🏛" },
  { id: "shopping", label: "Shop", emoji: "🛍" },
  { id: "hidden", label: "Hidden NYC", emoji: "🗝" },
  { id: "iconic", label: "Iconic", emoji: "🗽" },
  { id: "photo", label: "Photo", emoji: "📸" },
  { id: "night", label: "Nightlife", emoji: "🌃" },
  { id: "kids", label: "Kids", emoji: "🧸" },
  { id: "weird", label: "Weird", emoji: "🌀" },
  { id: "film", label: "Film & TV", emoji: "🎬" },
];

export const PLACES: Place[] = [
  // ── Lower East Side / Chinatown / East Village
  { id: "katz", name: "Katz's Delicatessen", hood: "Lower East Side", lat: 40.7223, lon: -73.9874, moods: ["food", "iconic", "film"], price: 2, indoor: true, mins: 45, hours: [8, 23],
    blurb: "Pastrami piled absurdly high since 1888.", tip: "Hold on to your ticket. Tip the cutter a couple bucks and he'll hand you a taste while he slices.", screen: [{ title: "When Harry Met Sally…", year: "1989", kind: "film", scene: "Sally's famous diner scene — “I'll have what she's having.” A sign hangs over the table." }] },
  { id: "russ", name: "Russ & Daughters", hood: "Lower East Side", lat: 40.7226, lon: -73.9882, moods: ["food"], price: 2, indoor: true, mins: 30, hours: [8, 18],
    blurb: "Appetizing shop: lox, bagels, smoked fish, since 1914.", tip: "Take a number, order a Classic on an everything bagel, and eat it on a bench in Sara D. Roosevelt Park." },
  { id: "tenement", name: "Tenement Museum", hood: "Lower East Side", lat: 40.7187, lon: -73.9900, moods: ["architecture", "hidden", "art"], price: 2, indoor: true, mins: 75, hours: [10, 18],
    blurb: "Walk through real immigrant apartments, preserved.", tip: "Tours sell out — the shop on Orchard St is worth browsing even if you don't get in." },
  { id: "economy-candy", name: "Economy Candy", hood: "Lower East Side", lat: 40.7200, lon: -73.9877, moods: ["kids", "weird", "shopping"], price: 1, indoor: true, mins: 20, hours: [10, 18],
    blurb: "A floor-to-ceiling candy cave since 1937.", tip: "Find the candy you forgot existed. The halvah wall is the deep cut." },
  { id: "doyers", name: "Doyers Street", hood: "Chinatown", lat: 40.7143, lon: -73.9982, moods: ["photo", "hidden"], price: 0, indoor: false, mins: 15,
    blurb: "A crooked little street with a wild history.", tip: "The sharp bend was once called the Bloody Angle. Stand at the curve for the shot." },
  { id: "nomwah", name: "Nom Wah Tea Parlor", hood: "Chinatown", lat: 40.7144, lon: -73.9983, moods: ["food", "iconic"], price: 1, indoor: true, mins: 45, hours: [10.5, 21],
    blurb: "NYC's oldest dim sum parlor, on Doyers St since 1920.", tip: "Order the original egg roll and shrimp & snow pea leaf dumplings. Expect a short wait at noon." },
  { id: "columbus-park", name: "Columbus Park", hood: "Chinatown", lat: 40.7155, lon: -73.9997, moods: ["outdoors", "hidden"], price: 0, indoor: false, mins: 20, hours: [7, 22],
    blurb: "Chinatown's living room.", tip: "Mornings and early afternoons, watch the Chinese chess and card games under the pavilion." },
  { id: "ciaf", name: "Chinatown Ice Cream Factory", hood: "Chinatown", lat: 40.7144, lon: -73.9984, moods: ["food", "kids"], price: 1, indoor: true, mins: 15, hours: [11, 22],
    blurb: "Black sesame, lychee, durian — since 1978.", tip: "Get the almond cookie or black sesame. Durian only if you're brave." },
  { id: "mcsorleys", name: "McSorley's Old Ale House", hood: "East Village", lat: 40.7287, lon: -73.9897, moods: ["night", "iconic"], price: 1, indoor: true, mins: 45, hours: [11, 25],
    blurb: "Sawdust floors, two beers: light or dark.", tip: "They come in pairs. Don't ask for a menu." },
  { id: "veselka", name: "Veselka", hood: "East Village", lat: 40.7290, lon: -73.9873, moods: ["food"], price: 1, indoor: true, mins: 40, hours: [8, 23],
    blurb: "Ukrainian diner, pierogi central since 1954.", tip: "Mixed pierogi plate, boiled not fried, and a bowl of borscht." },
  { id: "tompkins", name: "Tompkins Square Park", hood: "East Village", lat: 40.7265, lon: -73.9817, moods: ["outdoors", "weird"], price: 0, indoor: false, mins: 25, hours: [6, 24],
    blurb: "The East Village's backyard.", tip: "Check the dog run — on weekends it's the best free show in the neighborhood." },

  // ── Village / SoHo / downtown
  { id: "washsq", name: "Washington Square Park", hood: "Greenwich Village", lat: 40.7308, lon: -73.9973, moods: ["outdoors", "iconic", "photo", "film"], price: 0, indoor: false, mins: 30,
    blurb: "Arch, fountain, chess hustlers, piano guy.", tip: "Sit on the fountain's edge and just watch. Chess players in the SW corner will play you for $5.", screen: [{ title: "When Harry Met Sally…", year: "1989", kind: "film", scene: "Harry and Sally's road trip ends here, under the arch." }] },
  { id: "joes", name: "Joe's Pizza (Carmine St)", hood: "Greenwich Village", lat: 40.7305, lon: -74.0021, moods: ["food", "iconic"], price: 1, indoor: true, mins: 15, hours: [10, 28],
    blurb: "The textbook New York slice.", tip: "Plain slice, fold it, eat standing on the sidewalk. That's the whole ritual." },
  { id: "reggio", name: "Caffe Reggio", hood: "Greenwich Village", lat: 40.7302, lon: -74.0006, moods: ["coffee", "hidden"], price: 1, indoor: true, mins: 35, hours: [9, 26],
    blurb: "Claims the first cappuccino in America, 1927.", tip: "Look for the 1902 espresso machine and the Renaissance-era paintings on the walls." },
  { id: "comedy-cellar", name: "Comedy Cellar", hood: "Greenwich Village", lat: 40.7302, lon: -74.0006, moods: ["night"], price: 2, indoor: true, mins: 100, hours: [19, 26],
    blurb: "Where big-name comics drop in unannounced.", tip: "Book online the day before. Lineups are surprise-heavy — that's the point." },
  { id: "vanguard", name: "Village Vanguard", hood: "West Village", lat: 40.7360, lon: -74.0017, moods: ["night", "iconic"], price: 2, indoor: true, mins: 90, hours: [19.5, 25],
    blurb: "Jazz basement since 1935.", tip: "The late set is looser and easier to get into. No talking during solos." },
  { id: "smalls", name: "Smalls Jazz Club", hood: "West Village", lat: 40.7344, lon: -74.0027, moods: ["night", "hidden"], price: 2, indoor: true, mins: 90, hours: [19, 28],
    blurb: "Tiny basement, jazz until very late.", tip: "After midnight the jam sessions start and the cover gets you a front-row seat to the scene." },
  { id: "strand", name: "The Strand", hood: "Union Square", lat: 40.7333, lon: -73.9908, moods: ["shopping", "hidden"], price: 1, indoor: true, mins: 40, hours: [10, 20],
    blurb: "18 miles of books.", tip: "Start at the $2 carts outside. The rare book room upstairs is free to browse." },
  { id: "greenmarket", name: "Union Square Greenmarket", hood: "Union Square", lat: 40.7369, lon: -73.9904, moods: ["food", "outdoors"], price: 1, indoor: false, mins: 30, hours: [8, 18], closed: [0, 2, 4],
    blurb: "Farmers market four days a week.", tip: "Apple cider donuts in fall. Then sit on the steps and people-watch." },
  { id: "housing-works", name: "Housing Works Bookstore Cafe", hood: "SoHo", lat: 40.7247, lon: -73.9965, moods: ["coffee", "shopping", "hidden"], price: 1, indoor: true, mins: 40, hours: [10, 20],
    blurb: "A gorgeous used-book store with a café, all for charity.", tip: "Grab a coffee and a balcony seat. Feels like a library in a movie." },
  { id: "mmuseumm", name: "Mmuseumm", hood: "Tribeca", lat: 40.7178, lon: -74.0024, moods: ["weird", "hidden", "art"], price: 1, indoor: true, mins: 20, hours: [12, 18], closed: [1, 2, 3],
    blurb: "A museum in a freight elevator, in an alley.", tip: "Even when closed, the window displays in Cortlandt Alley are worth the detour." },
  { id: "bk-bridge", name: "Brooklyn Bridge Walk", hood: "Civic Center", lat: 40.7123, lon: -74.0042, moods: ["architecture", "iconic", "photo", "outdoors", "film"], price: 0, indoor: false, mins: 40,
    blurb: "The walk everyone should do once.", tip: "Walk Manhattan → Brooklyn so the skyline is behind you only when you turn around for the photo. Go early or near sunset.", screen: [{ title: "Sex and the City", year: "1998–2004", kind: "tv", scene: "Miranda and Steve agree to meet in the middle of the bridge." }] },
  { id: "ferry", name: "Staten Island Ferry", hood: "Financial District", lat: 40.7013, lon: -74.0130, moods: ["iconic", "photo", "kids"], price: 0, indoor: false, mins: 60,
    blurb: "The best free Statue of Liberty view.", tip: "Stand on the right side going out. Ride back on the same boat cycle if you don't want to explore Staten Island." },
  { id: "elevated-acre", name: "The Elevated Acre", hood: "Financial District", lat: 40.7034, lon: -74.0107, moods: ["hidden", "outdoors"], price: 0, indoor: false, mins: 20, hours: [8, 20],
    blurb: "A secret park up an escalator on Water St.", tip: "Ride the escalator next to 55 Water St. Most New Yorkers have never been up here." },
  { id: "911", name: "9/11 Memorial", hood: "Financial District", lat: 40.7115, lon: -74.0134, moods: ["iconic"], price: 0, indoor: false, mins: 30,
    blurb: "Two reflecting pools in the footprints of the towers.", tip: "The memorial plaza is free. The white rose marks a victim's birthday that day." },

  // ── Chelsea / Meatpacking / Flatiron
  { id: "highline", name: "The High Line", hood: "Chelsea", lat: 40.7398, lon: -74.0080, moods: ["outdoors", "photo", "art"], price: 0, indoor: false, mins: 45, hours: [7, 22],
    blurb: "A park on an old elevated rail line.", tip: "Start at Gansevoort and walk north. Weekday mornings are calm; weekend afternoons are a crowd." },
  { id: "little-island", name: "Little Island", hood: "Meatpacking", lat: 40.7420, lon: -74.0103, moods: ["architecture", "outdoors", "photo", "kids"], price: 0, indoor: false, mins: 30, hours: [6, 25],
    blurb: "A park floating on tulip-shaped pillars.", tip: "Climb to the southwest overlook for sunset over the Hudson." },
  { id: "whitney", name: "Whitney Museum", hood: "Meatpacking", lat: 40.7396, lon: -74.0089, moods: ["art"], price: 3, indoor: true, mins: 90, hours: [10.5, 18], closed: [2],
    blurb: "American art with killer terraces.", tip: "Go straight up and work your way down by the outdoor stairs — views at every level." },
  { id: "chelsea-market", name: "Chelsea Market", hood: "Chelsea", lat: 40.7424, lon: -74.0061, moods: ["food", "shopping"], price: 2, indoor: true, mins: 45, hours: [7, 21],
    blurb: "Food hall inside the old Nabisco factory.", tip: "Los Tacos No. 1 adobada taco is the move. Rainy-day savior." },
  { id: "chelsea-galleries", name: "Chelsea Galleries (W 24th St)", hood: "Chelsea", lat: 40.7488, lon: -74.0057, moods: ["art", "hidden"], price: 0, indoor: true, mins: 60, hours: [10, 18], closed: [0, 1],
    blurb: "Blue-chip contemporary art, totally free.", tip: "Just walk in. W 24th between 10th & 11th is the densest block — Gagosian, David Zwirner nearby." },
  { id: "madsq", name: "Madison Square Park", hood: "Flatiron", lat: 40.7420, lon: -73.9877, moods: ["architecture", "outdoors", "photo", "iconic", "film"], price: 0, indoor: false, mins: 25, hours: [6, 23],
    blurb: "Flatiron Building on one side, Empire State on the other.", tip: "Skip the Empire State line — the free view from the park's north end is great. The original Shake Shack is here.", screen: [{ title: "Spider-Man", year: "2002", kind: "film", scene: "The Flatiron Building plays the Daily Bugle." }] },
  { id: "ktown", name: "Koreatown (W 32nd St)", hood: "Koreatown", lat: 40.7476, lon: -73.9867, moods: ["food", "night"], price: 2, indoor: true, mins: 60, hours: [11, 27],
    blurb: "One block, open past 2 AM.", tip: "Korean BBQ upstairs, karaoke above that. Look up — the best spots are on upper floors." },
  { id: "morgan", name: "The Morgan Library", hood: "Murray Hill", lat: 40.7493, lon: -73.9814, moods: ["architecture", "art", "hidden"], price: 2, indoor: true, mins: 60, hours: [10.5, 17], closed: [1],
    blurb: "J.P. Morgan's three-story private library.", tip: "Go for the East Room — floor-to-ceiling books and a painted ceiling that'll stop you." },

  // ── Midtown
  { id: "grand-central", name: "Grand Central Terminal", hood: "Midtown", lat: 40.7527, lon: -73.9772, moods: ["architecture", "iconic", "photo", "hidden", "film"], price: 0, indoor: true, mins: 25,
    blurb: "The most beautiful room in New York.", tip: "Find the Whispering Gallery by the Oyster Bar — stand in opposite corners and whisper into the wall.", screen: [{ title: "North by Northwest", year: "1959", kind: "film", scene: "Cary Grant dodges the police through the concourse." }] },
  { id: "bryant", name: "Bryant Park + NYPL", hood: "Midtown", lat: 40.7536, lon: -73.9832, moods: ["architecture", "outdoors", "iconic", "film"], price: 0, indoor: false, mins: 30, hours: [7, 22],
    blurb: "Midtown's lawn, beside the lion-guarded library.", tip: "Pop into the library's Rose Main Reading Room on the third floor — free, and breathtaking.", screen: [{ title: "Ghostbusters", year: "1984", kind: "film", scene: "The opening ghost sighting in the library stacks — the lions out front are in the shot." }] },
  { id: "times-sq", name: "Times Square", hood: "Midtown", lat: 40.7580, lon: -73.9855, moods: ["iconic", "photo", "night", "film"], price: 0, indoor: false, mins: 15,
    blurb: "You'll want to see it once.", tip: "Go at night, sit on the red steps for ten minutes, then leave. That's the correct dose.", screen: [{ title: "Vanilla Sky", year: "2001", kind: "film", scene: "Tom Cruise runs through a completely empty Times Square." }] },
  { id: "moma", name: "MoMA", hood: "Midtown", lat: 40.7614, lon: -73.9776, moods: ["art", "iconic"], price: 3, indoor: true, mins: 120, hours: [10.5, 17.5],
    blurb: "Starry Night, Warhol, and a great sculpture garden.", tip: "Start on the 5th floor and work down. The sculpture garden is a calm reset." },
  { id: "rooseveltt", name: "Roosevelt Island Tram", hood: "Upper East Side", lat: 40.7612, lon: -73.9641, moods: ["photo", "weird", "kids"], price: 1, indoor: false, mins: 30, hours: [6, 26],
    blurb: "An aerial tram over the East River for a subway fare.", tip: "Same price as a subway ride. Stand at the downtown-facing window for the skyline." },
  { id: "four-freedoms", name: "Four Freedoms Park", hood: "Roosevelt Island", lat: 40.7503, lon: -73.9614, moods: ["architecture", "outdoors", "hidden", "photo"], price: 0, indoor: false, mins: 30, hours: [9, 17], closed: [2],
    blurb: "A quiet granite memorial at the island's tip.", tip: "Walk all the way to the end — it's just you, the river and the UN." },

  // ── Upper East / West, Central Park
  { id: "met", name: "The Met", hood: "Upper East Side", lat: 40.7794, lon: -73.9632, moods: ["art", "iconic", "film"], price: 2, indoor: true, mins: 120, hours: [10, 17],
    blurb: "5,000 years of art. Pick a wing, not the whole thing.", tip: "The Temple of Dendur at golden hour, then the roof garden (seasonal) for the park view.", screen: [{ title: "Gossip Girl", year: "2007–12", kind: "tv", scene: "Blair holds court eating lunch on the Met steps." }] },
  { id: "bethesda", name: "Bethesda Terrace", hood: "Central Park", lat: 40.7740, lon: -73.9711, moods: ["architecture", "outdoors", "photo", "iconic", "film"], price: 0, indoor: false, mins: 30,
    blurb: "The heart of Central Park.", tip: "Look up at the tiled ceiling of the arcade below the stairs — and listen for the buskers' acoustics.", screen: [{ title: "Enchanted", year: "2007", kind: "film", scene: "The big “That's How You Know” number around the fountain." }] },
  { id: "amnh", name: "Natural History Museum", hood: "Upper West Side", lat: 40.7813, lon: -73.9740, moods: ["kids", "iconic", "film"], price: 2, indoor: true, mins: 120, hours: [10, 17.5],
    blurb: "Dinosaurs, a blue whale, and the planetarium.", tip: "Go straight to the 4th floor fossil halls first, before the crowds find them.", screen: [{ title: "Night at the Museum", year: "2006", kind: "film", scene: "The museum where the exhibits come alive (interiors were built on a set)." }] },
  { id: "bemelmans", name: "Bemelmans Bar", hood: "Upper East Side", lat: 40.7744, lon: -73.9637, moods: ["night", "hidden"], price: 3, indoor: true, mins: 60, hours: [12, 24.5],
    blurb: "Gold-leaf ceiling, murals by the Madeline illustrator.", tip: "Arrive before 5 or expect a line. Live piano in the evenings." },
  { id: "hungarian", name: "Hungarian Pastry Shop", hood: "Morningside Heights", lat: 40.8044, lon: -73.9632, moods: ["architecture", "coffee", "hidden"], price: 1, indoor: true, mins: 40, hours: [8, 23],
    blurb: "Columbia's dim, beloved study café.", tip: "Sit outside facing St. John the Divine — then go inside the cathedral; it's huge." },

  // ── Harlem / Uptown
  { id: "apollo", name: "Apollo Theater", hood: "Harlem", lat: 40.8100, lon: -73.9500, moods: ["iconic", "night"], price: 2, indoor: true, mins: 120, hours: [19, 23],
    blurb: "Amateur Night has launched legends since 1934.", tip: "Wednesday Amateur Night is pure energy — the crowd decides who gets booed off." },
  { id: "sylvias", name: "Sylvia's", hood: "Harlem", lat: 40.8085, lon: -73.9446, moods: ["food", "iconic"], price: 2, indoor: true, mins: 60, hours: [11, 21],
    blurb: "The Queen of Soul Food.", tip: "Sunday gospel brunch is the full experience; fried chicken and waffles any day." },
  { id: "cloisters", name: "The Met Cloisters", hood: "Fort Tryon Park", lat: 40.8649, lon: -73.9319, moods: ["architecture", "art", "hidden", "outdoors"], price: 2, indoor: true, mins: 90, hours: [10, 17],
    blurb: "A medieval monastery, reassembled on a hill.", tip: "Ride the A to 190 St and walk through Fort Tryon Park. The unicorn tapestries are the treasure." },

  // ── Brooklyn
  { id: "dumbo", name: "DUMBO (Washington St)", hood: "DUMBO", lat: 40.7033, lon: -73.9897, moods: ["architecture", "photo", "iconic", "film"], price: 0, indoor: false, mins: 20,
    blurb: "The Manhattan Bridge framed by cobblestones.", tip: "Stand at Washington & Water St. Early morning beats the influencer crowd.", screen: [{ title: "Once Upon a Time in America", year: "1984", kind: "film", scene: "The poster shot — Washington St framing the Manhattan Bridge." }] },
  { id: "pier1", name: "Brooklyn Bridge Park", hood: "Brooklyn Heights", lat: 40.7020, lon: -73.9965, moods: ["outdoors", "photo", "kids"], price: 0, indoor: false, mins: 45, hours: [6, 25],
    blurb: "Waterfront lawns facing the skyline.", tip: "Pier 1's granite steps at sunset are the best seat in Brooklyn." },
  { id: "janes", name: "Jane's Carousel", hood: "DUMBO", lat: 40.7046, lon: -73.9917, moods: ["kids", "photo"], price: 1, indoor: false, mins: 20, hours: [11, 18], closed: [2],
    blurb: "A 1922 carousel in a glass box on the river.", tip: "It's $3 a ride, and the skyline spins past behind you." },
  { id: "julianas", name: "Juliana's Pizza", hood: "DUMBO", lat: 40.7026, lon: -73.9934, moods: ["food"], price: 2, indoor: true, mins: 60, hours: [11.5, 22],
    blurb: "Coal-oven pies from pizza royalty.", tip: "Most people line up at Grimaldi's next door. Juliana's is the one locals pick." },
  { id: "domino", name: "Domino Park", hood: "Williamsburg", lat: 40.7143, lon: -73.9686, moods: ["architecture", "outdoors", "photo", "kids"], price: 0, indoor: false, mins: 30, hours: [6, 23],
    blurb: "A waterfront park built from a sugar refinery.", tip: "Tacocina in the park + the elevated catwalk at golden hour." },
  { id: "devocion", name: "Devoción", hood: "Williamsburg", lat: 40.7164, lon: -73.9643, moods: ["coffee"], price: 1, indoor: true, mins: 30, hours: [7, 19],
    blurb: "Colombian coffee under a giant skylight.", tip: "The skylit back room with the living wall is the reason to come." },
  { id: "bk-brewery", name: "Brooklyn Brewery", hood: "Williamsburg", lat: 40.7217, lon: -73.9573, moods: ["night"], price: 2, indoor: true, mins: 60, hours: [17, 23],
    blurb: "The tasting room that put Brooklyn beer on the map.", tip: "Bring friends — long tables, board games, and food trucks outside." },
  { id: "luger", name: "Peter Luger", hood: "Williamsburg", lat: 40.7099, lon: -73.9625, moods: ["food", "iconic"], price: 3, indoor: true, mins: 90, hours: [11.75, 21.75],
    blurb: "Old-school steakhouse since 1887.", tip: "The lunch burger is the insider move, way cheaper than the porterhouse." },
  { id: "bushwick", name: "Bushwick Collective", hood: "Bushwick", lat: 40.7076, lon: -73.9221, moods: ["art", "photo", "weird"], price: 0, indoor: false, mins: 45,
    blurb: "Blocks of massive, ever-changing murals.", tip: "Start at Troutman & St Nicholas and wander — the walls change every year." },
  { id: "house-of-yes", name: "House of Yes", hood: "Bushwick", lat: 40.7069, lon: -73.9235, moods: ["night", "weird"], price: 2, indoor: true, mins: 180, hours: [21, 28],
    blurb: "Aerialists, costumes and dancing until 4.", tip: "Check the theme night before you go and dress for it — they mean it." },
  { id: "brooklyn-museum", name: "Brooklyn Museum", hood: "Prospect Heights", lat: 40.6712, lon: -73.9636, moods: ["art"], price: 2, indoor: true, mins: 90, hours: [11, 18], closed: [1, 2],
    blurb: "Huge collection, way fewer crowds than the Met.", tip: "Judy Chicago's The Dinner Party on the 4th floor is unforgettable." },
  { id: "bbg", name: "Brooklyn Botanic Garden", hood: "Prospect Heights", lat: 40.6694, lon: -73.9624, moods: ["outdoors", "photo"], price: 2, indoor: false, mins: 75, hours: [10, 18], closed: [1],
    blurb: "52 acres, a Japanese hill-and-pond garden.", tip: "Cherry Esplanade in spring; the Japanese garden any time of year." },
  { id: "prospect", name: "Prospect Park", hood: "Park Slope", lat: 40.6602, lon: -73.9690, moods: ["outdoors", "kids"], price: 0, indoor: false, mins: 60, hours: [5, 25],
    blurb: "Olmsted's favorite — he made it after Central Park.", tip: "The Long Meadow on a sunny weekend is peak Brooklyn." },
  { id: "greenwood", name: "Green-Wood Cemetery", hood: "Greenwood Heights", lat: 40.6582, lon: -73.9945, moods: ["architecture", "hidden", "outdoors", "weird"], price: 0, indoor: false, mins: 60, hours: [7, 19],
    blurb: "Victorian cemetery, rolling hills, wild parrots.", tip: "Climb Battle Hill for a Statue of Liberty view. Look for the monk parakeets nesting on the gate." },
  { id: "fort-greene", name: "Fort Greene Park", hood: "Fort Greene", lat: 40.6914, lon: -73.9757, moods: ["outdoors"], price: 0, indoor: false, mins: 30,
    blurb: "A hilltop park with a monument to prison-ship martyrs.", tip: "Saturday mornings there's a greenmarket on the edge of the park." },
  { id: "sunset-park", name: "Sunset Park", hood: "Sunset Park", lat: 40.6475, lon: -74.0042, moods: ["photo", "outdoors", "hidden"], price: 0, indoor: false, mins: 30,
    blurb: "The hill with the skyline postcard nobody else has.", tip: "Then walk down to 8th Ave for Brooklyn's Chinatown — dumplings for a few bucks." },
  { id: "coney", name: "Coney Island Boardwalk", hood: "Coney Island", lat: 40.5743, lon: -73.9787, moods: ["outdoors", "kids", "weird", "iconic", "film"], price: 1, indoor: false, mins: 120,
    blurb: "Boardwalk, Cyclone, Wonder Wheel, ocean.", tip: "Ride to the end of the line. Nathan's hot dog, a walk on the beach, Wonder Wheel at dusk.", screen: [{ title: "The Warriors", year: "1979", kind: "film", scene: "The gang's long night is all about getting back to Coney Island." }] },

  // ── Queens
  { id: "ps1", name: "MoMA PS1", hood: "Long Island City", lat: 40.7455, lon: -73.9471, moods: ["art", "weird"], price: 2, indoor: true, mins: 75, hours: [12, 18], closed: [2, 3],
    blurb: "Experimental art in an old public school.", tip: "Find James Turrell's Meeting — a skyspace room where the ceiling opens to the sky." },
  { id: "gantry", name: "Gantry Plaza State Park", hood: "Long Island City", lat: 40.7454, lon: -73.9584, moods: ["photo", "outdoors"], price: 0, indoor: false, mins: 30,
    blurb: "Head-on Midtown skyline view across the river.", tip: "The Pepsi-Cola sign and the UN in one frame. Sunset here is unbeatable." },
  { id: "bohemian", name: "Bohemian Hall & Beer Garden", hood: "Astoria", lat: 40.7728, lon: -73.9154, moods: ["night", "outdoors"], price: 2, indoor: false, mins: 75, hours: [17, 24],
    blurb: "NYC's oldest beer garden, since 1910.", tip: "Pitchers and picnic tables under the trees. Best on a warm evening." },
  { id: "momi", name: "Museum of the Moving Image", hood: "Astoria", lat: 40.7563, lon: -73.9238, moods: ["kids", "art", "weird"], price: 2, indoor: true, mins: 90, hours: [10.5, 17], closed: [1, 2],
    blurb: "Film, TV and video games — hands-on.", tip: "Dub your voice into a movie scene in the interactive section. The Jim Henson exhibit is a gem." },
  { id: "jackson-heights", name: "Jackson Heights Food Crawl", hood: "Jackson Heights", lat: 40.7473, lon: -73.8913, moods: ["food", "hidden"], price: 1, indoor: false, mins: 75,
    blurb: "Himalayan momos, Colombian bakeries, Indian sweets.", tip: "Look for the momo spots hidden behind phone stores on 74th & Roosevelt." },
  { id: "flushing", name: "Flushing Food Courts", hood: "Flushing", lat: 40.7590, lon: -73.8313, moods: ["food", "hidden"], price: 1, indoor: true, mins: 60, hours: [10, 21],
    blurb: "Basement food courts of regional Chinese cooking.", tip: "New World Mall's lower level — hand-pulled noodles, Sichuan, and Taiwanese snacks, all cheap." },
  { id: "panorama", name: "Queens Museum Panorama", hood: "Flushing Meadows", lat: 40.7458, lon: -73.8467, moods: ["weird", "kids", "art"], price: 1, indoor: true, mins: 60, hours: [11, 17], closed: [1, 2],
    blurb: "A 9,000-sq-ft scale model of every building in NYC.", tip: "Walk around the edge and find your hotel. Then see the Unisphere outside." },

  // ── Bronx
  { id: "arthur", name: "Arthur Avenue", hood: "Belmont", lat: 40.8549, lon: -73.8882, moods: ["food", "hidden"], price: 2, indoor: true, mins: 75, hours: [9, 19], closed: [0],
    blurb: "The real Little Italy.", tip: "Arthur Avenue Retail Market for a sandwich, Madonia's for cannoli. Skip Mulberry St." },
  { id: "yankee", name: "Yankee Stadium", hood: "Concourse", lat: 40.8296, lon: -73.9262, moods: ["iconic", "kids"], price: 2, indoor: false, mins: 180,
    blurb: "The Bronx Bombers' home.", tip: "Even without a game, Monument Park tours run some days. Grab a bleacher seat for the Bleacher Creatures' roll call." },
  // ── Film & TV scene spots
  { id: "gb-firehouse", name: "Ghostbusters Firehouse", hood: "Tribeca", lat: 40.71971, lon: -74.00661, moods: ["photo", "iconic", "film"], price: 0, indoor: false, mins: 15,
    blurb: "Hook & Ladder 8 — the Ghostbusters' HQ, and still a working firehouse.", tip: "It's an active FDNY station: photos from across the street, and look for the Ghostbusters sign the crew keeps by the door.",
    screen: [{ title: "Ghostbusters", year: "1984", kind: "film", scene: "The team's headquarters — the Ecto-1 rolls out of this door." }] },
  { id: "friends-building", name: "The Friends Building", hood: "West Village", lat: 40.73235, lon: -74.00521, moods: ["photo", "film"], price: 0, indoor: false, mins: 15,
    blurb: "The corner at Bedford & Grove from the show's establishing shots.", tip: "People live here — snap it from the opposite corner. The restaurant on the ground floor is a real one.",
    screen: [{ title: "Friends", year: "1994–2004", kind: "tv", scene: "The exterior shot of Monica and Rachel's building." }] },
  { id: "carrie-stoop", name: "Carrie's Stoop (66 Perry St)", hood: "West Village", lat: 40.73548, lon: -74.00384, moods: ["photo", "film"], price: 0, indoor: false, mins: 10,
    blurb: "The brownstone steps Carrie sat on in nearly every season.", tip: "It's a private home with a chain across the steps — take your photo from the sidewalk, then grab a cupcake on Bleecker.",
    screen: [{ title: "Sex and the City", year: "1998–2004", kind: "tv", scene: "Carrie Bradshaw's apartment stoop." }] },
  { id: "toms", name: "Tom's Restaurant", hood: "Morningside Heights", lat: 40.80545, lon: -73.96547, moods: ["food", "iconic", "film"], price: 1, indoor: true, mins: 40, hours: [7, 22],
    blurb: "The diner whose sign you saw before every Seinfeld scene at Monk's.", tip: "It's a real, cheap Columbia diner — get a milkshake and a booth. Suzanne Vega's song is about it too.",
    screen: [{ title: "Seinfeld", year: "1989–98", kind: "tv", scene: "The exterior of Monk's Café, where the gang hangs out." }] },
  { id: "joker-stairs", name: "The Joker Stairs", hood: "Highbridge, Bronx", lat: 40.83652, lon: -73.92022, moods: ["photo", "weird", "film"], price: 0, indoor: false, mins: 15,
    blurb: "A public step street that became a movie landmark overnight.", tip: "This is a neighborhood staircase people actually use — keep the stairs clear and keep it quick.",
    screen: [{ title: "Joker", year: "2019", kind: "film", scene: "Arthur Fleck's dance down the stairs." }] },
  { id: "tiffany", name: "Tiffany & Co. (Fifth Ave)", hood: "Midtown", lat: 40.76265, lon: -73.97384, moods: ["shopping", "iconic", "film"], price: 3, indoor: true, mins: 30, hours: [10, 19],
    blurb: "The flagship window Holly Golightly ate breakfast in front of.", tip: "Come early with a coffee and pastry for the photo; the Blue Box Café upstairs needs a reservation.",
    screen: [{ title: "Breakfast at Tiffany's", year: "1961", kind: "film", scene: "Audrey Hepburn's opening breakfast at the window." }] },
  { id: "plaza", name: "The Plaza Hotel", hood: "Midtown", lat: 40.76456, lon: -73.97422, moods: ["iconic", "kids", "film"], price: 2, indoor: true, mins: 30, hours: [8, 22],
    blurb: "The château on Central Park South that's been in a hundred movies.", tip: "Walk the lobby and the food hall downstairs — then cross to the Pulitzer Fountain for the classic shot.",
    screen: [{ title: "Home Alone 2: Lost in New York", year: "1992", kind: "film", scene: "Kevin checks into the Plaza on his dad's credit card." }, { title: "North by Northwest", year: "1959", kind: "film", scene: "Roger Thornhill is kidnapped from the Oak Bar." }] },
  { id: "rock-rink", name: "Rockefeller Center Rink", hood: "Midtown", lat: 40.75874, lon: -73.97870, moods: ["iconic", "kids", "photo", "film"], price: 2, indoor: false, mins: 30,
    blurb: "The sunken rink under Prometheus and 30 Rock.", tip: "Skating is pricey and timed — book ahead, or just watch from the railing above for free.",
    screen: [{ title: "Elf", year: "2003", kind: "film", scene: "Buddy skates the rink with Jovie." }, { title: "30 Rock", year: "2006–13", kind: "tv", scene: "The show's home base looms right above." }] },
  { id: "dtrt-way", name: "Do the Right Thing Way", hood: "Bedford-Stuyvesant", lat: 40.68870, lon: -73.93358, moods: ["hidden", "film"], price: 0, indoor: false, mins: 20,
    blurb: "The Bed-Stuy block where Spike Lee shot the whole film.", tip: "Look for the street sign co-naming Stuyvesant Ave — it's a residential block, so be a good guest.",
    screen: [{ title: "Do the Right Thing", year: "1989", kind: "film", scene: "The entire hottest-day-of-the-summer story happens on this block." }] },
  { id: "spook-central", name: "55 Central Park West", hood: "Upper West Side", lat: 40.77245, lon: -73.97906, moods: ["architecture", "photo", "film"], price: 0, indoor: false, mins: 10,
    blurb: "The art deco tower nicknamed Spook Central.", tip: "Look up at the roofline, then step into Central Park across the street — Strawberry Fields is a short walk north.",
    screen: [{ title: "Ghostbusters", year: "1984", kind: "film", scene: "Dana's building, with the temple on the roof." }] },
  { id: "queensboro-bench", name: "Queensboro Bridge View", hood: "Sutton Place", lat: 40.75865, lon: -73.95870, moods: ["photo", "hidden", "film"], price: 0, indoor: false, mins: 20,
    blurb: "The riverside view from one of the most famous film posters ever.", tip: "Go at dawn from the little park at the end of E 58th St. The bench in the film was a prop, but the view is real.",
    screen: [{ title: "Manhattan", year: "1979", kind: "film", scene: "The black-and-white bench shot facing the bridge." }] },
  { id: "dakota", name: "The Dakota", hood: "Upper West Side", lat: 40.77649, lon: -73.97626, moods: ["architecture", "iconic", "film"], price: 0, indoor: false, mins: 15,
    blurb: "The gothic 1884 apartment house on 72nd Street.", tip: "It's private, so admire it from across the street — then visit Strawberry Fields in the park opposite.",
    screen: [{ title: "Rosemary's Baby", year: "1968", kind: "film", scene: "The Bramford, where Rosemary and Guy move in." }] },
];
