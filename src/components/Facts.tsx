import { playersLabel, timeLabel } from "@/lib/labels";
import type { ItemSummary } from "@/lib/types";

/** The description and the table of details. */
export function Facts({ item }: { item: ItemSummary }) {
  const facts: [string, string | number | null][] = [
    ["Players", playersLabel(item)],
    ["Play time", timeLabel(item)],
    ["Age", item.minAge === null ? null : `${item.minAge} and up`],
    ["Complexity", item.complexity === null ? null : `${item.complexity} of 5`],
    ["Year", item.year],
    ["Publishers", item.publishers.join(", ")],
    ["Designers", item.designers.join(", ")],
    ["Categories", item.categories.join(", ")],
    ["Mechanics", item.mechanics.join(", ")],
    ["Condition", item.condition],
    ["Shelf location", item.shelfLocation],
  ];
  const known = facts.filter(([, value]) => value !== null && value !== "");

  return (
    <>
      {item.description && <p className="description">{item.description}</p>}
      {known.length > 0 ? (
        <dl className="facts">
          {known.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="muted">No details yet.</p>
      )}
    </>
  );
}
