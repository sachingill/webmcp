import http from "node:http";
import { fileURLToPath } from "node:url";
import { ARTICLES } from "./sampleData.mjs";
import { runMcpDemoFlow } from "./mcpFlow.mjs";

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "127.0.0.1";

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function sendHtml(res, status, html) {
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": Buffer.byteLength(html)
  });
  res.end(html);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function findArticles(query, limit = 10) {
  const q = (query || "").trim().toLowerCase();
  const filtered = q
    ? ARTICLES.filter(article => {
        const haystack = [article.title, article.summary, article.body, article.tags.join(" ")]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
    : ARTICLES;

  return filtered.slice(0, Math.max(1, limit)).map(({ id, title, summary, tags }) => ({
    id,
    title,
    summary,
    tags
  }));
}

function getToolDefinitions() {
  return [
    {
      name: "search_articles",
      description: "Search Knowledge Hub articles by keyword.",
      source: "declarative-form",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Article search query" },
          limit: { type: "integer", minimum: 1, maximum: 20, default: 5 }
        }
      }
    },
    {
      name: "get_article_details",
      description: "Fetch one article by id.",
      source: "imperative-registerTool",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string", description: "Article id (slug)" }
        },
        required: ["id"]
      }
    }
  ];
}

export function renderHome() {
  const cards = ARTICLES.map(
    article =>
      `<article class="card"><h3><a href="/article/${encodeURIComponent(article.id)}">${escapeHtml(article.title)}</a></h3><p>${escapeHtml(article.summary)}</p></article>`
  ).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>WebMCP Knowledge Hub</title>
  <style>
    :root {
      --bg: #f8f4ea;
      --card: #fffdf8;
      --text: #1f2a37;
      --muted: #5b6676;
      --accent: #0d6b5f;
      --line: #e5dccc;
    }
    body { margin: 0; font-family: Georgia, "Times New Roman", serif; color: var(--text); background: radial-gradient(circle at top left, #fff7df, var(--bg)); }
    main { max-width: 880px; margin: 0 auto; padding: 32px 20px 60px; }
    h1 { font-size: 2.1rem; margin: 0 0 8px; }
    h2 { font-size: 1.2rem; margin: 0 0 12px; }
    p.lead { margin: 0 0 20px; color: var(--muted); }
    .panel { border: 1px solid var(--line); border-radius: 12px; background: var(--card); padding: 14px; margin-bottom: 16px; }
    form { display: grid; grid-template-columns: 1fr auto auto; gap: 8px; align-items: center; }
    input { border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; font: inherit; }
    button { border: 0; border-radius: 8px; padding: 10px 16px; font: inherit; background: var(--accent); color: white; cursor: pointer; }
    pre { margin: 12px 0 0; background: #f3ece0; border-radius: 8px; padding: 10px; overflow: auto; color: #1d2731; }
    .grid { display: grid; gap: 12px; }
    .card { border: 1px solid var(--line); background: var(--card); padding: 14px; border-radius: 10px; }
    .card h3 { margin: 0 0 8px; }
    .card a { color: var(--accent); text-decoration: none; }
    .card a:hover { text-decoration: underline; }
    .small { color: var(--muted); font-size: 0.95rem; }
    @media (max-width: 720px) {
      form { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <main>
    <h1>WebMCP Knowledge Hub</h1>
    <p class="lead">Sample app showing both WebMCP APIs: declarative forms and imperative tool registration.</p>

    <section class="panel">
      <h2>Declarative Tool (Form)</h2>
      <p class="small">This form is annotated so browser agents can discover and invoke it as a tool.</p>
      <form id="search-form" toolname="search_articles" tooldescription="Search Knowledge Hub articles by keyword." toolautosubmit>
        <input name="query" placeholder="Search term (e.g. mcp)" toolparamdescription="Keyword to search across title, summary, body, and tags." />
        <input name="limit" type="number" min="1" max="20" value="5" toolparamdescription="Maximum result count." />
        <button type="submit">Search</button>
      </form>
      <p id="status" class="small">Checking WebMCP availability...</p>
      <pre id="results">{ "info": "Submit the form to query /api/articles" }</pre>
    </section>

    <section class="grid">${cards}</section>
  </main>

  <script>
    const form = document.getElementById('search-form');
    const statusEl = document.getElementById('status');
    const output = document.getElementById('results');

    function writeOutput(value) {
      output.textContent = JSON.stringify(value, null, 2);
    }

    async function searchArticles(query, limit) {
      const endpoint = '/api/articles?q=' + encodeURIComponent(query) + '&limit=' + encodeURIComponent(String(limit));
      const res = await fetch(endpoint);
      if (!res.ok) {
        throw new Error('Search failed with status ' + res.status);
      }
      return res.json();
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();

      const formData = new FormData(form);
      const query = String(formData.get('query') || '').trim();
      const limit = Number(formData.get('limit') || 5);

      try {
        const payload = await searchArticles(query, Number.isFinite(limit) ? limit : 5);
        writeOutput(payload);

        if (event.agentInvoked === true && typeof event.respondWith === 'function') {
          event.respondWith({
            content: [
              {
                type: 'text',
                text: JSON.stringify(payload)
              }
            ]
          });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const errorPayload = { error: message };
        writeOutput(errorPayload);

        if (event.agentInvoked === true && typeof event.respondWith === 'function') {
          event.respondWith({
            content: [
              {
                type: 'text',
                text: JSON.stringify(errorPayload)
              }
            ]
          });
        }
      }
    });

    async function registerImperativeTool() {
      const mc = navigator.modelContext;
      if (!mc || typeof mc.registerTool !== 'function') {
        statusEl.textContent = 'WebMCP API not detected in this browser. Declarative annotations are still in the page source.';
        return;
      }

      await mc.registerTool({
        name: 'get_article_details',
        description: 'Fetch one Knowledge Hub article by id.',
        inputSchema: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              description: 'Article id, e.g. local-app-integration'
            }
          },
          required: ['id']
        },
        execute: async ({ id }) => {
          const res = await fetch('/api/article/' + encodeURIComponent(String(id || '')));
          const payload = res.ok ? await res.json() : { error: 'Article not found', id };
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(payload)
              }
            ]
          };
        }
      });

      statusEl.textContent = 'WebMCP imperative tool registered: get_article_details';
    }

    registerImperativeTool().catch(err => {
      statusEl.textContent = 'WebMCP registration failed: ' + (err instanceof Error ? err.message : String(err));
    });
  </script>
