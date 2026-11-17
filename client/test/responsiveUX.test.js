import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const appCss = readFileSync(new URL("../src/App.css", import.meta.url), "utf8");
const globalCss = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const adminCss = readFileSync(new URL("../src/admin/Admin.css", import.meta.url), "utf8");
const appSource = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");

test("public layouts switch together at 768px, including navigation and contact", () => {
  assert.match(appCss, /@media \(max-width: 768px\) \{\s*\.navbar/);
  assert.match(appCss, /@media \(max-width: 768px\) \{[\s\S]*?\.projects-grid\s*\{\s*grid-template-columns: 1fr/);
  assert.match(globalCss, /@media \(max-width: 768px\) \{\s*\.contact-page/);
  assert.doesNotMatch(appCss, /@media \(max-width: 760px\)/);
  assert.doesNotMatch(globalCss, /@media \(max-width: 760px\)/);
});

test("services and case-study surfaces use the existing dark navy theme", () => {
  assert.match(appSource, /className="services"/);
  assert.doesNotMatch(appSource, /className="services section-light"/);
  assert.match(appCss, /\.services\s*\{[^}]*background:\s*#0B1220/i);
  assert.match(appCss, /\.services \.section-heading h2\s*\{[^}]*color:\s*#F8FAFC/i);
  assert.match(appCss, /\.service-card\s*\{[^}]*background:\s*#101B2D/i);
  assert.match(appCss, /\.project-detail-wrapper\s*\{\s*background:\s*#0B1220;\s*color:\s*#F8FAFC/i);
  assert.match(appCss, /\.case-study-workflow li\s*\{[^}]*background:\s*#101B2D/i);
  assert.match(appCss, /\.case-study-feature\s*\{[^}]*background:\s*#101B2D/i);
});

test("touch preview controls are visible, correctly anchored, and large enough to tap", () => {
  const projectCard = appCss.match(/\.project-card\s*\{([^}]*)\}/)?.[1] || "";
  assert.match(projectCard, /position:\s*relative/);
  assert.match(appCss, /\.project-preview-toggle\s*\{[^}]*width:\s*44px;\s*height:\s*44px/s);
  assert.match(appCss, /@media \(hover: none\), \(pointer: coarse\)/);
});

test("floating and mobile navigation controls stay tappable and the admin drawer fits short screens", () => {
  assert.match(appCss, /\.mobile-menu-button\s*\{[^}]*width:\s*44px;\s*height:\s*44px/s);
  assert.match(globalCss, /\.footer-social > \.footer-social-link\s*\{[^}]*width:\s*44px;\s*height:\s*44px/s);
  assert.match(globalCss, /\.gmail-compose\s*\{[^}]*min-height:\s*44px/s);
  assert.match(globalCss, /\.back-to-top\s*\{[^}]*left:\s*25px;\s*right:\s*auto/s);
  assert.match(adminCss, /\.admin-nav, \.admin-nav\.is-open\s*\{[^}]*max-height:\s*calc\(100dvh - 88px\);[^}]*overflow-y:\s*auto/s);
});
