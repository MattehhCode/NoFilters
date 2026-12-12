export type LogLevel = "info" | "warn" | "error";

export function logEvent(level: LogLevel, message: string, context: Record<string, unknown> = {}) {
  const event = {
    timestamp: new Date().toISOString(),
    level,
    message,
    service: "no-filters-web",
    ...context,
  };
  if (level === "error") console.error(JSON.stringify(event));
  else if (level === "warn") console.warn(JSON.stringify(event));
  else console.info(JSON.stringify(event));
}
