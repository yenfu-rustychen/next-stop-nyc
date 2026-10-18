// Researched additions (Oct 2026): popular, new and missing favorites, hours checked at add time.
import type { Place } from "@/data/places";

export const RESEARCHED: Place[] = [
 {
  "id": "studio-museum",
  "name": "The Studio Museum in Harlem",
  "hood": "Harlem",
  "lat": 40.8085,
  "lon": -73.948,
  "moods": [
   "art",
   "architecture"
  ],
  "price": 1,
  "indoor": true,
  "mins": 75,
  "week": [
   [
    11,
    18
   ],
   null,
   null,
   [
    11,
    18
   ],
   [
    11,
    18
   ],
   [
    11,
    21
   ],
   [
    11,
    18
   ]
  ],
  "blurb": "Harlem's museum of Black artists, now in a striking new building on 125th St.",
  "tip": "Free every Sunday, and open until 9 PM on Fridays.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://studiomuseum.org/visit"
  }
 },
 {
  "id": "new-museum",
  "name": "New Museum",
  "hood": "Bowery",
  "lat": 40.7224,
  "lon": -73.9929,
  "moods": [
   "art",
   "architecture"
  ],
  "price": 2,
  "indoor": true,
  "mins": 75,
  "week": [
   [
    11,
    18
   ],
   null,
   [
    11,
    18
   ],
   [
    11,
    18
   ],
   [
    11,
    21
   ],
   [
    11,
    18
   ],
   [
    11,
    18
   ]
  ],
  "blurb": "Stacked-box contemporary art museum on the Bowery, freshly expanded.",
  "tip": "Thursdays 7–9 PM are pay-what-you-wish — reserve online.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.newmuseum.org/visit"
  }
 },
 {
  "id": "ny-historical",
  "name": "New York Historical",
  "hood": "Upper West Side",
  "lat": 40.7794,
  "lon": -73.974,
  "moods": [
   "art",
   "kids",
   "hidden"
  ],
  "price": 2,
  "indoor": true,
  "mins": 90,
  "week": [
   [
    11,
    17
   ],
   null,
   [
    11,
    17
   ],
   [
    11,
    17
   ],
   [
    11,
    17
   ],
   [
    11,
    20
   ],
   [
    11,
    17
   ]
  ],
  "blurb": "The city's story, with a new wing on American democracy and a rooftop over Central Park.",
  "tip": "Find the life-size Hamilton and Burr bronzes mid-duel; Friday evenings are pay-what-you-wish.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "medium",
   "source": "https://www.timeout.com/newyork/museums/new-york-historical-society"
  }
 },
 {
  "id": "shaver-hall",
  "name": "Shaver Hall",
  "hood": "Midtown",
  "lat": 40.751,
  "lon": -73.9817,
  "moods": [
   "food",
   "night"
  ],
  "price": 2,
  "indoor": true,
  "mins": 60,
  "week": [
   [
    7,
    22
   ],
   [
    7,
    22
   ],
   [
    7,
    22
   ],
   [
    7,
    22
   ],
   [
    7,
    22
   ],
   [
    7,
    23
   ],
   [
    7,
    23
   ]
  ],
  "blurb": "Big new food hall in the old Lord & Taylor flagship on Fifth Ave.",
  "tip": "Look for the cheese conveyor belt at Pick & Cheese; happy hour at the Layaway bar 3–6 PM weekdays.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://shaverhall.com/"
  }
 },
 {
  "id": "arte-museum",
  "name": "ARTE MUSEUM",
  "hood": "Chelsea Piers",
  "lat": 40.7487,
  "lon": -74.009,
  "moods": [
   "art",
   "photo",
   "kids"
  ],
  "price": 3,
  "indoor": true,
  "mins": 75,
  "week": [
   [
    10,
    21
   ],
   [
    10,
    21
   ],
   [
    10,
    21
   ],
   [
    10,
    21
   ],
   [
    10,
    21
   ],
   [
    10,
    21
   ],
   [
    10,
    21
   ]
  ],
  "blurb": "Room-sized immersive digital art — waves, flowers and light shows on every wall.",
  "tip": "Weekdays are cheapest; last entry 7:30 PM.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://newyork.artemuseum.com/tickets"
  }
 },
 {
  "id": "empire-state",
  "name": "Empire State Building",
  "hood": "Midtown",
  "lat": 40.7484,
  "lon": -73.9857,
  "moods": [
   "iconic",
   "photo",
   "film",
   "architecture"
  ],
  "price": 3,
  "indoor": true,
  "mins": 75,
  "week": [
   [
    9,
    22
   ],
   [
    9,
    22
   ],
   [
    9,
    22
   ],
   [
    9,
    22
   ],
   [
    9,
    22
   ],
   [
    9,
    22
   ],
   [
    9,
    22
   ]
  ],
  "blurb": "The Art Deco icon — open-air 86th-floor deck right in the middle of Manhattan.",
  "tip": "The AM/PM ticket lets you come back after dark for the night view.",
  "screen": [
   {
    "title": "King Kong",
    "year": "1933",
    "kind": "film",
    "scene": "Kong climbs the spire"
   },
   {
    "title": "Sleepless in Seattle",
    "year": "1993",
    "kind": "film",
    "scene": "The Valentine's Day meeting on the observation deck"
   }
  ],
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.esbnyc.com/visit/hours-of-operation"
  }
 },
 {
  "id": "intrepid",
  "name": "Intrepid Museum",
  "hood": "Hell's Kitchen",
  "lat": 40.7645,
  "lon": -73.9996,
  "moods": [
   "kids",
   "iconic",
   "weird"
  ],
  "price": 2,
  "indoor": true,
  "mins": 120,
  "week": [
   [
    10,
    17
   ],
   [
    10,
    17
   ],
   [
    10,
    17
   ],
   [
    10,
    17
   ],
   [
    10,
    17
   ],
   [
    10,
    17
   ],
   [
    10,
    17
   ]
  ],
  "blurb": "An aircraft carrier on the Hudson with the Space Shuttle Enterprise on deck.",
  "tip": "Last entry 4 PM; the Growler submarine tour is a tight squeeze.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.intrepidmuseum.org/plan-your-visit/visitor-information"
  }
 },
 {
  "id": "essex-market",
  "name": "Essex Market",
  "hood": "Lower East Side",
  "lat": 40.7184,
  "lon": -73.9878,
  "moods": [
   "food",
   "shopping"
  ],
  "price": 1,
  "indoor": true,
  "mins": 45,
  "week": [
   [
    10,
    18
   ],
   [
    8,
    20
   ],
   [
    8,
    20
   ],
   [
    8,
    20
   ],
   [
    8,
    21
   ],
   [
    8,
    21
   ],
   [
    8,
    21
   ]
  ],
  "blurb": "The Lower East Side's public market since 1940 — cheese, bagels, tacos, records.",
  "tip": "Grab bagels at Davidovich (stall 13) and dig through Catalyst Records (stall 16).",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.essexmarket.nyc/"
  }
 },
 {
  "id": "stonewall-vc",
  "name": "Stonewall Visitor Center",
  "hood": "West Village",
  "lat": 40.7336,
  "lon": -74.0022,
  "moods": [
   "hidden",
   "iconic"
  ],
  "price": 0,
  "indoor": true,
  "mins": 30,
  "week": [
   [
    10,
    16
   ],
   null,
   [
    10,
    16
   ],
   [
    10,
    16
   ],
   [
    10,
    16
   ],
   [
    10,
    16
   ],
   [
    10,
    16
   ]
  ],
  "blurb": "The National Park Service's first LGBTQ+ visitor center, next to the Stonewall Inn.",
  "tip": "Get tokens at the desk for the jukebox curated by Honey Dijon.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.stonewallvisitorcenter.org/"
  }
 },
 {
  "id": "earth-room",
  "name": "The New York Earth Room",
  "hood": "SoHo",
  "lat": 40.7263,
  "lon": -73.9993,
  "moods": [
   "art",
   "weird",
   "hidden"
  ],
  "price": 0,
  "indoor": true,
  "mins": 20,
  "week": [
   [
    12,
    18
   ],
   null,
   null,
   [
    12,
    18
   ],
   [
    12,
    18
   ],
   [
    12,
    18
   ],
   [
    12,
    18
   ]
  ],
  "blurb": "A SoHo loft filled 22 inches deep with 280,000 pounds of soil, since 1980.",
  "tip": "Buzz in at 141 Wooster and walk up; closed 3–3:30 PM and no photos.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "low",
   "source": "https://www.diaart.org/visit/visit-our-locations-sites/walter-de-maria-the-new-york-earth-room-new-york-united-states"
  }
 },
 {
  "id": "central-park-zoo",
  "name": "Central Park Zoo",
  "hood": "Central Park",
  "lat": 40.7678,
  "lon": -73.9718,
  "moods": [
   "kids",
   "outdoors",
   "film"
  ],
  "price": 2,
  "indoor": false,
  "mins": 75,
  "week": [
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ]
  ],
  "blurb": "A compact zoo inside Central Park — penguins, snow leopards and sea lions.",
  "tip": "Sea lion feedings at 11:30 AM and 3:30 PM.",
  "screen": [
   {
    "title": "Madagascar",
    "year": "2005",
    "kind": "film",
    "scene": "Alex, Marty and friends' home zoo"
   }
  ],
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://centralparkzoo.com/plan-your-visit"
  }
 },
 {
  "id": "moynihan",
  "name": "Moynihan Train Hall",
  "hood": "Midtown West",
  "lat": 40.7514,
  "lon": -73.9965,
  "moods": [
   "architecture",
   "art",
   "photo"
  ],
  "price": 0,
  "indoor": true,
  "mins": 20,
  "week": [
   [
    5,
    25
   ],
   [
    5,
    25
   ],
   [
    5,
    25
   ],
   [
    5,
    25
   ],
   [
    5,
    25
   ],
   [
    5,
    25
   ],
   [
    5,
    25
   ]
  ],
  "blurb": "A soaring skylit train hall inside the old Farley Post Office.",
  "tip": "Look up for Kehinde Wiley's ceiling and the upside-down skyline sculpture 'The Hive'.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://moynihantrainhall.nyc/"
  }
 },
 {
  "id": "pier-57",
  "name": "Pier 57",
  "hood": "Chelsea",
  "lat": 40.7434,
  "lon": -74.0103,
  "moods": [
   "food",
   "outdoors",
   "photo"
  ],
  "price": 1,
  "indoor": false,
  "mins": 60,
  "week": [
   [
    11.5,
    19
   ],
   [
    11.5,
    19
   ],
   [
    11.5,
    19
   ],
   [
    11.5,
    19
   ],
   [
    11.5,
    19
   ],
   [
    11.5,
    19
   ],
   [
    11.5,
    19
   ]
  ],
  "blurb": "A James Beard–curated food hall with a free rooftop park over the Hudson.",
  "tip": "Eat downstairs, then take the elevator up to the roof for sunset.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "medium",
   "source": "https://pier57nyc.com/"
  }
 },
 {
  "id": "transit-museum",
  "name": "New York Transit Museum",
  "hood": "Downtown Brooklyn",
  "lat": 40.6904,
  "lon": -73.99,
  "moods": [
   "kids",
   "hidden",
   "film",
   "weird"
  ],
  "price": 1,
  "indoor": true,
  "mins": 75,
  "week": [
   [
    10,
    16
   ],
   null,
   null,
   [
    10,
    16
   ],
   [
    10,
    16
   ],
   [
    10,
    16
   ],
   [
    10,
    16
   ]
  ],
  "blurb": "A real 1936 subway station full of vintage trains you can walk through.",
  "tip": "Book a timed ticket; there's no cell service underground.",
  "screen": [
   {
    "title": "The Taking of Pelham One Two Three",
    "year": "1974",
    "kind": "film",
    "scene": "The closed Court St station stood in for the subway"
   }
  ],
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.nytransitmuseum.org/visit/"
  }
 },
 {
  "id": "juniors",
  "name": "Junior's",
  "hood": "Downtown Brooklyn",
  "lat": 40.69,
  "lon": -73.9817,
  "moods": [
   "food",
   "iconic"
  ],
  "price": 2,
  "indoor": true,
  "mins": 45,
  "week": [
   [
    7,
    23
   ],
   [
    7,
    23
   ],
   [
    7,
    23
   ],
   [
    7,
    23
   ],
   [
    7,
    23
   ],
   [
    7,
    24
   ],
   [
    7,
    24
   ]
  ],
  "blurb": "Brooklyn's cheesecake landmark, on the same corner since 1950.",
  "tip": "The cheesecake has a sponge-cake base, not graham cracker — get a slice to go.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.juniorscheesecake.com/pages/brooklyn"
  }
 },
 {
  "id": "sahadis",
  "name": "Sahadi's",
  "hood": "Brooklyn Heights",
  "lat": 40.6905,
  "lon": -73.9958,
  "moods": [
   "food",
   "shopping",
   "hidden"
  ],
  "price": 2,
  "indoor": true,
  "mins": 30,
  "week": [
   [
    10,
    19
   ],
   [
    10,
    19
   ],
   [
    10,
    19
   ],
   [
    10,
    19
   ],
   [
    10,
    19
   ],
   [
    10,
    19
   ],
   [
    10,
    19
   ]
  ],
  "blurb": "A Middle Eastern grocer on Atlantic Ave — olives, spices and nuts by the pound.",
  "tip": "Take a number at the counter and grab hot spinach pies for the walk.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://sahadis.com/pages/locations"
  }
 },
 {
  "id": "dekalb-market",
  "name": "DeKalb Market Hall",
  "hood": "Downtown Brooklyn",
  "lat": 40.6908,
  "lon": -73.9832,
  "moods": [
   "food"
  ],
  "price": 1,
  "indoor": true,
  "mins": 45,
  "week": [
   [
    11,
    22
   ],
   [
    11,
    22
   ],
   [
    11,
    22
   ],
   [
    11,
    22
   ],
   [
    11,
    22
   ],
   [
    11,
    22
   ],
   [
    11,
    22
   ]
  ],
  "blurb": "Underground food hall with Katz's Deli's first Brooklyn counter.",
  "tip": "Good rainy-day lunch — everything from Thai buns to Caribbean.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.dekalbmarkethall.com/location/dekalb-market-hall/"
  }
 },
 {
  "id": "nathans",
  "name": "Nathan's Famous",
  "hood": "Coney Island",
  "lat": 40.5754,
  "lon": -73.9814,
  "moods": [
   "food",
   "iconic"
  ],
  "price": 1,
  "indoor": false,
  "mins": 30,
  "week": [
   [
    9,
    23
   ],
   [
    10,
    23
   ],
   [
    10,
    23
   ],
   [
    10,
    23
   ],
   [
    10,
    23
   ],
   [
    10,
    24
   ],
   [
    9,
    24
   ]
  ],
  "blurb": "The original hot dog stand, on this corner since 1916.",
  "tip": "Fried frog legs are only sold here; the July 4 eating contest happens out front.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "medium",
   "source": "https://www.timeout.com/newyork/restaurants/nathans-famous"
  }
 },
 {
  "id": "radio-bakery",
  "name": "Radio Bakery",
  "hood": "Greenpoint",
  "lat": 40.731,
  "lon": -73.9545,
  "moods": [
   "coffee",
   "food"
  ],
  "price": 1,
  "indoor": true,
  "mins": 30,
  "week": [
   [
    7.5,
    15.5
   ],
   [
    7.5,
    15.5
   ],
   [
    7.5,
    15.5
   ],
   [
    7.5,
    15.5
   ],
   [
    7.5,
    15.5
   ],
   [
    7.5,
    15.5
   ],
   [
    7.5,
    15.5
   ]
  ],
  "blurb": "The bakery behind the city's most-talked-about pistachio croissant.",
  "tip": "Go early — most pastries are gone by 1 PM.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.radiobakery.nyc/"
  }
 },
 {
  "id": "nitehawk",
  "name": "Nitehawk Cinema",
  "hood": "Williamsburg",
  "lat": 40.7163,
  "lon": -73.9624,
  "moods": [
   "night",
   "film",
   "food"
  ],
  "price": 2,
  "indoor": true,
  "mins": 150,
  "week": [
   [
    10.5,
    24
   ],
   [
    11.5,
    24
   ],
   [
    11.5,
    24
   ],
   [
    11.5,
    24
   ],
   [
    11.5,
    24
   ],
   [
    11.5,
    24
   ],
   [
    10.5,
    24
   ]
  ],
  "blurb": "Dine-in movie theater — order food on a slip of paper mid-film.",
  "tip": "Weekend brunch screenings; the Lo-Res bar downstairs is good before a show.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "medium",
   "source": "https://nitehawkcinema.com/williamsburg/about/"
  }
 },
 {
  "id": "prospect-park-zoo",
  "name": "Prospect Park Zoo",
  "hood": "Prospect Park",
  "lat": 40.6653,
  "lon": -73.9653,
  "moods": [
   "kids",
   "outdoors"
  ],
  "price": 1,
  "indoor": false,
  "mins": 75,
  "week": [
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ]
  ],
  "blurb": "A small, easy zoo on the edge of Prospect Park — sea lions and red pandas.",
  "tip": "Pair it with the Brooklyn Botanic Garden next door.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.prospectparkzoo.com/plan-your-visit"
  }
 },
 {
  "id": "weeksville",
  "name": "Weeksville Heritage Center",
  "hood": "Crown Heights",
  "lat": 40.6747,
  "lon": -73.9246,
  "moods": [
   "hidden",
   "architecture"
  ],
  "price": 0,
  "indoor": true,
  "mins": 60,
  "week": [
   null,
   null,
   [
    10,
    17
   ],
   [
    10,
    17
   ],
   [
    10,
    17
   ],
   [
    10,
    17
   ],
   [
    11,
    17
   ]
  ],
  "blurb": "Historic houses from one of America's first free Black communities.",
  "tip": "House tours must be booked a day ahead.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.weeksvillesociety.org/visit"
  }
 },
 {
  "id": "bpl-central",
  "name": "Brooklyn Central Library",
  "hood": "Prospect Heights",
  "lat": 40.6726,
  "lon": -73.9681,
  "moods": [
   "architecture",
   "hidden"
  ],
  "price": 0,
  "indoor": true,
  "mins": 30,
  "week": [
   [
    13,
    17
   ],
   [
    9,
    20
   ],
   [
    9,
    20
   ],
   [
    9,
    20
   ],
   [
    9,
    20
   ],
   [
    9,
    18
   ],
   [
    9,
    18
   ]
  ],
  "blurb": "A grand Art Deco library on Grand Army Plaza, shaped like an open book.",
  "tip": "Ask for the JAY-Z library card at the desk.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.bklynlibrary.org/locations/central"
  }
 },
 {
  "id": "lucali",
  "name": "Lucali",
  "hood": "Carroll Gardens",
  "lat": 40.68,
  "lon": -74.0001,
  "moods": [
   "food",
   "night"
  ],
  "price": 2,
  "indoor": true,
  "mins": 90,
  "week": [
   [
    17,
    23
   ],
   [
    17,
    23
   ],
   null,
   [
    17,
    23
   ],
   [
    17,
    23
   ],
   [
    17,
    23
   ],
   [
    17,
    23
   ]
  ],
  "blurb": "Candlelit, cash-only pizza that people line up for hours to get.",
  "tip": "The waitlist opens at 4 PM — put your name down, then wander Carroll Gardens. BYOB.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.lucali.com/location/lucali-brooklyn/"
  }
 },
 {
  "id": "nysci",
  "name": "New York Hall of Science",
  "hood": "Corona",
  "lat": 40.7471,
  "lon": -73.8516,
  "moods": [
   "kids",
   "architecture",
   "weird"
  ],
  "price": 2,
  "indoor": true,
  "mins": 120,
  "week": [
   [
    10,
    17
   ],
   null,
   null,
   [
    10,
    17
   ],
   [
    10,
    17
   ],
   [
    10,
    17
   ],
   [
    10,
    17
   ]
  ],
  "blurb": "Hands-on science museum in a 1964 World's Fair pavilion, with rockets outside.",
  "tip": "Free Fridays 2–5 PM if you reserve online that day.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://nysci.org/visit/"
  }
 },
 {
  "id": "queens-zoo",
  "name": "Queens Zoo",
  "hood": "Corona",
  "lat": 40.744,
  "lon": -73.8487,
  "moods": [
   "kids",
   "outdoors"
  ],
  "price": 1,
  "indoor": false,
  "mins": 60,
  "week": [
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ],
   [
    10,
    16.5
   ]
  ],
  "blurb": "A small zoo of American animals inside the old World's Fair grounds.",
  "tip": "It's next door to the Hall of Science — easy to do both.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "http://queenszoo.com/plan-your-visit"
  }
 },
 {
  "id": "sripraphai",
  "name": "SriPraPhai",
  "hood": "Woodside",
  "lat": 40.7475,
  "lon": -73.8986,
  "moods": [
   "food",
   "hidden"
  ],
  "price": 2,
  "indoor": true,
  "mins": 60,
  "week": [
   [
    11.5,
    20.5
   ],
   [
    11.5,
    20.5
   ],
   [
    11.5,
    20.5
   ],
   null,
   [
    11.5,
    20.5
   ],
   [
    11.5,
    20.5
   ],
   [
    11.5,
    20.5
   ]
  ],
  "blurb": "Legendary Thai restaurant in Woodside, with a back garden.",
  "tip": "Closed Wednesdays. Order the crispy pork drunken noodles.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.sripraphai.com/"
  }
 },
 {
  "id": "neirs",
  "name": "Neir's Tavern",
  "hood": "Woodhaven",
  "lat": 40.6893,
  "lon": -73.8598,
  "moods": [
   "night",
   "film",
   "hidden"
  ],
  "price": 2,
  "indoor": true,
  "mins": 60,
  "week": [
   [
    12,
    23
   ],
   [
    14,
    23
   ],
   [
    14,
    23
   ],
   [
    14,
    23
   ],
   [
    14,
    23
   ],
   [
    12,
    23
   ],
   [
    12,
    23
   ]
  ],
  "blurb": "Open since 1829 — one of the oldest bars in the city.",
  "tip": "Order the Mae West Punch, then find the corner where Goodfellas was shot.",
  "screen": [
   {
    "title": "Goodfellas",
    "year": "1990",
    "kind": "film",
    "scene": "The bar where Henry Hill's crew drinks"
   }
  ],
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.neirstavern.com/"
  }
 },
 {
  "id": "nan-xiang",
  "name": "Nan Xiang Xiao Long Bao",
  "hood": "Flushing",
  "lat": 40.7587,
  "lon": -73.8327,
  "moods": [
   "food"
  ],
  "price": 2,
  "indoor": true,
  "mins": 45,
  "week": [
   [
    9,
    23.5
   ],
   [
    9,
    23.5
   ],
   [
    9,
    23.5
   ],
   [
    9,
    23.5
   ],
   [
    9,
    23.5
   ],
   [
    9,
    24
   ],
   [
    9,
    24
   ]
  ],
  "blurb": "Flushing's famous soup dumpling house.",
  "tip": "Get the crab & pork dumplings or the rainbow 'lucky six' sampler.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "medium"
  }
 },
 {
  "id": "ridgewood-reservoir",
  "name": "Ridgewood Reservoir",
  "hood": "Highland Park",
  "lat": 40.688,
  "lon": -73.8862,
  "moods": [
   "outdoors",
   "hidden"
  ],
  "price": 0,
  "indoor": false,
  "mins": 60,
  "week": [
   [
    6,
    21
   ],
   [
    6,
    21
   ],
   [
    6,
    21
   ],
   [
    6,
    21
   ],
   [
    6,
    21
   ],
   [
    6,
    21
   ],
   [
    6,
    21
   ]
  ],
  "blurb": "A drained 1850s reservoir gone wild — 50 acres of woods and wetland on a loop path.",
  "tip": "Bring binoculars; over 150 bird species have been spotted here.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "low"
  }
 },
 {
  "id": "gottscheer-hall",
  "name": "Gottscheer Hall",
  "hood": "Ridgewood",
  "lat": 40.7046,
  "lon": -73.901,
  "moods": [
   "night",
   "food",
   "hidden"
  ],
  "price": 2,
  "indoor": true,
  "mins": 75,
  "week": [
   [
    13,
    23
   ],
   null,
   [
    16,
    23
   ],
   [
    16,
    23
   ],
   [
    16,
    23
   ],
   [
    16,
    23
   ],
   [
    13,
    23
   ]
  ],
  "blurb": "Old-school German beer hall in Ridgewood, open since 1924.",
  "tip": "Hofbräu on tap and schnitzel; the beer garden is summer only.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "medium",
   "source": "https://www.gottscheerhall.com/about"
  }
 },
 {
  "id": "hunters-point-south",
  "name": "Hunters Point South Park",
  "hood": "Long Island City",
  "lat": 40.742,
  "lon": -73.959,
  "moods": [
   "outdoors",
   "photo"
  ],
  "price": 0,
  "indoor": false,
  "mins": 45,
  "week": [
   [
    6,
    25
   ],
   [
    6,
    25
   ],
   [
    6,
    25
   ],
   [
    6,
    25
   ],
   [
    6,
    25
   ],
   [
    6,
    25
   ],
   [
    6,
    25
   ]
  ],
  "blurb": "A waterfront park with one of the best Midtown skyline views.",
  "tip": "Go for sunset — the skyline lights up straight across the river.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "medium",
   "source": "https://www.hunterspointparks.org/"
  }
 },
 {
  "id": "latimer-house",
  "name": "Lewis Latimer House",
  "hood": "Flushing",
  "lat": 40.7633,
  "lon": -73.8329,
  "moods": [
   "hidden",
   "architecture"
  ],
  "price": 0,
  "indoor": true,
  "mins": 40,
  "week": [
   [
    11,
    17
   ],
   null,
   null,
   null,
   null,
   [
    11,
    17
   ],
   [
    11,
    17
   ]
  ],
  "blurb": "Home of the Black inventor who made the light bulb last.",
  "tip": "Self-guided visits are free; the guided tour is $15.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://lewislatimerhouse.org/visit/"
  }
 },
 {
  "id": "bronx-childrens-museum",
  "name": "Bronx Children's Museum",
  "hood": "Mott Haven",
  "lat": 40.8233,
  "lon": -73.9306,
  "moods": [
   "kids"
  ],
  "price": 1,
  "indoor": true,
  "mins": 90,
  "week": [
   null,
   null,
   [
    10,
    13
   ],
   [
    10,
    13
   ],
   [
    10,
    13
   ],
   [
    10,
    13
   ],
   [
    10,
    17
   ]
  ],
  "blurb": "A new children's museum in a restored powerhouse by the Harlem River.",
  "tip": "Weekdays are morning sessions only; book Saturdays ahead.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "medium",
   "source": "https://www.bxcm.org/dayshours"
  }
 },
 {
  "id": "lloyds-carrot-cake",
  "name": "Lloyd's Carrot Cake",
  "hood": "Riverdale",
  "lat": 40.8901,
  "lon": -73.8982,
  "moods": [
   "food",
   "hidden"
  ],
  "price": 1,
  "indoor": true,
  "mins": 20,
  "week": [
   null,
   [
    9,
    19
   ],
   [
    9,
    19
   ],
   [
    9,
    19
   ],
   [
    9,
    19
   ],
   [
    9,
    19
   ],
   [
    10,
    18
   ]
  ],
  "blurb": "A tiny bakery famous for one thing: carrot cake.",
  "tip": "Closed Sundays. Grab a slice before walking Van Cortlandt Park.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.lloydscarrotcake.com/visit"
  }
 },
 {
  "id": "wave-hill",
  "name": "Wave Hill",
  "hood": "Riverdale",
  "lat": 40.8986,
  "lon": -73.9112,
  "moods": [
   "outdoors",
   "photo",
   "hidden"
  ],
  "price": 1,
  "indoor": false,
  "mins": 90,
  "week": [
   [
    10,
    17.5
   ],
   null,
   [
    10,
    17.5
   ],
   [
    10,
    17.5
   ],
   [
    10,
    17.5
   ],
   [
    10,
    17.5
   ],
   [
    10,
    17.5
   ]
  ],
  "blurb": "A garden estate high above the Hudson with Palisades views.",
  "tip": "Free Thursdays; a free shuttle runs from the 242 St (1) station Thu–Sun.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://www.wavehill.org/visit"
  }
 },
 {
  "id": "flagship-brewing",
  "name": "Flagship Brewing",
  "hood": "Tompkinsville",
  "lat": 40.637,
  "lon": -74.0763,
  "moods": [
   "night",
   "food"
  ],
  "price": 1,
  "indoor": true,
  "mins": 60,
  "week": [
   [
    12,
    20
   ],
   null,
   null,
   [
    17,
    23
   ],
   [
    12,
    24
   ],
   [
    12,
    24
   ],
   [
    12,
    24
   ]
  ],
  "blurb": "Staten Island's taproom, a short walk from the ferry.",
  "tip": "Try the Fresh Kills IPA before the ferry back.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "medium",
   "source": "https://flagshipbrewery.nyc/"
  }
 },
 {
  "id": "alice-austen",
  "name": "Alice Austen House",
  "hood": "Rosebank",
  "lat": 40.6152,
  "lon": -74.0631,
  "moods": [
   "hidden",
   "photo",
   "outdoors"
  ],
  "price": 0,
  "indoor": true,
  "mins": 45,
  "week": [
   null,
   null,
   null,
   [
    12,
    17
   ],
   [
    12,
    17
   ],
   [
    12,
    17
   ],
   [
    11,
    17
   ]
  ],
  "blurb": "A pioneering photographer's cottage on the harbor, facing the Verrazzano.",
  "tip": "Suggested $5. The lawn has one of the best Narrows views in the city.",
  "checked": {
   "on": "2026-10-18",
   "confidence": "high",
   "source": "https://aliceausten.org/planyourvisit/"
  }
 }
];
