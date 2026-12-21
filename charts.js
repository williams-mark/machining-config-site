/*
 * Manufacturer speeds-and-feeds charts.
 *
 * EMPTY ON PURPOSE. Every chart here must come from the maker's own published
 * data. Never add a value you cannot point to on a page of a PDF.
 *
 * Format (units: SFM and inches):
 *
 * {
 *   id: "maker-series",            // unique, lowercase
 *   maker: "Maker name",           // shown to users, matched case-insensitively
 *   series: "Series name",
 *   partRegex: "^ABC-?\\d+",       // optional: part numbers this chart covers
 *   machine: "mill" | "lathe",
 *   toolType: one of TOOL_TYPES keys in app.js (e.g. "endmill", "drill", "turn"),
 *   source: { title: "Catalog p. 42", url: "https://..." },
 *   verified: true,                // false = values not yet checked against the PDF
 *   note: "Assumes 1xD axial, 40% radial.",
 *   dias: [0.125, 0.25, 0.5],      // optional: diameters that per-diameter `f` arrays line up with
 *   rows: {
 *     // material key from MATERIALS in app.js
 *     "al-wrought": {
 *       sfm: [800, 1000, 1200],    // [conservative, recommended, aggressive]
 *       f:   [0.002, 0.003, 0.004] // chipload (in/tooth) for mills, feed (in/rev) otherwise.
 *                                  // Any entry may be an array aligned with `dias`;
 *                                  // values are interpolated by tool diameter.
 *     }
 *   }
 * }
 */
window.CHARTS = [];
