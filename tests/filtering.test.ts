import { beforeAll, describe, expect, it } from "vitest";
import { filterOptions, listItems } from "@/server/items";
import { parseListQuery } from "@/server/validation";
import { add, testDb, type TestDb } from "./helpers";

let db: TestDb;
let baseId = 0;

beforeAll(async () => {
  db = await testDb();
  baseId = (await add(db, {
    title: "Alpha Farm", year: 2020, minPlayers: 2, maxPlayers: 4, minPlayTime: 30, maxPlayTime: 60,
    minAge: 10, complexity: 2, publishers: ["Acme"], designers: ["Dee"], categories: ["Economic"], mechanics: ["Trading"],
  })).id;
  await add(db, {
    title: "Beta Barn", kind: "expansion", parentId: baseId, year: 2022, minPlayers: 5, maxPlayers: 6,
    minPlayTime: 60, maxPlayTime: 120, minAge: 14, complexity: 4, publishers: ["Acme", "Zed"], mechanics: ["Auction"],
  });
  await add(db, { title: "Gamma 100%", description: "solo puzzle", minPlayers: 1, maxPlayTime: 15, minAge: 6, publishers: ["Zed"] });
  await add(db, { title: "delta unknown" });
});

const titles = async (query: string) => (await listItems(db, parseListQuery(new URLSearchParams(query)))).items.map((i) => i.title);
const ALL = ["Alpha Farm", "Beta Barn", "delta unknown", "Gamma 100%"];

describe("list filtering", () => {
  it("returns everything sorted by title, ignoring case and blank params", async () => {
    expect(await titles("")).toEqual(ALL);
    expect(await titles("q=&players=&kind=")).toEqual(ALL);
  });
  it("searches title, description and term names, treating wildcards literally", async () => {
    expect(await titles("q=farm")).toEqual(["Alpha Farm"]);
    expect(await titles("q=puzzle")).toEqual(["Gamma 100%"]);
    expect(await titles("q=auction")).toEqual(["Beta Barn"]);
    expect(await titles("q=%25")).toEqual(["Gamma 100%"]);
    expect(await titles("q=_")).toEqual([]);
  });
  it("filters by supported player count, including both ends", async () => {
    expect(await titles("players=2")).toEqual(["Alpha Farm"]);
    expect(await titles("players=4")).toEqual(["Alpha Farm"]);
    expect(await titles("players=5")).toEqual(["Beta Barn"]);
    expect(await titles("players=1")).toEqual(["Gamma 100%"]);
    expect(await titles("players=7")).toEqual([]);
  });
  it("filters by play time, age and complexity", async () => {
    expect(await titles("playTimeMax=60")).toEqual(["Alpha Farm", "Gamma 100%"]);
    expect(await titles("playTimeMin=45")).toEqual(["Beta Barn"]);
    expect(await titles("age=10")).toEqual(["Alpha Farm", "Gamma 100%"]);
    expect(await titles("complexityMin=3")).toEqual(["Beta Barn"]);
    expect(await titles("complexityMax=2")).toEqual(["Alpha Farm"]);
  });
  it("filters by terms: OR within one facet, AND across facets", async () => {
    expect(await titles("publisher=acme")).toEqual(["Alpha Farm", "Beta Barn"]);
    expect(await titles("mechanic=Trading&mechanic=Auction")).toEqual(["Alpha Farm", "Beta Barn"]);
    expect(await titles("publisher=Zed&mechanic=Auction")).toEqual(["Beta Barn"]);
    expect(await titles("designer=Dee&category=Economic")).toEqual(["Alpha Farm"]);
  });
  it("filters by kind and parent", async () => {
    expect(await titles("kind=expansion")).toEqual(["Beta Barn"]);
    expect(await titles("kind=expansion&kind=base")).toEqual(ALL);
    expect(await titles(`parent=${baseId}`)).toEqual(["Beta Barn"]);
    expect(await titles("parent=none")).toEqual(["Alpha Farm", "delta unknown", "Gamma 100%"]);
  });
  it("sorts with unknown values last in both directions", async () => {
    expect((await titles("sort=year")).slice(0, 2)).toEqual(["Alpha Farm", "Beta Barn"]);
    expect((await titles("sort=year&order=desc")).slice(0, 2)).toEqual(["Beta Barn", "Alpha Farm"]);
  });
  it("paginates", async () => {
    const page = await listItems(db, parseListQuery(new URLSearchParams("pageSize=3&page=2")));
    expect(page).toMatchObject({ total: 4, page: 2, pageCount: 2 });
    expect(page.items.map((i) => i.title)).toEqual(["Gamma 100%"]);
  });
  it("reports the available filter values", async () => {
    const options = await filterOptions(db);
    expect(options.publishers).toEqual([{ value: "Acme", count: 2 }, { value: "Zed", count: 2 }]);
    expect(options.parents).toEqual([{ id: baseId, title: "Alpha Farm", count: 1 }]);
    expect(options.players).toEqual({ min: 1, max: 6 });
    expect(options.playTime).toEqual({ min: 15, max: 120 });
    expect(options.kinds).toContainEqual({ value: "expansion", count: 1 });
  });
});
