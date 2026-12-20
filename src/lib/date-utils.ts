
/**
 * Date utilities for India-focused user-facing daily records.
 *
 * Always calculates the calendar date using Asia/Kolkata,
 * regardless of the browser or server timezone.
 */

const INDIA_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  
  export function getIndiaDateKey(date: Date = new Date()): string {
    if (Number.isNaN(date.getTime())) {
      throw new RangeError("getIndiaDateKey requires a valid Date.");
    }
  
    const parts = INDIA_DATE_FORMATTER.formatToParts(date);
  
    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;
  
    if (!year || !month || !day) {
      throw new Error("Unable to calculate India calendar date.");
    }
  
    return `${year}-${month}-${day}`;
  }
  
  /**
   * Returns the day number within the India calendar year.
   * January 1 = 1.
   */
  export function getIndiaDayOfYear(date: Date = new Date()): number {
    const [year, month, day] = getIndiaDateKey(date).split("-").map(Number);
  
    const currentDate = Date.UTC(year, month - 1, day);
    const firstDate = Date.UTC(year, 0, 1);
  
    return Math.floor((currentDate - firstDate) / 86_400_000) + 1;
  }
  