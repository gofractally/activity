// Load the same network-owned library as Home. Never embed a second
// Supervisor client or derive a module URL from user or transaction data.
const library = "/common/common-lib.js";
export const { account, clientPlugin, dock, onlyInHome } = await import(library);
