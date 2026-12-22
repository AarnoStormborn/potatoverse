import type { Db } from "./db";
import { createItem } from "./items";
import type { linkStores } from "./links";
import { itemCreate } from "./validation";

// Everything here is made up, including publishers, designers and links.
const GAMES = [
  { title: "Harbor Traders", kind: "base", year: 2021, minPlayers: 2, maxPlayers: 4, minPlayTime: 45, maxPlayTime: 75, minAge: 10, complexity: 2.4, publishers: ["Lantern House Games"], designers: ["Marisa Aldana"], categories: ["Economic"], mechanics: ["Trading", "Set Collection"], shelfLocation: "Shelf A1", condition: "Good", description: "Haggle over crates of spice before the tide turns." },
  { title: "Harbor Traders: Monsoon Season", kind: "expansion", parent: "Harbor Traders", year: 2022, minPlayers: 2, maxPlayers: 6, minPlayTime: 60, maxPlayTime: 90, minAge: 10, complexity: 2.8, publishers: ["Lantern House Games"], designers: ["Marisa Aldana"], categories: ["Economic"], mechanics: ["Trading", "Auction"], shelfLocation: "Shelf A1" },
  { title: "Harbor Traders: Pocket Edition", kind: "travel_pack", parent: "Harbor Traders", year: 2023, minPlayers: 2, maxPlayers: 4, minPlayTime: 20, maxPlayTime: 30, minAge: 8, complexity: 1.5, publishers: ["Lantern House Games"], categories: ["Card Game"], mechanics: ["Set Collection"], shelfLocation: "Travel bag" },
  { title: "Summit of Ash", kind: "base", year: 2019, minPlayers: 1, maxPlayers: 5, minPlayTime: 90, maxPlayTime: 150, minAge: 14, complexity: 3.9, publishers: ["Northlight Press"], designers: ["Otto Verne", "Lin Okoro"], categories: ["Adventure", "Cooperative"], mechanics: ["Cooperative Play", "Hand Management"], shelfLocation: "Shelf B2", condition: "Like new" },
  { title: "Summit of Ash: Winter Edition", kind: "variant", parent: "Summit of Ash", year: 2020, minPlayers: 1, maxPlayers: 4, minPlayTime: 90, maxPlayTime: 120, minAge: 14, complexity: 4.1, publishers: ["Northlight Press"], designers: ["Otto Verne"], categories: ["Adventure"], mechanics: ["Cooperative Play"] },
  { title: "Living Room Charades", kind: "base", year: 2018, minPlayers: 4, maxPlayers: 12, minPlayTime: 20, maxPlayTime: 40, minAge: 6, complexity: 1.1, publishers: ["Third Chair"], categories: ["Party"], mechanics: ["Acting", "Team Play"], shelfLocation: "Shelf C1", condition: "Worn" },
  { title: "Vault Night", kind: "base", year: 2024, minPlayers: 2, maxPlayers: 2, minPlayTime: 15, maxPlayTime: 25, minAge: 9, complexity: 1.8, publishers: ["Third Chair"], designers: ["Lin Okoro"], categories: ["Card Game"], mechanics: ["Bluffing", "Hand Management"] },
  { title: "Card Sleeves (standard)", kind: "accessory", parent: "Vault Night", note: "60 card sleeves." },
] as const;

export async function seed(db: Db, links: typeof linkStores): Promise<number> {
  const ids = new Map<string, number>();
  for (const game of GAMES) {
    const { parent, note, ...fields } = game as typeof game & { parent?: string; note?: string };
    const item = await createItem(db, itemCreate.parse({ ...fields, parentId: parent ? ids.get(parent) : null }));
    ids.set(item.title, item.id);
    if (note) await links.notes.create(db, item.id, { body: note });
    if (item.kind === "base") {
      const slug = item.title.toLowerCase().replaceAll(" ", "-");
      await links.rulebooks.create(db, item.id, { label: "Official rules", url: `https://example.com/${slug}/rules.pdf`, language: "English" });
      await links.videos.create(db, item.id, { title: `How to play ${item.title}`, url: `https://example.com/${slug}/tutorial`, type: "tutorial" });
      await links.videos.create(db, item.id, { title: `${item.title} full playthrough`, url: `https://example.com/${slug}/gameplay`, type: "gameplay" });
    }
  }
  return GAMES.length;
}
