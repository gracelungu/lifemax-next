import clsx from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: Parameters<typeof clsx>) {
  return twMerge(clsx(inputs));
}

export function clamp(value: number, min = 0, max = 1) {
  return Math.min(Math.max(value, min), max);
}

export function uid() {
  return crypto.randomUUID();
}

export function parseTags(raw: string) {
  return raw
    .split(/,|\n/g)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function trimmed(value: string) {
  return value.trim();
}

export function initials(value: string) {
  const parts = value.split(/\s+/).filter(Boolean).slice(0, 2);
  const text = parts.map((part) => part[0]).join("");
  return text || "LM";
}

export function toDate(value: string | null | undefined) {
  return value ? new Date(value) : null;
}

export function isoNow() {
  return new Date().toISOString();
}

export function startOfDay(value: Date) {
  const result = new Date(value);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function addDays(value: Date, days: number) {
  const result = new Date(value);
  result.setDate(result.getDate() + days);
  return result;
}

export function addMonths(value: Date, months: number) {
  const result = new Date(value);
  result.setMonth(result.getMonth() + months);
  return result;
}

export function differenceInDays(start: Date, end: Date) {
  const diff = startOfDay(end).getTime() - startOfDay(start).getTime();
  return Math.floor(diff / 86400000);
}

export function isSameWeek(left: Date, right: Date) {
  const a = startOfDay(left);
  const b = startOfDay(right);
  const aDay = a.getDay();
  const bDay = b.getDay();
  const aWeekStart = addDays(a, -aDay);
  const bWeekStart = addDays(b, -bDay);
  return aWeekStart.getTime() === bWeekStart.getTime();
}

export function toDateInputValue(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function toDateTimeInputValue(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  const hour = `${date.getHours()}`.padStart(2, "0");
  const minute = `${date.getMinutes()}`.padStart(2, "0");
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

export function fromDateInputValue(value: string) {
  return new Date(`${value}T00:00:00`).toISOString();
}

export function fromDateTimeInputValue(value: string) {
  return new Date(value).toISOString();
}

export function formatMonthDay(value: string | Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric"
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function formatMonthYear(value: string | Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric"
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function formatFullDate(value: string | Date) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium"
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function formatTodayHeadline(value = new Date()) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric"
  }).format(value);
}

export function formatRelative(value: string | Date, reference = new Date()) {
  const formatter = new Intl.RelativeTimeFormat("en-US", { numeric: "auto", style: "long" });
  const date = typeof value === "string" ? new Date(value) : value;
  const days = differenceInDays(date, reference);
  if (Math.abs(days) >= 1) {
    return formatter.format(-days, "day");
  }

  const hours = Math.round((date.getTime() - reference.getTime()) / 3600000);
  if (hours !== 0) {
    return formatter.format(hours, "hour");
  }

  return "today";
}
