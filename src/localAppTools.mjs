import { fetchText } from "./webTools.mjs";

function normalizeBaseUrl(baseUrl) {
  if (!baseUrl) {
    return "http://localhost:4173";
  }

  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("baseUrl must be a valid URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("baseUrl must use http or https.");
  }

  parsed.pathname = "";
  parsed.search = "";
  parsed.hash = "";
  return parsed.toString().replace(/\/$/, "");
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "webmcp-sample/0.1" }
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

export async function searchLocalArticles({ query = "", limit = 5, baseUrl } = {}) {
  const root = normalizeBaseUrl(baseUrl);
  const endpoint = new URL(`${root}/api/articles`);
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("limit", String(Math.max(1, Math.min(20, limit))));

  const payload = await fetchJson(endpoint.toString());
  return {
    baseUrl: root,
    query: payload.query,
    results: payload.results
  };
}

export async function getLocalArticle({ id, baseUrl } = {}) {
  if (!id || !id.trim()) {
    throw new Error("id is required.");
  }

  const root = normalizeBaseUrl(baseUrl);
  const endpoint = `${root}/api/article/${encodeURIComponent(id.trim())}`;
  const payload = await fetchJson(endpoint);

  return {
    baseUrl: root,
    article: payload
  };
}

export async function readLocalArticlePage({ id, baseUrl, maxChars = 4000 } = {}) {
  if (!id || !id.trim()) {
    throw new Error("id is required.");
  }

  const root = normalizeBaseUrl(baseUrl);
  return fetchText({
    url: `${root}/article/${encodeURIComponent(id.trim())}`,
    maxChars
  });
}

export async function listLocalWebMcpTools({ baseUrl } = {}) {
  const root = normalizeBaseUrl(baseUrl);
  const payload = await fetchJson(`${root}/api/tool-definitions`);
  return {
    baseUrl: root,
    tools: payload.tools
  };
}
