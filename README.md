# WebMCP Sample: Web App + MCP Integration

This project demonstrates two layers together:
- a **sample web application** that exposes WebMCP-friendly interfaces
- an **MCP server** that can leverage the web app as callable tools

## Why this shape

Based on the Chrome WebMCP early-preview direction, this demo includes both recommended patterns:
- **Declarative tools** in HTML forms (tool metadata attributes)
- **Imperative tools** via `navigator.modelContext.registerTool(...)`

References:
- [Chrome Dev Blog: Introduce your website to AI agents with WebMCP](https://developer.chrome.com/blog/webmcp-epp)
- [Reddit discussion](https://www.reddit.com/r/webdev/comments/1r8501q/chrome_146_just_added_webmcp_and_its_actually/)
- [Medium commentary](https://medium.com/reading-sh/chromes-webmcp-makes-ai-agents-stop-pretending-e8c7da1ba650)

## Use Case

**Knowledge Hub Assistant**

A local knowledge-base app serves article APIs and pages. Agents can consume it through:
- browser-native WebMCP features (when available)
- classic MCP tools exposed by `src/server.mjs`

## Architecture

### Web app (`src/webapp.mjs`)
- HTML pages:
  - `GET /`
  - `GET /demo`
  - `GET /article/:id`
- JSON APIs:
  - `GET /api/articles?q=&limit=`
  - `GET /api/article/:id`
  - `GET /api/tool-definitions`
  - `POST /api/demo/run`
- WebMCP-oriented implementation:
  - declarative form attributes: `toolname`, `tooldescription`, `toolparamdescription`, `toolautosubmit`
  - imperative tool registration: `navigator.modelContext.registerTool(...)`

### MCP server (`src/server.mjs`)
- app-backed tools:
  - `webapp.search_articles`
  - `webapp.get_article`
  - `webapp.read_article_page`
  - `webapp.list_webmcp_tools`
- generic tools:
  - `web.search_wikipedia`
  - `web.fetch_text`
  - `web.extract_links`

## Run the Demo

Terminal 1 (web app):

```bash
npm run start:webapp
```

Terminal 2 (MCP server):

```bash
npm start
```

Web app URL: `http://localhost:4173`

Browser-driven demo URL: `http://localhost:4173/demo`

## Full End-to-End Demo (Single Command)

This command launches a temporary local web app, starts the MCP server, performs:
- `initialize`
- `tools/list`
- `webapp.list_webmcp_tools`
- `webapp.search_articles`
- `webapp.get_article`
- `webapp.read_article_page`

and then shuts everything down.

```bash
npm run demo:e2e
```

## Browser-Driven Demo

1. Start the web app:

```bash
npm run start:webapp
```

2. Open `http://localhost:4173/demo`
3. Click **Run MCP Flow**
4. Review:
- summary (server info, discovered tools, selected article, preview)
- full step logs with MCP requests/responses

## MCP Client Config Example

```json
{
  "mcpServers": {
    "webmcp-sample": {
      "command": "node",
      "args": ["/Users/sachingill/project/code/ai/webmcp/src/server.mjs"]
    }
  }
}
```

## Suggested MCP Calls

1. Discover what the app advertises for WebMCP:

```json
{
  "name": "webapp.list_webmcp_tools",
  "arguments": {
    "baseUrl": "http://localhost:4173"
  }
}
```

2. Search app content:

```json
{
  "name": "webapp.search_articles",
  "arguments": {
    "query": "mcp",
    "baseUrl": "http://localhost:4173",
    "limit": 3
  }
}
```

3. Fetch one article:

```json
{
  "name": "webapp.get_article",
  "arguments": {
    "id": "local-app-integration",
    "baseUrl": "http://localhost:4173"
  }
}
```

4. Read rendered article page text:

```json
{
  "name": "webapp.read_article_page",
  "arguments": {
    "id": "local-app-integration",
    "baseUrl": "http://localhost:4173",
    "maxChars": 1200
  }
}
```

## Test

```bash
npm test
```

## Notes

- WebMCP APIs in Chrome are early preview and browser-dependent.
- This demo includes runtime fallbacks when `navigator.modelContext` is unavailable.
