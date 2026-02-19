import process from "node:process";
import { createServer } from "../src/webapp.mjs";
import { runMcpDemoFlow } from "../src/mcpFlow.mjs";

async function startWebApp() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Unable to determine web app address.");
  }

  const baseUrl = `http://127.0.0.1:${address.port}`;
  return { server, baseUrl };
}

async function run() {
  const { server, baseUrl } = await startWebApp();

  try {
    console.log("Web app started:", baseUrl);
    const result = await runMcpDemoFlow({
      baseUrl,
      query: "mcp",
      limit: 3,
      maxChars: 260,
      clientInfo: { name: "e2e-demo", version: "0.1.0" }
    });

    if (!result.ok) {
      throw new Error(result.error || "Unknown flow error");
    }

    console.log("MCP initialize ok:", result.summary.server?.name, result.summary.server?.version);
    console.log("Tools exposed:", result.summary.toolCount);
    console.log("Web app advertised tools:", result.summary.advertisedTools.join(", "));
    console.log("Search results:", result.summary.topResultIds.join(", "));
    console.log("Fetched article:", result.summary.selectedArticle);
    console.log("Page text preview:", result.summary.pagePreview);
    console.log("E2E demo completed successfully.");
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(err => {
  console.error("E2E demo failed:", err.message);
  process.exitCode = 1;
});
