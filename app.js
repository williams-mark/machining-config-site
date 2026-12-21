"use strict";

// kind: how feed is expressed. "tooth" = chipload × flutes; "rev" = in/rev; "pitch" = 1/TPI.
// D: which diameter sets RPM. "tool" or "work".
const TOOL_TYPES = {
  mill: {
    endmill: { label: "Endmill", kind: "tooth", D: "tool" },
    facemill: { label: "Face mill / indexable", kind: "tooth", D: "tool" },
    chamfer: { label: "Chamfer / spot", kind: "tooth", D: "tool" },
    threadmill: { label: "Thread mill", kind: "tooth", D: "tool" },
    drill: { label: "Drill", kind: "rev", D: "tool" },
    reamer: { label: "Reamer", kind: "rev", D: "tool" },
    tap: { label: "Tap", kind: "pitch", D: "tool" },
  },
  lathe: {
    turn: { label: "Turning insert", kind: "rev", D: "work" },
    groove: { label: "Grooving / parting", kind: "rev", D: "work" },
    thread: { label: "Threading insert", kind: "pitch", D: "work" },
    bore: { label: "Boring bar", kind: "rev", D: "work" },
    ldrill: { label: "Drill (in tailstock / turret)", kind: "rev", D: "tool" },
  },
};

const MATERIALS = {
  "al-wrought": "Aluminum, wrought (6061, 7075)",
  "al-cast": "Aluminum, cast",
  "cu-brass": "Brass / bronze / copper",
  plastic: "Plastics",
  "steel-low": "Steel, low carbon (1018, A36)",
  "steel-med": "Steel, medium carbon / alloy (1045, 4140 annealed)",
  "steel-tool": "Tool steel, annealed (A2, D2, O1)",
  "steel-hard-45": "Hardened steel ≤ 45 HRC",
  "steel-hard-55": "Hardened steel 45–55 HRC",
  "ss-300": "Stainless, 300 series (303, 304, 316)",
  "ss-400": "Stainless, 400 / PH (410, 17-4)",
  "cast-iron": "Cast iron (gray, ductile)",
  titanium: "Titanium (Ti-6Al-4V)",
  "hrsa": "Nickel / high-temp alloys (Inconel)",
};

const LEVELS = ["Conservative", "Recommended", "Aggressive"];
const $ = (s) => document.querySelector(s);
const form = $("#f");
let level = 1;
let picked = null; // chart id chosen in the switcher

function machine() { return form.machine.value; }
function q() {
  const n = (k) => parseFloat(form[k].value) || 0;
  const t = TOOL_TYPES[machine()][form.toolType.value];
  return {
    machine: machine(), tt: form.toolType.value, t,
    part: form.part.value.trim(), maker: form.maker.value.trim().toLowerCase(),
    material: form.material.value, dia: n("dia"), flutes: Math.max(1, Math.round(n("flutes"))),
    tpi: n("tpi"), work: n("work"), maxRpm: n("maxRpm"),
  };
}

