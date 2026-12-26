// toISOString() always converts to UTC first, so "today" computed with it is
// wrong for anyone not in UTC (e.g. in India, for roughly the first 5.5 hours
// of each new local day, it still reports yesterday's date). This helper uses
// the local getFullYear/getMonth/getDate instead, which respect whatever
// timezone the code actually runs in. For this to give the USER's correct
// date, it must run in the browser (a "use client" component) — never in a
// server component, which runs in the server's own timezone (UTC on Vercel).
export function localDateStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
