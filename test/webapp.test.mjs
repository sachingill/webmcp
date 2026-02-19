import test from "node:test";
import assert from "node:assert/strict";
import { renderDemoPage, renderHome } from "../src/webapp.mjs";

test("renderHome includes declarative WebMCP form attributes", () => {
  const html = renderHome();
  assert.match(html, /toolname="search_articles"/);
  assert.match(html, /tooldescription="Search Knowledge Hub articles by keyword."/);
  assert.match(html, /toolparamdescription="Keyword to search across title, summary, body, and tags."/);
});

test("renderHome includes imperative WebMCP registration", () => {
  const html = renderHome();
  assert.match(html, /navigator\.modelContext/);
  assert.match(html, /registerTool\(/);
  assert.match(html, /name: 'get_article_details'/);
});

test("renderDemoPage exposes browser-driven MCP runner", () => {
  const html = renderDemoPage();
  assert.match(html, /Browser-Driven MCP Demo/);
  assert.match(html, /Run MCP Flow/);
  assert.match(html, /\/api\/demo\/run/);
});
