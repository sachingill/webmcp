import { extractLinks, fetchText, searchWikipedia } from "./webTools.mjs";
import {
  getLocalArticle,
  listLocalWebMcpTools,
  readLocalArticlePage,
  searchLocalArticles
} from "./localAppTools.mjs";

const SERVER_INFO = {
  name: "webmcp-sample",
  version: "0.1.0"
};

const TOOLS = [
  {
    name: "web.search_wikipedia",
    description: "Search Wikipedia and return top matching pages.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search phrase" },
        limit: { type: "integer", minimum: 1, maximum: 20, default: 5 }
      },
      required: ["query"]
    }
  },
  {
    name: "web.fetch_text",
    description: "Fetch a web page and return cleaned text content.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", format: "uri" },
        maxChars: { type: "integer", minimum: 1, maximum: 20000, default: 4000 }
      },
      required: ["url"]
    }
  },
  {
    name: "web.extract_links",
    description: "Extract absolute links from a web page.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", format: "uri" },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 10 }
      },
      required: ["url"]
    }
  },
  {
    name: "webapp.search_articles",
    description: "Search articles from the sample local web app API.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search phrase" },
        limit: { type: "integer", minimum: 1, maximum: 20, default: 5 },
        baseUrl: { type: "string", description: "Web app base URL" }
      }
    }
  },
  {
    name: "webapp.get_article",
    description: "Get a full article by id from the sample local web app API.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Article id" },
        baseUrl: { type: "string", description: "Web app base URL" }
      },
      required: ["id"]
    }
  },
  {
    name: "webapp.read_article_page",
    description: "Read cleaned text from the web app's article HTML page.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Article id" },
        baseUrl: { type: "string", description: "Web app base URL" },
        maxChars: { type: "integer", minimum: 1, maximum: 20000, default: 4000 }
      },
      required: ["id"]
    }
  },
  {
    name: "webapp.list_webmcp_tools",
    description: "List the WebMCP-oriented tool definitions advertised by the sample web app.",
    inputSchema: {
      type: "object",
      properties: {
        baseUrl: { type: "string", description: "Web app base URL" }
      }
    }
  }
];

function writeMessage(message) {
  const body = JSON.stringify(message);
  const header = `Content-Length: ${Buffer.byteLength(body, "utf8")}\r\n\r\n`;
  process.stdout.write(header + body);
}

function writeResult(id, result) {
  writeMessage({ jsonrpc: "2.0", id, result });
}

function writeError(id, code, message, data) {
  writeMessage({
    jsonrpc: "2.0",
    id,
    error: { code, message, data }
  });
}

function toolOutput(data) {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(data, null, 2)
      }
    ]
  };
}

async function callTool(name, args) {
  if (name === "web.search_wikipedia") {
    return toolOutput(await searchWikipedia(args ?? {}));
  }

  if (name === "web.fetch_text") {
    return toolOutput(await fetchText(args ?? {}));
  }

  if (name === "web.extract_links") {
    return toolOutput(await extractLinks(args ?? {}));
  }

  if (name === "webapp.search_articles") {
    return toolOutput(await searchLocalArticles(args ?? {}));
  }

  if (name === "webapp.get_article") {
    return toolOutput(await getLocalArticle(args ?? {}));
  }

  if (name === "webapp.read_article_page") {
    return toolOutput(await readLocalArticlePage(args ?? {}));
  }

  if (name === "webapp.list_webmcp_tools") {
    return toolOutput(await listLocalWebMcpTools(args ?? {}));
  }

  throw new Error(`Unknown tool: ${name}`);
}

async function handleRequest(request) {
  const { id, method, params } = request;

  try {
    if (method === "initialize") {
      writeResult(id, {
        protocolVersion: "2024-11-05",
        capabilities: {
          tools: {
            listChanged: false
          }
        },
        serverInfo: SERVER_INFO
      });
      return;
    }

    if (method === "tools/list") {
      writeResult(id, { tools: TOOLS });
      return;
    }

    if (method === "tools/call") {
      const result = await callTool(params?.name, params?.arguments);
      writeResult(id, result);
      return;
    }

    if (method === "notifications/initialized") {
      return;
    }

    writeError(id ?? null, -32601, `Method not found: ${method}`);
  } catch (err) {
    writeError(id ?? null, -32000, err instanceof Error ? err.message : String(err));
  }
}

let buffer = "";

process.stdin.setEncoding("utf8");
process.stdin.on("data", async chunk => {
  buffer += chunk;

  while (true) {
    const headerEnd = buffer.indexOf("\r\n\r\n");
    if (headerEnd === -1) {
      return;
    }

    const header = buffer.slice(0, headerEnd);
    const lengthMatch = header.match(/Content-Length:\s*(\d+)/i);
    if (!lengthMatch) {
      buffer = "";
      return;
    }

    const contentLength = Number(lengthMatch[1]);
    const bodyStart = headerEnd + 4;
    const bodyEnd = bodyStart + contentLength;

    if (buffer.length < bodyEnd) {
      return;
    }

    const body = buffer.slice(bodyStart, bodyEnd);
    buffer = buffer.slice(bodyEnd);

    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch {
      writeError(null, -32700, "Invalid JSON.");
      continue;
    }

    await handleRequest(parsed);
  }
});

process.stdin.on("end", () => process.exit(0));
