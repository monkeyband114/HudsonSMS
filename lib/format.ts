/** Small dependency-free formatting helpers shared across the app. */

/** 1 → "1st", 2 → "2nd", 11 → "11th", 23 → "23rd" */
export function formatOrdinal(pos: number): string {
  const v = pos % 100
  if (v >= 11 && v <= 13) return `${pos}th`
  switch (pos % 10) {
    case 1:  return `${pos}st`
    case 2:  return `${pos}nd`
    case 3:  return `${pos}rd`
    default: return `${pos}th`
  }
}

/** ["a"] → "a";  ["a","b"] → "a and b";  ["a","b","c"] → "a, b and c" */
export function formatList(items: string[]): string {
  if (items.length === 0) return ""
  if (items.length === 1) return items[0]
  return items.slice(0, -1).join(", ") + " and " + items[items.length - 1]
}
