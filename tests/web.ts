import "../src/main";
import "../public/js/data.js";
import { allow, first, requests } from "./dock";
import { equal, find, run, test, turn } from "./test";

const suite = "Activity";
const body = () => find("#app").textContent ?? "";
const rowCount = () => document.querySelectorAll("#app .list > a").length;
async function refresh() {
  allow(true);
  find("button.quiet, .say button").click();
  await turn();
}

test(suite, "Requests the signed-in account’s latest 50 transactions through Home", () => {
  equal(requests[0].user, "alice");
  equal(requests[0].query.limit, 50);
  equal(requests[0].query.ask, undefined);
  equal(body().includes("tokens · credit"), true);
  equal(body().includes("01ab"), false);
});

test(suite, "Earlier pages preserve two rows in one millisecond and display plain text", async () => {
  await refresh();
  find(".foot .btn:not(.quiet)").click();
  await turn();
  equal(requests.at(-1)?.query.before, first.at+1);
  equal(rowCount(), 2);
  equal(body().includes("<em>Untrusted words</em>"), true);
  equal(document.querySelector("#app em"), null);
});

test(suite, "Revocation clears the old page and only a deliberate retry requests a new prompt", async () => {
  await refresh();
  allow(false);
  find(".foot button.quiet").click();
  await turn();
  equal(rowCount(), 0);
  equal(body().includes("tokens · credit"), false);
  equal(find(".say button").textContent, "Ask me again");
  equal(requests.at(-1)?.query.ask, undefined);
  await refresh();
  equal(requests.at(-1)?.query.ask, true);
  equal(rowCount(), 1);
});

test(suite, "Full bytes are requested separately for one transaction", async () => {
  const data = (window as unknown as {ActivityData:{row:(at:number,name:string)=>Promise<{bytes:string}>}}).ActivityData;
  const row = await data.row(first.at, first.name);
  equal(row.bytes,"01ab");
  equal(requests.at(-1)?.query.name,first.name);
  equal(requests.at(-1)?.query.at,first.at);
  equal(requests.at(-1)?.query.ask,undefined);
});

await run();
