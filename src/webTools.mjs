const DEFAULT_TIMEOUT_MS = 10000;

function validateHttpUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL. Provide a fully-qualified http(s) URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs are supported.");
  }

  return parsed;
}

function normalizeWhitespace(text) {
  return text
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .trim();
}

function decodeHtmlEntities(text) {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

export function htmlToText(html) {
  const withoutScripts = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ");

  const withoutTags = withoutScripts.replace(/<[^>]+>/g, " ");
  return normalizeWhitespace(decodeHtmlEntities(withoutTags));
}

async function fetchWithTimeout(url, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "webmcp-sample/0.1"
      }
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}.`);
    }

    return response;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchText({ url, maxChars = 4000 }) {
  const parsed = validateHttpUrl(url);
  const response = await fetchWithTimeout(parsed.toString());
  const body = await response.text();
  const text = htmlToText(body);

  return {
    url: parsed.toString(),
    title: extractTitle(body),
    content: text.slice(0, Math.max(1, maxChars)),
    truncated: text.length > maxChars
  };
}

function extractTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) {
    return null;
  }

  return normalizeWhitespace(decodeHtmlEntities(match[1]));
}

export async function extractLinks({ url, limit = 10 }) {
  const parsed = validateHttpUrl(url);
  const response = await fetchWithTimeout(parsed.toString());
  const html = await response.text();

  const hrefPattern = /<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi;
  const deduped = new Set();
  let match;

  while ((match = hrefPattern.exec(html)) !== null) {
    try {
      const absolute = new URL(match[1], parsed).toString();
      deduped.add(absolute);
    } catch {
      // Skip invalid href values.
    }

    if (deduped.size >= limit) {
      break;
    }
  }

  return {
    url: parsed.toString(),
    links: Array.from(deduped).slice(0, limit)
  };
}

export async function searchWikipedia({ query, limit = 5 }) {
  if (!query || !query.trim()) {
    throw new Error("query is required.");
  }

  const endpoint = new URL("https://en.wikipedia.org/w/api.php");
  endpoint.searchParams.set("action", "opensearch");
  endpoint.searchParams.set("search", query.trim());
  endpoint.searchParams.set("limit", String(Math.max(1, Math.min(20, limit))));
  endpoint.searchParams.set("namespace", "0");
  endpoint.searchParams.set("format", "json");

  const response = await fetchWithTimeout(endpoint.toString());
  const payload = await response.json();

  const results = payload[1].map((title, idx) => ({
    title,
    summary: payload[2][idx],
    url: payload[3][idx]
  }));

  return {
    query: query.trim(),
    results
  };
}