</body>
</html>`;
}

function renderArticle(article) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(article.title)}</title>
  <style>
    body { font-family: Georgia, "Times New Roman", serif; margin: 0; background: #fcfaf4; color: #1f2a37; }
    main { max-width: 760px; margin: 0 auto; padding: 28px 20px 60px; }
    a { color: #0d6b5f; }
    .meta { color: #5b6676; }
  </style>
</head>
<body>
  <main>
    <p><a href="/">Back</a></p>
    <h1>${escapeHtml(article.title)}</h1>
    <p class="meta">Tags: ${escapeHtml(article.tags.join(", "))}</p>
    <p>${escapeHtml(article.summary)}</p>
    <p>${escapeHtml(article.body)}</p>
  </main>
</body>
</html>`;
}

export function renderDemoPage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>WebMCP Browser Demo</title>
  <style>
    :root {
      --bg: #f4f7f1;
      --panel: #ffffff;
      --line: #d7e2d0;
      --text: #182027;
      --muted: #55606d;
      --accent: #0d6b5f;
    }
    body { margin: 0; font-family: "Palatino Linotype", Palatino, serif; color: var(--text); background: linear-gradient(170deg, #eff6e8, #f7faf3); }
    main { max-width: 980px; margin: 0 auto; padding: 30px 18px 60px; }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
    .top a { color: var(--accent); }
    .panel { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 14px; margin-bottom: 12px; }
    .controls { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    input, button { font: inherit; }
    input { border: 1px solid var(--line); border-radius: 8px; padding: 9px 11px; min-width: 220px; }
    button { border: 0; border-radius: 8px; padding: 10px 14px; background: var(--accent); color: white; cursor: pointer; }
    button:disabled { opacity: 0.7; cursor: not-allowed; }
    .muted { color: var(--muted); }
    .ok { color: #0a7040; }
    .err { color: #b91c1c; }
    .step { border-top: 1px dashed var(--line); padding-top: 10px; margin-top: 10px; }
    pre { margin: 8px 0 0; background: #f3f7ee; border-radius: 8px; padding: 10px; overflow: auto; font-size: 0.9rem; }
  </style>
</head>
<body>
  <main>
    <div class="top">
      <h1>Browser-Driven MCP Demo</h1>
      <a href="/">Back to app</a>
    </div>
    <section class="panel">
      <p class="muted">Runs the real MCP sequence from this server and prints request/response logs per step.</p>
      <div class="controls">
        <input id="query" value="mcp" />
        <button id="run">Run MCP Flow</button>
      </div>
      <p id="status" class="muted">Ready.</p>
    </section>
    <section id="output" class="panel">
      <p class="muted">No run yet.</p>
    </section>
  </main>
  <script>
    const runBtn = document.getElementById('run');
    const queryInput = document.getElementById('query');
    const statusEl = document.getElementById('status');
    const outputEl = document.getElementById('output');

    function esc(text) {
      return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function blockJson(obj) {
      return '<pre>' + esc(JSON.stringify(obj, null, 2)) + '</pre>';
    }

    async function runDemo() {
      runBtn.disabled = true;
      statusEl.textContent = 'Running MCP flow...';
      outputEl.innerHTML = '<p class=\"muted\">Executing...</p>';

      try {
        const res = await fetch('/api/demo/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: String(queryInput.value || '').trim() || 'mcp' })
        });
        const payload = await res.json();

        statusEl.innerHTML = payload.ok
          ? '<span class=\"ok\">Completed successfully.</span>'
          : '<span class=\"err\">Failed: ' + esc(payload.error || 'unknown') + '</span>';

        let html = '';
        if (payload.summary) {
          html += '<h2>Summary</h2>' + blockJson(payload.summary);
        }

        html += '<h2>Step Logs</h2>';
        for (const step of payload.steps || []) {
          html += '<div class=\"step\">';
          html += '<strong>' + esc(step.name || 'step') + '</strong> ';
          html += step.ok ? '<span class=\"ok\">OK</span>' : '<span class=\"err\">ERROR</span>';
          if (step.request) {
            html += '<p class=\"muted\">Request</p>' + blockJson(step.request);
          }
          if (step.response) {
            html += '<p class=\"muted\">Response</p>' + blockJson(step.response);
          }
          html += '</div>';
        }

        outputEl.innerHTML = html || '<p class=\"muted\">No output generated.</p>';
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        statusEl.innerHTML = '<span class=\"err\">Request failed: ' + esc(message) + '</span>';
        outputEl.innerHTML = '';
      } finally {
        runBtn.disabled = false;
      }
    }

    runBtn.addEventListener('click', runDemo);
  </script>
</body>
</html>`;
}

export function createServer() {
  return http.createServer((req, res) => {
    const requestUrl = new URL(req.url || "/", `http://${req.headers.host || `localhost:${PORT}`}`);

    if (requestUrl.pathname === "/") {
      sendHtml(res, 200, renderHome());
      return;
    }

    if (requestUrl.pathname === "/demo") {
      sendHtml(res, 200, renderDemoPage());
      return;
    }

    if (requestUrl.pathname === "/api/articles") {
      const q = requestUrl.searchParams.get("q") || "";
      const limit = Number(requestUrl.searchParams.get("limit") || 10);
      sendJson(res, 200, {
        query: q,
        results: findArticles(q, Number.isFinite(limit) ? Math.max(1, Math.min(20, limit)) : 10)
      });
      return;
    }

    if (requestUrl.pathname === "/api/article/") {
      sendJson(res, 400, { error: "Article id is required" });
      return;
    }

    if (requestUrl.pathname.startsWith("/api/article/")) {
      const id = decodeURIComponent(requestUrl.pathname.replace("/api/article/", ""));
      const article = ARTICLES.find(x => x.id === id);
      if (!article) {
        sendJson(res, 404, { error: "Article not found" });
        return;
      }
      sendJson(res, 200, article);
      return;
    }

    if (requestUrl.pathname === "/api/tool-definitions") {
      sendJson(res, 200, { tools: getToolDefinitions() });
      return;
    }

    if (requestUrl.pathname === "/api/demo/run" && req.method === "POST") {
      let body = "";
      req.on("data", chunk => {
        body += chunk.toString("utf8");
      });
      req.on("end", async () => {
        let parsed = {};
        try {
          parsed = body ? JSON.parse(body) : {};
        } catch {
          sendJson(res, 400, { ok: false, error: "Invalid JSON body" });
          return;
        }

        const baseUrl = `http://${req.headers.host || `localhost:${PORT}`}`;
        try {
          const result = await runMcpDemoFlow({
            baseUrl,
            query: parsed.query || "mcp",
            limit: 3,
            maxChars: 260,
            clientInfo: { name: "browser-demo", version: "0.1.0" }
          });
          sendJson(res, result.ok ? 200 : 500, result);
        } catch (error) {
          sendJson(res, 500, {
            ok: false,
            error: error instanceof Error ? error.message : String(error)
          });
        }
      });
      return;
    }

    if (requestUrl.pathname.startsWith("/article/")) {
      const id = decodeURIComponent(requestUrl.pathname.replace("/article/", ""));
      const article = ARTICLES.find(x => x.id === id);
      if (!article) {
        sendHtml(res, 404, "<h1>Not found</h1>");
        return;
      }
      sendHtml(res, 200, renderArticle(article));
      return;
    }

    sendHtml(res, 404, "<h1>Not found</h1>");
  });
}

const invokedAsScript = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (invokedAsScript) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    process.stdout.write(`Web app running at http://${HOST}:${PORT}\n`);
  });
}
