// src/lib/engagement-display.ts
// Public counters (likes, shares, saves, views) are shown only once they are big enough to
// mean something. "0 views" / "0 0 0" on a new site reads as an empty, abandoned page.
// The numbers are still collected and rolled up; only the display waits.
export const MIN_PUBLIC_COUNT = 10;

export const isPublicCount = (n: number | null | undefined): n is number =>
  typeof n === 'number' && n >= MIN_PUBLIC_COUNT;
