import test from "node:test";
import assert from "node:assert/strict";
import { htmlToText } from "../src/webTools.mjs";

test("htmlToText removes scripts, styles, and tags", () => {
  const html = `
    <html>
      <head>
        <style>.x { color: red; }</style>
        <script>console.log('ignore');</script>
      </head>
      <body>
        <h1>Hello &amp; Welcome</h1>
        <p>This is a <strong>test</strong>.</p>
      </body>
    </html>
  `;

  const text = htmlToText(html);
  assert.equal(text, "Hello & Welcome This is a test.");
});

test("htmlToText decodes common entities", () => {
  const html = "<p>&lt;tag&gt; &#39;quoted&#39; &quot;text&quot;</p>";
  assert.equal(htmlToText(html), "<tag> 'quoted' \"text\"");
});
