import test from "node:test";
import assert from "node:assert/strict";
import { searchLocalArticles } from "../src/localAppTools.mjs";

test("searchLocalArticles validates base URL", async () => {
  await assert.rejects(
    () => searchLocalArticles({ query: "mcp", baseUrl: "notaurl" }),
    /baseUrl must be a valid URL/
  );
});
