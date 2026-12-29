// Test-only Home facade. No transaction leaves the browser.
export const account = {ready: Promise.resolve()};
export const dock = {ready: Promise.resolve({account:"alice", supervisor:true})};
export const onlyInHome = () => false;
type Query = { limit?: number; at?: number; name?: string; ask?: boolean; before?: number };
export const requests: Array<{user:string; query:Query}> = [];
export let allowed = true;
export const allow = (value:boolean) => { allowed = value; };
export const first = {
  at: 1_800_000_000_000,
  name: "12345678",
  app: "tokens",
  actions: [{sender:"alice", service:"tokens", method:"credit", size:30}],
  state: "in-block",
  actionCount: 1,
  proven: {is:"proven", block:{number:42}},
  id: "f".repeat(64),
  to:"tokens", size:120, claims:1, proofs:1,
};
const second = {
  ...first, name:"01234567", state:"not-in", proven:undefined,
  answer: {status:400, error:"<em>Untrusted words</em>"},
};
export function clientPlugin() {
  return {
    async signedLog(user:string, query:Query) {
      requests.push({user,query});
      if (!allowed) throw Object.assign(new Error("Access denied"), {code:"no-leave"});
      if (query.name) return {rows:[{...first,bytes:"01ab"}],more:false};
      if (query.before) return {rows:[first,second],more:false};
      return {rows:[first],more:true};
    },
  };
}
