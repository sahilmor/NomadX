import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTimeAgo(timestamp: string | Date): string {
  const date = new Date(timestamp);
  const now = new Date();
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  
  if (seconds < 60) return `${seconds}s ago`;
  
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  
  const weeks = Math.round(days / 7);
  return `${weeks}w ago`;
}
// ₹ for rupees (Indian digit grouping), the currency code for anything else.
export const money = (n: number, currency = "INR") => {
  const r = Math.round(n);
  return (r < 0 ? "-" : "") + (currency === "INR" ? "₹" : `${currency} `) + Math.abs(r).toLocaleString("en-IN");
};
