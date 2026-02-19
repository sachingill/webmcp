export const ARTICLES = [
  {
    id: "webmcp-basics",
    title: "WebMCP Basics",
    tags: ["mcp", "web", "tools"],
    summary: "Core concepts for exposing web actions as MCP tools.",
    body: "WebMCP is a pattern where browser and web actions are exposed through MCP tools. Agents call tools for search, fetch, extraction, and automation workflows."
  },
  {
    id: "tool-design",
    title: "Designing Reliable MCP Tools",
    tags: ["mcp", "reliability", "engineering"],
    summary: "How to make tools predictable and composable.",
    body: "Reliable MCP tools use strict input schemas, stable output fields, robust timeout handling, and explicit errors. This enables deterministic orchestration in agent pipelines."
  },
  {
    id: "citation-workflow",
    title: "Citation-First Research Workflow",
    tags: ["research", "citations", "agents"],
    summary: "A practical flow for source-backed answers.",
    body: "A citation-first workflow searches candidate sources, fetches text, extracts claims, and cites concrete links in every output. This reduces hallucination risk."
  },
  {
    id: "local-app-integration",
    title: "Integrating a Local Web App with MCP",
    tags: ["integration", "local", "demo"],
    summary: "How MCP tools can leverage your own web application.",
    body: "Expose a local app API such as /api/articles and /api/article/:id. Then implement MCP tools that query these endpoints. This keeps business logic in the app while agents access it through MCP."
  }
];
