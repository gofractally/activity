// What the package and its page say of themselves, held together: the store's listing, the site's policy, the
// document, the build's list of the site's files, and that nothing from the log is ever put on the page as markup.
//   node --test tests/site.test.cjs tests/ways.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, readFileSync, readdirSync, statSync } = require("node:fs");
const { join } = require("node:path");
const at = (...path) => join(__dirname, "..", ...path);
const read = (...path) => readFileSync(at(...path), "utf8");
const filesOf = (folder) => readdirSync(at(folder)).flatMap((name) => (statSync(at(folder, name)).isDirectory() ? filesOf(join(folder, name)) : [join(folder, name)]));
const plan = read("app.toml");

test("the listing supplies a short description, category and scalable icon", () => {
    const profile = JSON.parse(read("profile.json"));
    assert.equal(profile.name, "Activity");
    assert.equal(profile.category, "tools");
    assert.ok(profile.summary.length > 0 && profile.summary.length <= 80);
    assert.match(read("appstore", "listing.md"), /^# Activity/);
    assert.match(read("appstore", "img", "icon.svg"), /^<svg [^>]*viewBox="0 0 120 120"/);
});

test("the browser-only application uses the SDK web profile and declares its dependencies", () => {
    assert.equal(JSON.parse(read("pside.lock")).profile, "pside-web");
    assert.match(plan, /^account = "activity"$/m);
    assert.match(plan, /^source = "public"$/m);
    assert.match(plan, /^entry = "src\/main.ts"$/m);
    assert.match(plan, /^home = /m);
    assert.match(plan, /^supervisor = /m);
    assert.doesNotMatch(plan, /^\[(?:service|plugin|query)\]/m);
    assert.deepEqual(filesOf("public").sort(), ["public/icon.svg"]);
    assert.equal(existsSync(at("public", "js", "mock.js")), false);
});

test("the site cannot open frames or send traffic to other origins", () => {
    const settings = plan.split("[pages.policy]")[1].split("[dependencies]")[0];
    const policy = Object.fromEntries([...settings.matchAll(/^([a-z-]+) = "([^"]+)"$/gm)].map(([,k,v]) => [k,v.split(" ")]));
    assert.deepEqual(policy["frame-src"], ["'none'"]);
    // PsiSDK supplies frame-ancestors 'self' home.{{root}} by default.
    assert.equal(policy["frame-ancestors"], undefined);
    assert.deepEqual(policy["script-src"], ["'self'"]);
    assert.deepEqual(policy["style-src"], ["'self'"]);
    assert.deepEqual(policy["connect-src"], ["'self'"]);
    assert.deepEqual(policy["object-src"], ["'none'"]);
    assert.deepEqual(policy["base-uri"], ["'none'"]);
    assert.deepEqual(policy["form-action"], ["'none'"]);
    assert.ok(!/unsafe|\*|https?:/.test(settings));
});

test("the document says host-only, and every file it names is in the site", () => {
    const html = read("index.html");
    assert.match(html, /<meta name="psibase-plugins" content="host-only" \/>/);
    assert.match(html, /<meta name="referrer" content="no-referrer" \/>/);
    const named = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
    const own = named.filter((name) => !name.startsWith("/common/"));
    assert.deepEqual(named.filter((name) => name.startsWith("/common/")).sort(), ["/common/common-lib.js", "/common/preferences.js"]);
    assert.deepEqual(own, ["icon.svg", "/src/main.ts"]);
    assert.deepEqual(own.filter(name => !name.startsWith("/")).map(name => "public/" + name).sort(), filesOf("public").sort());
    const imports = [...read("src", "main.ts").matchAll(/^import "(.*)";$/gm)].map(([,p]) => p);
    assert.deepEqual(imports, ["../site/style.css", "../site/js/ways.js", "../site/js/app.js", "../site/js/data.js"]);
    for (const path of imports) assert.ok(existsSync(at("src", path)), path);
    // Modules execute in document order. The classic preferences script runs before both.
    assert.equal(html.includes("/src/main.ts"), true);
    assert.match(read("src", "home.ts"), /const library = "\/common\/common-lib.js";/);
    assert.match(read("src", "home.ts"), /await import\(library\)/);
    // The policy lets no script or style written into the document run: there is none.
    assert.ok(!/<script(?![^>]* src=)/.test(html));
    assert.ok(!/<style|\sstyle=|\son[a-z]+=/.test(html));
});

test("nothing from the log is put on the page as markup, and nothing is read on a timer", () => {
    for (const file of ["app.js", "data.js", "ways.js"]) {
        const source = read("site", "js", file);
        for (const way of ["innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "DOMParser", "createContextualFragment", "srcdoc", "eval(", "new Function", "setInterval", "import("]) assert.ok(!source.includes(way), `${file}: ${way}`);
        // No style is written by script (the policy would refuse it), and nothing is kept by this page.
        assert.ok(!/\.style\b|\bstyle:/.test(source), `${file}: a style`);
        assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|WebSocket|postMessage/.test(source), `${file}: keeps or sends`);
    }
    const page = read("site", "js", "app.js");
    // Every link the page makes is a place in the page itself.
    const links = [...page.matchAll(/href: (`[^`]*`|"[^"]*")/g)].map((m) => m[1].slice(1, -1));
    assert.ok(links.length >= 5);
    for (const link of links) assert.ok(link.startsWith("#/"), link);
    // (And one more `href`: where the page reads the address of the link that was pressed, below.)
    assert.equal((page.match(/\bhref\b/g) || []).length, links.length + 1);
    // A PLACE IS GONE TO BY THE PAGE, never by a move of the frame (in WebKit a frame fires `load` for a move inside
    // one document, and Home covers a page whose frame loads twice: gofractally/psibase#2723): one listener for a
    // press anywhere on the page, which asks `ways.placeOf`, stops the browser's own following and writes the
    // address; and nothing else moves the page. (The page's other listener of a press closes an open "i".)
    assert.deepEqual(page.match(/document\.addEventListener\("click", \([a-z]+\) =>/g), ['document.addEventListener("click", (event) =>', 'document.addEventListener("click", (press) =>']);
    assert.ok(page.includes('document.addEventListener("click", (event) => !event.target.closest(".tip") && closeTips());'));
    assert.match(page, /const place = link && ways\.placeOf\(press, link\.getAttribute\("href"\), location\.hash\);\s+if \(!place\) return;\s+press\.preventDefault\(\);\s+if \(!place\.same\) history\.pushState\(null, "", place\.to\);\s+draw\(\);/);
    assert.match(page, /window\.addEventListener\("popstate", draw\);\s+window\.addEventListener\("hashchange", draw\);/);
    assert.ok(!/location\.(hash|href|pathname|search)\s*=[^=]|location\.(assign|replace|reload)\(|history\.(back|forward|go|replaceState)\(|\.click\(\)/.test(page), "the page moves itself another way");
    // Words are set as text, and attributes by `setAttribute`, in the one place elements are made.
    assert.equal((page.match(/createElement\(/g) || []).length, 1);
    assert.equal((page.match(/\.textContent = /g) || []).length, 1);
    // The one timer is the scroll to a part of the write-up.
    assert.equal((page.match(/setTimeout\(/g) || []).length, 1);
    assert.match(page, /setTimeout\(\(\) => \{\s+const target = at && document\.getElementById\(at\);/);
});

test("the preview is the page itself, with made-up rows in place of the data layer", () => {
    const tool = read("tools", "preview.sh");
    for (const file of ["site/style.css", "public/icon.svg", "site/js/ways.js", "site/js/app.js", "data/mock.js"]) assert.ok(tool.includes(`"$here/${file}"`), file);
    assert.ok(!/\brm\b/.test(tool), "the tool deletes nothing");
    // The made-up layer answers the same calls as the real one.
    const calls = (source) => [...source.slice(source.indexOf("window.ActivityData = {")).matchAll(/^\s{4,8}(who|rows|row)\b/gm)].map((m) => m[1]);
    assert.deepEqual(calls(read("data", "mock.js")), ["who", "rows", "row"]);
    assert.deepEqual(calls(read("site", "js", "data.js")), ["who", "rows", "row"]);
    // And it is not part of the site.
    assert.ok(!filesOf("public").some((file) => /mock/.test(file)));
});
