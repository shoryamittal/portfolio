// Local-only CSV calculator. Keep file values out of HTML, URLs and persistent storage.
const exampleCsv = "genre_name,total_investment,total_revenue\nDrama,100,200\nDrama,900,900\n";

function* csvRecords(text) {
  // Sticky matching handles embedded commas, doubled quotes and quoted newlines.
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n?|\n|$)/y;
  let row = [], pos = text.startsWith("\uFEFF") ? 1 : 0;
  while (pos < text.length) {
    field.lastIndex = pos;
    const match = field.exec(text);
    if (!match) throw Error("Invalid quoting. Check the CSV and try again.");
    pos = field.lastIndex;
    row.push(match[1] === undefined ? match[2] : match[1].replace(/""/g, '"'));
    if (match[3] === ",") {
      if (pos < text.length) continue;
      row.push("");
    }
    if (row.length > 1 || row[0].trim()) yield row;
    row = [];
  }
}

// Sum whole decimal units exactly, then round only the displayed totals (ties to even).
const unit = 10n ** 18n;
function amount(value, record) {
  const parts = /^([+-]?)(\d{1,18})(?:\.(\d{1,18}))?$/.exec(value.trim());
  if (!parts) throw Error("Record " + record + " needs numbers without currency symbols or thousands separators.");
  return BigInt(parts[2] + (parts[3] || "").padEnd(18, "0")) * (parts[1] === "-" ? -1n : 1n);
}

function twoPlaces(n, divisor) {
  const scaled = (n < 0n ? -n : n) * 100n;
  let cents = scaled / divisor;
  const twice = (scaled % divisor) * 2n;
  if (twice > divisor || (twice === divisor && cents % 2n)) cents++;
  return (n < 0n && cents ? "-" : "") + (cents / 100n) + "." + String(cents % 100n).padStart(2, "0");
}

function genreReturns(text) {
  const records = csvRecords(text);
  const header = records.next().value || [];
  const [genre, cost, sales] = ["genre_name", "total_investment", "total_revenue"].map(key => {
    const index = header.indexOf(key);
    if (index < 0 || header.lastIndexOf(key) !== index) throw Error("Expected one " + key + " column. Download the example to check your format.");
    return index;
  });
  const groups = new Map();
  let record = 1;
  for (const row of records) {
    record++;
    if (row.length !== header.length || !row[genre].trim()) throw Error("Check the genre and column count in record " + record + ".");
    const label = row[genre].trim();
    const invested = amount(row[cost], record);
    if (invested < 0n) throw Error("Negative investment in record " + record + ".");
    const totals = groups.get(label) || { count: 0, cost: 0n, revenue: 0n };
    totals.count++;
    totals.cost += invested;
    totals.revenue += amount(row[sales], record);
    groups.set(label, totals);
    if (groups.size > 250) throw Error("More than 250 genres. Use the Python tool for this file.");
  }
  if (!groups.size) throw Error("Add at least one row below the header.");
  return Array.from(groups, ([label, t]) => [
    label, t.count, twoPlaces(t.cost, unit), twoPlaces(t.revenue, unit),
    t.cost ? twoPlaces((t.revenue - t.cost) * 100n, t.cost) + "%" : "—"
  ]);
}

function setupReturns() {
  const byId = id => document.getElementById(id);
  const modal = byId("returns");
  const file = byId("csvFile");
  const status = byId("csvStatus");
  const rows = byId("csvRows");
  let revision = 0;

  function show(text, sample) {
    const results = genreReturns(text);
    rows.replaceChildren();
    for (const result of results) {
      const row = rows.insertRow();
      for (const value of result) row.insertCell().textContent = value;
    }
    const count = results.reduce((sum, row) => sum + row[1], 0);
    status.textContent = sample ? "Example · 2 titles" : "Your CSV · " + count.toLocaleString() + (count === 1 ? " title" : " titles");
    byId("csvLesson").hidden = !sample;
  }

  function reset() {
    revision++;
    file.value = "";
    show(exampleCsv, true);
  }
  byId("templateCsv").href = "data:text/csv;charset=utf-8," + encodeURIComponent(exampleCsv);
  byId("resetCsv").onclick = reset;
  byId("pickCsv").onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    file.value = "";
    const current = ++revision;
    rows.replaceChildren();
    byId("csvLesson").hidden = true;
    status.textContent = "Reading file…";
    try {
      if (selected.size > 25000000) throw Error("Use the Python tool for files larger than 25 MB.");
      const text = new TextDecoder("utf-8", {fatal: true}).decode(await selected.arrayBuffer());
      if (revision === current) show(text, false);
    } catch (error) {
      if (revision === current) status.textContent = error.message;
    }
  };
  const open = () => { reset(); modal.showModal(); };
  byId("openReturns").onclick = open;
  modal.onclose = reset;
  if (location.hash === "#returns") open();
}
