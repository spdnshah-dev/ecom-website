/**
 * Shopkart's voice concierge: pure functions behind the /api/mcp tools.
 * Nothing here imports MCP code, so every function can be unit tested.
 */
export { catalogOverview } from "./overview";
export { searchCatalog, DEFAULT_LIMIT, MAX_LIMIT, type SearchInput } from "./search";
export { productDetails } from "./details";
export { compareProducts } from "./compare";
export { getOffers, calculateBestPrice, MAX_QTY } from "./pricing";
export { CATEGORY_SLUGS, SORTS } from "./filters";
export { USE_CASES } from "./tags";
export { AS_OF, AS_OF_SPOKEN } from "./views";
export type { ToolOutcome } from "./result";
