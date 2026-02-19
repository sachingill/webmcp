import { once } from "node:events";
import { spawn } from "node:child_process";

export class McpClient {
  constructor(command, args) {
    this.proc = spawn(command, args, {
      stdio: ["pipe", "pipe", "pipe"]
    });
    this.nextId = 1;
    this.pending = new Map();
    this.buffer = Buffer.alloc(0);
    this.stderr = "";

    this.proc.stdout.on("data", chunk => this.onData(chunk));
    this.proc.stderr.on("data", chunk => {
      this.stderr += chunk.toString("utf8");
    });

    this.proc.on("exit", code => {
      for (const { reject } of this.pending.values()) {
        reject(new Error(`MCP server exited early with code ${code}`));
      }
      this.pending.clear();
    });
  }

  onData(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);

    while (true) {
      const headerEnd = this.buffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) {
        return;
      }

      const header = this.buffer.slice(0, headerEnd).toString("utf8");
      const match = header.match(/Content-Length:\s*(\d+)/i);
      if (!match) {
        throw new Error("Invalid MCP response header: missing Content-Length");
      }

      const contentLength = Number(match[1]);
      const bodyStart = headerEnd + 4;
      const bodyEnd = bodyStart + contentLength;
      if (this.buffer.length < bodyEnd) {
        return;
      }

      const body = this.buffer.slice(bodyStart, bodyEnd).toString("utf8");
      this.buffer = this.buffer.slice(bodyEnd);
      const payload = JSON.parse(body);

      if (payload.id !== undefined && this.pending.has(payload.id)) {
        const { resolve, reject } = this.pending.get(payload.id);
        this.pending.delete(payload.id);
        if (payload.error) {
          reject(new Error(payload.error.message || "MCP error"));
        } else {
          resolve(payload.result);
        }
      }
    }
  }

  writeMessage(message) {
    const body = Buffer.from(JSON.stringify(message), "utf8");
    const header = Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, "utf8");
    this.proc.stdin.write(Buffer.concat([header, body]));
  }

  request(method, params = {}) {
    const id = this.nextId++;
    const message = { jsonrpc: "2.0", id, method, params };

    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.writeMessage(message);
    });
  }

  notify(method, params = {}) {
    this.writeMessage({ jsonrpc: "2.0", method, params });
  }

  async close() {
    if (!this.proc.killed) {
      this.proc.kill("SIGTERM");
      await once(this.proc, "exit");
    }
  }
}

function parseToolTextResult(result) {
  const block = result?.content?.find(item => item.type === "text");
  if (!block?.text) {
    throw new Error("Tool result did not include a text content block.");
  }

  try {
    return JSON.parse(block.text);
  } catch {
    return { raw: block.text };
  }
}

export async function runMcpDemoFlow({
  baseUrl,
  query = "mcp",
  limit = 3,
  maxChars = 260,
  clientInfo = { name: "browser-demo", version: "0.1.0" },
  mcpServerPath = "/Users/sachingill/project/code/ai/webmcp/src/server.mjs"
}) {
  if (!baseUrl) {
    throw new Error("baseUrl is required");
  }

  const steps = [];
  const client = new McpClient("node", [mcpServerPath]);

  async function step(name, request, exec) {
    const item = { name, request, ok: false };
    steps.push(item);
    const response = await exec();
    item.response = response;
    item.ok = true;
    return response;
  }

  try {
    const init = await step(
      "initialize",
      {
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo
        }
      },
      () =>
        client.request("initialize", {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo
        })
    );

    steps.push({
      name: "notifications/initialized",
      request: { method: "notifications/initialized", params: {} },
      response: { sent: true },
      ok: true
    });
    client.notify("notifications/initialized", {});

    const list = await step(
      "tools/list",
      { method: "tools/list", params: {} },
      () => client.request("tools/list", {})
    );

    const advertisedRaw = await step(
      "tools/call webapp.list_webmcp_tools",
      {
        method: "tools/call",
        params: {
          name: "webapp.list_webmcp_tools",
          arguments: { baseUrl }
        }
      },
      () =>
        client.request("tools/call", {
          name: "webapp.list_webmcp_tools",
          arguments: { baseUrl }
        })
    );
    const advertised = parseToolTextResult(advertisedRaw);

    const searchRaw = await step(
      "tools/call webapp.search_articles",
      {
        method: "tools/call",
        params: {
          name: "webapp.search_articles",
          arguments: { baseUrl, query, limit }
        }
      },
      () =>
        client.request("tools/call", {
          name: "webapp.search_articles",
          arguments: { baseUrl, query, limit }
        })
    );
    const search = parseToolTextResult(searchRaw);

    const articleId = search.results?.[0]?.id;
    if (!articleId) {
      throw new Error("No article results returned from search.");
    }

    const articleRaw = await step(
      "tools/call webapp.get_article",
      {
        method: "tools/call",
        params: {
          name: "webapp.get_article",
          arguments: { baseUrl, id: articleId }
        }
      },
      () =>
        client.request("tools/call", {
          name: "webapp.get_article",
          arguments: { baseUrl, id: articleId }
        })
    );
    const article = parseToolTextResult(articleRaw);

    const pageRaw = await step(
      "tools/call webapp.read_article_page",
      {
        method: "tools/call",
        params: {
          name: "webapp.read_article_page",
          arguments: { baseUrl, id: articleId, maxChars }
        }
      },
      () =>
        client.request("tools/call", {
          name: "webapp.read_article_page",
          arguments: { baseUrl, id: articleId, maxChars }
        })
    );
    const page = parseToolTextResult(pageRaw);

    return {
      ok: true,
      summary: {
        server: init.serverInfo,
        toolCount: list.tools?.length ?? 0,
        advertisedTools: advertised.tools?.map(tool => tool.name) ?? [],
        topResultIds: search.results?.map(item => item.id) ?? [],
        selectedArticle: article.article?.id ?? null,
        pagePreview: (page.content || "").slice(0, 180)
      },
      steps
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    steps.push({ name: "error", ok: false, response: { message } });
    return {
      ok: false,
      error: message,
      stderr: client.stderr,
      steps
    };
  } finally {
    await client.close().catch(() => {});
  }
}
