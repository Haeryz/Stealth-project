export function decodeHtml(input: string): string {
  return input
    .replace(/&#x2F;/gi, "/")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#x27;/gi, "'")
    .replace(/&#x2B;/gi, "+");
}

export function stripTags(input: string): string {
  return decodeHtml(input.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^a-z0-9#\s-]/g, " ")
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3);
}

export function safeDate(input: string | null): string | null {
  if (!input) {
    return null;
  }

  const normalized = input.replace(/\?/g, "").replace(/\s+/g, " ").trim();
  const ts = Date.parse(normalized);

  if (Number.isNaN(ts)) {
    return null;
  }

  return new Date(ts).toISOString();
}

export function nowIso(): string {
  return new Date().toISOString();
}
