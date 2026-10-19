import type { Mood } from "@/data/places";
import placeTags from "@/data/place-tags.json";

/**
 * The second level of "Into": what kind of food, shop, art, park or night out.
 * A place carries any number of these (place-tags.json for the curated list, `tags` on newer entries).
 */
export const SUBTYPES: Partial<Record<Mood, { id: string; label: string }[]>> = {
  food: [
    { id: "pizza", label: "Pizza" },
    { id: "deli", label: "Bagels & delis" },
    { id: "chinese", label: "Chinese" },
    { id: "mexican", label: "Mexican & Latin" },
    { id: "italian", label: "Italian" },
    { id: "korean", label: "Korean" },
    { id: "japanese", label: "Japanese" },
    { id: "indian", label: "Indian & South Asian" },
    { id: "caribbean", label: "Caribbean" },
    { id: "middle-eastern", label: "Middle Eastern" },
    { id: "sweets", label: "Sweets & bakeries" },
    { id: "food-hall", label: "Food halls & markets" },
    { id: "street-food", label: "Street food & slices" },
    { id: "late-night", label: "Late-night eats" },
  ],
  shopping: [
    { id: "vintage", label: "Vintage & thrift" },
    { id: "boutique", label: "Boutiques" },
    { id: "books", label: "Books" },
    { id: "records", label: "Records" },
    { id: "market", label: "Markets" },
    { id: "design", label: "Design & gifts" },
  ],
  art: [
    { id: "museum", label: "Big museums" },
    { id: "gallery", label: "Galleries" },
    { id: "street-art", label: "Street art" },
    { id: "small-museum", label: "Small museums" },
  ],
  outdoors: [
    { id: "park", label: "Parks" },
    { id: "waterfront", label: "Waterfront" },
    { id: "garden", label: "Gardens" },
    { id: "beach", label: "Beaches" },
    { id: "view", label: "Views" },
    { id: "boats", label: "On the water" },
  ],
  shows: [
    { id: "broadway", label: "Broadway" },
    { id: "off-broadway", label: "Off-Broadway" },
    { id: "comedy", label: "Comedy" },
    { id: "live-music", label: "Jazz & live music" },
    { id: "opera-dance", label: "Opera & dance" },
    { id: "tv-taping", label: "TV tapings" },
  ],
  sports: [
    { id: "baseball", label: "Baseball" },
    { id: "basketball", label: "Basketball" },
    { id: "hockey", label: "Hockey" },
    { id: "soccer", label: "Soccer" },
    { id: "tennis", label: "Tennis" },
    { id: "pickup", label: "Pickup & play" },
  ],
  night: [
    { id: "cocktail", label: "Cocktail bars" },
    { id: "dive", label: "Dive bars" },
    { id: "rooftop", label: "Rooftops" },
    { id: "karaoke", label: "Karaoke" },
  ],
};

/** Which interest a sub-type belongs to. */
export const MOOD_OF: Record<string, Mood> = Object.fromEntries(
  Object.entries(SUBTYPES).flatMap(([mood, list]) => list!.map((t) => [t.id, mood as Mood])),
);

export const PLACE_TAGS = placeTags as Record<string, string[]>;
