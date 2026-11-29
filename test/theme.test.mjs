/**
 * The light and dark mode switch: HintWise's shared switch (pisanuw/claude-built-apps
 * platform/src/theme/, README "The values"). public/static/hw-theme.js and
 * public/static/hw-theme-init.js are copies, byte for byte; the CSP allows scripts from 'self'
 * only, so the head script is the file form, loaded first in every page's <head>.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { cellColor, heatColor } from "../public/static/ui-utils.mjs";

const HW_THEME_SHA256 = "8e78682bb6c0f0a30c20687122363ec3a5bf020df14faaa5235a99d065d71d9c";
const THEME_INIT_CSP = "'sha256-GhyjaPQKUCt6Zif2GMbTG7M6cUY6iW77/obk7CBvquk='";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const sha = (data, enc) => createHash("sha256").update(data).digest(enc);
const PAGES = readdirSync(new URL("../public/", import.meta.url)).filter((f) =>
  f.endsWith(".html")
);
const css = read("public/static/style.css").replace(/\/\*[\s\S]*?\*\//g, "");

const ATTR = /@media\s+screen\s*\{\s*:root\[data-theme="dark"\]\s*\{([^}]*)\}\s*\}/;
const DEVICE =
  /@media\s+screen\s+and\s+\(prefers-color-scheme:\s*dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}\s*\}/;

describe("the light and dark mode switch", () => {
  it("hw-theme.js and hw-theme-init.js are the platform copies, unchanged", () => {
    assert.equal(
      sha(readFileSync(new URL("../public/static/hw-theme.js", import.meta.url)), "hex"),
      HW_THEME_SHA256
    );
    const init = readFileSync(new URL("../public/static/hw-theme-init.js", import.meta.url));
    assert.equal(`'sha256-${sha(init, "base64")}'`, THEME_INIT_CSP);
  });

  it("every page loads the head script first, before the stylesheet, and hw-theme.js", () => {
    assert.ok(PAGES.length >= 18);
    for (const page of PAGES) {
      const html = read(`public/${page}`);
      const head = html.slice(html.indexOf("<head>") + 6, html.indexOf("</head>"));
      assert.ok(
        head.trimStart().startsWith('<script src="/static/hw-theme-init.js"></script>'),
        `${page}: the head script is not first`
      );
      assert.ok(head.includes('<script defer src="/static/hw-theme.js"></script>'), page);
      assert.ok(
        !/<script>[^<]*hw-theme/.test(html),
        `${page}: an inline copy, which the CSP blocks`
      );
    }
  });

  it("every navbar has one switch, after the brand and before the account links", () => {
    const layout = read("public/static/layout.js");
    const navs = PAGES.map((page) => [page, read(`public/${page}`)]).map(([page, html]) => [
      page,
      html.includes("data-shared-nav")
        ? layout
        : (html.match(/<nav class="navbar">[\s\S]*?<\/nav>/)?.[0] ?? ""),
    ]);
    for (const [page, nav] of navs) {
      assert.equal(nav.match(/<hw-theme-toggle><\/hw-theme-toggle>/g)?.length, 1, page);
      const at = nav.indexOf("<hw-theme-toggle>");
      assert.ok(nav.indexOf("nav-brand") < at, `${page}: the switch should come after the brand`);
      const links = nav.indexOf('class="nav-links"');
      assert.ok(
        links === -1 || at < links,
        `${page}: the switch should come before the account links`
      );
    }
  });

  it("the two dark blocks hold the same values", () => {
    const norm = (m) => m?.[1].replace(/\s+/g, " ").trim();
    assert.ok(norm(css.match(ATTR)));
    assert.equal(norm(css.match(DEVICE)), norm(css.match(ATTR)));
  });

  it("prints with the light set and without the switch", () => {
    const rest = css.replace(ATTR, "").replace(DEVICE, "");
    assert.doesNotMatch(rest, /data-theme|prefers-color-scheme/);
    assert.match(
      css,
      /@media print\s*\{\s*hw-theme-toggle\s*\{\s*display:\s*none\s*!important;\s*\}/
    );
  });

  it("writes no colour outside the token blocks, except the navbar's white overlays and shadows", () => {
    const rest = css
      .replace(ATTR, "")
      .replace(DEVICE, "")
      .replace(/:root\s*\{[^}]*\}/g, "");
    const found = [];
    for (const [, selectors, body] of rest.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const decl of body.split(";")) {
        if (
          !/#[0-9a-f]{3,8}\b|\b(?:white|black)\b(?![\w-])|rgba?\(/i.test(
            decl.replace(/white-space/g, "")
          )
        )
          continue;
        // Shadows and the translucent white on the navbar, which is navy in both themes.
        if (
          /^\s*box-shadow:/.test(decl) ||
          /rgba\(255, 255, 255, [\d.]+\)/.test(decl) ||
          /rgba\(0, 0, 0, [\d.]+\)/.test(decl)
        )
          continue;
        found.push(`${selectors.trim()}: ${decl.trim()}`);
      }
    }
    assert.deepEqual(found, []);
  });

  it("links in running text are underlined in dark, where link and text are both pale", () => {
    assert.match(css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? "", /--text-link-line:\s*none;/);
    assert.match(css.match(ATTR)?.[1] ?? "", /--text-link-line:\s*underline;/);
    assert.match(
      css,
      /main p a:not\(\.btn, :hover\)[^{]*\{\s*text-decoration-line: var\(--text-link-line\);/
    );
  });

  it("every text field takes its edge from --field-border", () => {
    const rule = css.match(/\n\.form-control\s*\{([^}]*)\}/)?.[1] ?? "";
    assert.match(rule, /border:\s*1\.5px solid var\(--field-border\)/);
  });

  describe("the palette", () => {
    const tokens = (block) =>
      Object.fromEntries(
        [...(block ?? "").matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]])
      );
    const light = tokens(css.match(/:root\s*\{([^}]*)\}/)?.[1]);
    const dark = { ...light, ...tokens(css.match(ATTR)?.[1]) };
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const lum = (c) => {
      const [r, g, b] = c
        .map((v) => v / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a, b) => {
      const [hi, lo] = [lum(rgb(a)), lum(rgb(b))].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    // Text and edges on the cards and the page, white on the fills, and each message's text.
    const PAIRS = [
      ["--text", "--surface", 4.5],
      ["--text", "--page-bg", 4.5],
      ["--text-muted", "--surface", 4.5],
      ["--gray-700", "--gray-200", 4.5],
      ["--gray-900", "--blue-light", 4.5],
      ["--field-border", "--surface", 3],
      ["--field-border", "--page-bg", 3],
      ["--on-fill", "--navy", 4.5],
      ["--on-fill", "--blue", 4.5],
      ["--on-fill", "--blue-hover", 4.5],
      ["--on-fill", "--red-hover", 4.5],
      ["--on-fill", "--green4", 4.5],
      ["--on-fill", "--violet", 4.5],
      ["--blue-ink", "--surface", 4.5],
      ["--navy-ink", "--surface", 4.5],
      ["--green-ink", "--surface", 4.5],
      ["--primary", "--surface", 4.5],
      ["--danger", "--surface", 4.5],
      ["--ok-ink", "--ok-bg", 4.5],
      ["--err-ink", "--err-bg", 4.5],
      ["--info-ink", "--info-bg", 4.5],
      ["--violet-ink", "--surface", 4.5],
      ["--amber-ink", "--surface", 4.5],
      ["--red-ink-2", "--surface", 4.5],
    ];
    // Light values from before the switch that fall short, kept as they were (the dark set meets
    // them): muted text on the page, white on the red button, red text, the warning's orange
    // text, blue text on its pale chip, muted text on the light grey.
    const LIGHT_SHORT = [
      ["--text-muted", "--page-bg", 4.5],
      ["--on-fill", "--red", 4.5],
      ["--red-ink", "--surface", 4.5],
      ["--warn-ink", "--warn-bg", 4.5],
      ["--blue-ink", "--blue-light", 4.5],
      ["--text-muted", "--gray-100", 4.5],
    ];

    it("meets contrast in both themes", () => {
      for (const [theme, t, pairs] of [
        ["light", light, PAIRS],
        ["dark", dark, [...PAIRS, ...LIGHT_SHORT]],
      ]) {
        for (const [fg, bg, min] of pairs) {
          assert.ok(t[fg] && t[bg], `${theme}: ${fg} or ${bg} missing`);
          assert.ok(
            ratio(t[fg], t[bg]) >= min,
            `${theme}: ${fg} on ${bg} is ${ratio(t[fg], t[bg]).toFixed(2)}`
          );
        }
        // The switch sits on the navbar, white text on navy: its outline is 60% of the white.
        const navy = rgb(t["--navy"]);
        const outline = [255, 255, 255].map((v, i) => Math.round(0.6 * v + 0.4 * navy[i]));
        const hex = `#${outline.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
        assert.ok(ratio(hex, t["--navy"]) >= 3, `${theme}: the switch's outline`);
      }
    });

    it("the availability grid's colours are tokens with a dark value", () => {
      for (const hex of [
        "#f5f5f5",
        "#e8f5e9",
        "#c8e6c9",
        "#81c784",
        "#4caf50",
        "#2e7d32",
        "#bbdefb",
        "#90caf9",
        "#ffcdd2",
        "#fff3e0",
      ]) {
        const value = cellColor(hex);
        const name = value.match(/^var\((--[\w-]+)\)$/)?.[1];
        assert.ok(name, hex);
        assert.equal(light[name], hex, `${name} keeps its light colour`);
        assert.ok(dark[name] && dark[name] !== hex, `${name} has a dark value`);
      }
      assert.equal(cellColor("#123456"), "#123456");
      assert.match(cellColor(heatColor(5, 10)), /^var\(--heat-\d\)$/);
    });
  });
});