function fillSelects() {
  const tt = form.toolType, cur = tt.value;
  tt.innerHTML = Object.entries(TOOL_TYPES[machine()]).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("");
  if (TOOL_TYPES[machine()][cur]) tt.value = cur;
  if (!form.material.options.length)
    form.material.innerHTML = Object.entries(MATERIALS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
  const makers = [...new Set(CHARTS.map((c) => c.maker))].sort();
  $("#makers").innerHTML = makers.map((m) => `<option value="${esc(m)}">`).join("");
}

function toggleFields(x) {
  const show = {
    dia: x.t.D === "tool" || x.tt === "groove",
    flutes: x.t.kind === "tooth",
    tpi: x.t.kind === "pitch",
    work: x.t.D === "work",
  };
  document.querySelectorAll("[data-show]").forEach((el) => (el.hidden = !show[el.dataset.show]));
  form.dia.previousSibling.textContent = x.tt === "groove" ? "Insert width (in) " : "Tool diameter (in) ";
  $("#mFLabel").textContent = x.t.kind === "tooth" ? "Chipload (in/tooth)" : x.t.kind === "pitch" ? "(feed is set by pitch)" : "Feed (in/rev)";
  document.querySelector("[name=mF]").disabled = x.t.kind === "pitch";
}

// ---- matching -------------------------------------------------------------
function findCharts(x) {
  const hits = [];
  for (const c of CHARTS) {
    if (c.machine !== x.machine || !c.rows[x.material]) continue;
    if (x.part && c.partRegex && new RegExp(c.partRegex, "i").test(x.part)) { hits.push({ c, how: "part" }); continue; }
    if (c.toolType === x.tt && x.maker && c.maker.toLowerCase() === x.maker) hits.push({ c, how: "maker" });
  }
  return hits.sort((a, b) => (a.how === "part" ? -1 : 0) - (b.how === "part" ? -1 : 0));
}

// value may be a number or an array aligned with chart.dias: linear interpolation, clamped.
function atDia(v, dias, d) {
  if (!Array.isArray(v)) return v;
  if (d <= dias[0]) return v[0];
  for (let i = 1; i < dias.length; i++)
    if (d <= dias[i]) return v[i - 1] + ((d - dias[i - 1]) / (dias[i] - dias[i - 1])) * (v[i] - v[i - 1]);
  return v[v.length - 1];
}

// ---- math -----------------------------------------------------------------
function calc(x, sfm, f) {
  const D = x.t.D === "work" ? x.work : x.dia;
  if (!(D > 0) || !(sfm > 0)) return null;
  let rpm = (sfm * 12) / (Math.PI * D), capped = false;
  if (x.maxRpm > 0 && rpm > x.maxRpm) { rpm = x.maxRpm; capped = true; }
  const realSfm = (rpm * Math.PI * D) / 12;
  let feed = f, ipm = null;
  if (x.t.kind === "pitch") feed = x.tpi > 0 ? 1 / x.tpi : null;
  if (feed > 0) ipm = x.t.kind === "tooth" ? rpm * feed * x.flutes : rpm * feed;
  return { rpm, sfm: realSfm, feed, ipm, capped, D };
}

// ---- render ---------------------------------------------------------------
function render() {
  const x = q();
  toggleFields(x);
  const hits = findCharts(x);
  const mSfm = parseFloat(document.querySelector("[name=mSfm]").value);
  const mF = parseFloat(document.querySelector("[name=mF]").value);
  const out = $("#out");

  if (mSfm > 0) return out.innerHTML = card(x, calc(x, mSfm, mF), { manual: true });
  if (!hits.length) return out.innerHTML = noMatch(x);

  const hit = hits.find((h) => h.c.id === picked) || hits[0];
  const row = hit.c.rows[x.material];
  const sfm = atDia(row.sfm[level], hit.c.dias, x.dia);
  const f = row.f ? atDia(row.f[level], hit.c.dias, x.dia) : null;
  out.innerHTML = card(x, calc(x, sfm, f), { hit, hits });
}

function card(x, r, { manual, hit, hits }) {
  if (!r) return `<div class="card">Enter a ${x.t.D === "work" ? "workpiece" : "tool"} diameter to calculate.</div>`;
  const fUnit = x.t.kind === "tooth" ? "Chipload in/tooth" : x.t.kind === "pitch" ? "Pitch in/rev" : "Feed in/rev";
  const c = hit && hit.c;
  const badges = manual
    ? `<span class="badge man">Your numbers</span>`
    : `<span class="badge ok">${hit.how === "part" ? "Part number match" : "Series match"}</span>` +
      (c.verified ? "" : `<span class="badge warn">Not yet checked against PDF</span>`);
  const switcher = hits && hits.length > 1
    ? `<label class="alt">Other charts that fit <select id="sw">${hits.map((h) => `<option value="${h.c.id}"${h.c === c ? " selected" : ""}>${esc(h.c.maker)} ${esc(h.c.series)}</option>`).join("")}</select></label>` : "";
  return `<div class="card">
    <div>${badges}${c ? `<strong>${esc(c.maker)} ${esc(c.series)}</strong>` : ""}</div>
    ${manual ? "" : `<div class="levels">${LEVELS.map((l, i) => `<button type="button" data-l="${i}" aria-pressed="${i === level}">${l}</button>`).join("")}</div>`}
    <div class="nums" style="margin-top:14px">
      ${num("SFM", fmt(r.sfm, 0))}${num("RPM", fmt(r.rpm, 0))}
      ${num(fUnit, r.feed ? fmt(r.feed, 4) : "—")}${num("IPM", r.ipm ? fmt(r.ipm, 1) : "—")}
    </div>
    <div class="meta">
      ${r.capped ? "RPM capped at machine max; SFM shown is what you'll actually get. " : ""}
      ${x.t.D === "work" ? `Based on workpiece Ø${r.D}" (use constant surface speed in Mastercam). ` : ""}
      ${c && c.note ? esc(c.note) + " " : ""}
      ${c ? `Source: <a href="${esc(c.source.url)}" target="_blank" rel="noopener">${esc(c.source.title)}</a>` : ""}
    </div>
    <div class="row"><button class="btn" type="button" id="copy">Copy summary</button>${switcher}</div>
  </div>`;
}

function noMatch(x) {
  const n = CHARTS.length;
  return `<div class="card"><strong>No built-in chart for this tool.</strong>
    <p class="meta">${n ? `There ${n === 1 ? "is 1 built-in chart; it does not match" : `are ${n} built-in charts; none matches`} this ${x.part ? "part number, " : ""}maker, tool type and material.` : "No manufacturer charts have been added to this site yet."}
    Look up the maker's speeds-and-feeds PDF for this tool, then use <em>Enter SFM and feed yourself</em> below. The site will do the RPM and IPM math.</p></div>`;
}

const num = (k, v) => `<div class="num"><span>${k}</span><b>${v}</b></div>`;
const fmt = (n, d) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`); }

function summary() {
  return [...document.querySelectorAll("#out .num")].map((n) => `${n.querySelector("span").textContent}: ${n.querySelector("b").textContent}`).join(" | ");
}

function chartTable() {
  $("#chartList").innerHTML = CHARTS.length
    ? `<table><thead><tr><th>Maker</th><th>Series</th><th>Machine</th><th>Tool</th><th>Source</th></tr></thead><tbody>${CHARTS.map((c) =>
        `<tr><td>${esc(c.maker)}</td><td>${esc(c.series)}</td><td>${c.machine}</td><td>${esc(TOOL_TYPES[c.machine][c.toolType]?.label || c.toolType)}</td><td><a href="${esc(c.source.url)}" target="_blank" rel="noopener">${esc(c.source.title)}</a>${c.verified ? "" : " (unchecked)"}</td></tr>`).join("")}</tbody></table>`
    : `<p class="meta">None yet. Charts are added only from manufacturers' published data.</p>`;
}

// ---- events ---------------------------------------------------------------
document.addEventListener("input", (e) => {
  if (e.target.name === "machine") fillSelects();
  if (e.target.id === "sw") picked = e.target.value;
  render();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-l]");
  if (b) { level = +b.dataset.l; render(); }
  if (e.target.id === "copy") navigator.clipboard.writeText(summary()).then(() => (e.target.textContent = "Copied"));
});
form.addEventListener("submit", (e) => e.preventDefault());

fillSelects();
chartTable();
render();
