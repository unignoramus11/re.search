/**
 * Timezone-aware time utilities
 * Ensures consistent handling of timestamps across the application
 */

/**
 * Convert a date string to a UTC Date object
 * Handles various ISO 8601 formats and ensures proper timezone interpretation
 */
export function parseUTCDate(dateString: string): Date {
  // If the string doesn't have timezone info, treat it as UTC
  if (!dateString.includes("+") && !dateString.includes("Z") && dateString.includes("T")) {
    return new Date(`${dateString}Z`);
  }
  return new Date(dateString);
}

/**
 * Get relative time string (e.g., "2 hours ago")
 * This is timezone-agnostic since it only compares timestamps
 */
export function getTimeAgo(dateString: string | undefined | null): string {
  if (!dateString) return "";
  const now = new Date();
  const date = parseUTCDate(dateString);
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  // For older dates, show the formatted date in user's local timezone
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

/**
 * Format a date string to a readable format in the user's timezone
 * e.g., "Jan 15" or "Jan 15, 2024"
 */
export function formatDateLocal(dateString: string): string {
  const date = parseUTCDate(dateString);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

/**
 * Format a date string with time in the user's timezone
 * e.g., "Jan 15, 2024 3:30 PM"
 */
export function formatDateWithTime(dateString: string): string {
  const date = parseUTCDate(dateString);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/**
 * Get ISO string of a date (useful for API calls)
 */
export function toISOString(date: Date): string {
  return date.toISOString();
}
