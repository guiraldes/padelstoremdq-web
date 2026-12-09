import zlib from "node:zlib";

/**
 * Informes de stock del panel: arma los datos y los exporta a planilla (.xlsx) y PDF
 * sin dependencias externas.
 */

export type ReportFilter = "todos" | "con-stock" | "sin-stock";

export type ReportInputRow = {
  id: number;
  name: string;
  brand: string;
  category: string;
  stock: number;
  active: boolean;
  priceOnRequest: boolean;
  priceArs: number;
  priceUsd: number | null;
  costUsd: number | null;
};

export type ReportRow = ReportInputRow & {
  categoryLabel: string;
  /** Margen sobre el costo, como fracción (0.35 = 35%). */
  margin: number | null;
  profitUsd: number | null;
};

export type CategorySummary = {
  label: string;
  total: number;
  withStock: number;
  withoutStock: number;
  units: number;
  saleValueArs: number;
  saleValueUsd: number;
  costValueUsd: number;
};

export type Report = {
  generatedAt: Date;
  rate: number;
  filter: ReportFilter;
  categoryLabel: string;
  summary: CategorySummary[];
  totals: CategorySummary;
  rows: ReportRow[];
};

export const CATEGORY_LABELS: Record<string, string> = {
  paletas: "Paletas",
  calzado: "Zapatillas",
  bolsos: "Bolsos",
  indumentaria: "Ropa",
  pelotas: "Pelotas",
  accesorios: "Accesorios",
};

const FILTER_LABELS: Record<ReportFilter, string> = {
  todos: "Todos los productos",
  "con-stock": "Solo con stock",
  "sin-stock": "Solo sin stock",
};

const labelFor = (slug: string) => CATEGORY_LABELS[slug] ?? slug;

function emptySummary(label: string): CategorySummary {
  return { label, total: 0, withStock: 0, withoutStock: 0, units: 0, saleValueArs: 0, saleValueUsd: 0, costValueUsd: 0 };
}

export function buildReport(
  input: ReportInputRow[],
  options: { filter: ReportFilter; category: string; rate: number },
): Report {
  const inCategory = input.filter((row) => options.category === "todas" || row.category === options.category);
  const enriched: ReportRow[] = inCategory.map((row) => {
    const margin = row.costUsd && row.priceUsd ? (row.priceUsd - row.costUsd) / row.costUsd : null;
    const profitUsd = row.costUsd && row.priceUsd ? row.priceUsd - row.costUsd : null;
    return { ...row, categoryLabel: labelFor(row.category), margin, profitUsd };
  });

  // El resumen por categoría siempre cuenta todo (con y sin stock) de las categorías elegidas.
  const byCategory = new Map<string, CategorySummary>();
  const totals = emptySummary("Total");
  for (const row of enriched) {
    const entry = byCategory.get(row.category) ?? emptySummary(row.categoryLabel);
    for (const target of [entry, totals]) {
      target.total += 1;
      if (row.stock > 0) target.withStock += 1;
      else target.withoutStock += 1;
      target.units += Math.max(0, row.stock);
      if (row.stock > 0 && !row.priceOnRequest) {
        target.saleValueArs += row.priceArs * row.stock;
        target.saleValueUsd += (row.priceUsd ?? 0) * row.stock;
      }
      if (row.stock > 0 && row.costUsd) target.costValueUsd += row.costUsd * row.stock;
    }
    byCategory.set(row.category, entry);
  }
  const order = Object.keys(CATEGORY_LABELS);
  const summary = [...byCategory.entries()]
    .sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
    .map(([, value]) => value);

  const rows = enriched
    .filter((row) =>
      options.filter === "con-stock" ? row.stock > 0 : options.filter === "sin-stock" ? row.stock <= 0 : true,
    )
    .sort(
      (a, b) =>
        (order.indexOf(a.category) + 1 || 99) - (order.indexOf(b.category) + 1 || 99) ||
        Number(b.stock > 0) - Number(a.stock > 0) ||
        a.brand.localeCompare(b.brand, "es") ||
        a.name.localeCompare(b.name, "es"),
    );

  return {
    generatedAt: new Date(),
    rate: options.rate,
    filter: options.filter,
    categoryLabel: options.category === "todas" ? "Todas las categorías" : labelFor(options.category),
    summary,
    totals,
    rows,
  };
}

const dateLabel = (date: Date) =>
  new Intl.DateTimeFormat("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(date);

/* ----------------------------------------------------------------------------
 * ZIP (para el .xlsx)
 * --------------------------------------------------------------------------*/

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function zip(files: { name: string; data: string }[]) {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name, "utf8");
    const raw = Buffer.from(file.data, "utf8");
    const compressed = zlib.deflateRawSync(raw);
    const crc = crc32(raw);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // nombres en UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(0, 10);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(0, 12);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);

    offset += local.length + name.length + compressed.length;
  }
  const centralSize = centrals.reduce((total, part) => total + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

/* ----------------------------------------------------------------------------
 * XLSX
 * --------------------------------------------------------------------------*/

const xmlEscape = (value: string) =>
  value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Estilos: 0 normal · 1 encabezado · 2 pesos · 3 dólares · 4 porcentaje · 5 título · 6 total pesos · 7 total dólares · 8 total texto/número
type Cell = string | number | null | { v: string | number | null; s: number };

function colName(index: number) {
  let name = "";
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

function sheetXml(rows: Cell[][], widths: number[], freezeRow?: number) {
  const body = rows
    .map((cells, r) => {
      const xmlCells = cells
        .map((cell, c) => {
          if (cell === null || cell === undefined) return "";
          const value = typeof cell === "object" ? cell.v : cell;
          const style = typeof cell === "object" ? cell.s : 0;
          if (value === null || value === undefined || value === "") return "";
          const ref = `${colName(c)}${r + 1}`;
          if (typeof value === "number") {
            return Number.isFinite(value) ? `<c r="${ref}" s="${style}"><v>${value}</v></c>` : "";
          }
          return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${xmlCells}</row>`;
    })
    .join("");
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const pane = freezeRow
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${freezeRow}" topLeftCell="A${freezeRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${pane}<cols>${cols}</cols><sheetData>${body}</sheetData></worksheet>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;$&quot; #,##0"/><numFmt numFmtId="165" formatCode="&quot;US$&quot; #,##0.00"/><numFmt numFmtId="166" formatCode="0.0%"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1A1A1D"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top style="thin"/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="9">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="2" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
<xf numFmtId="165" fontId="2" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** Planilla simple a partir de filas. Estilos: 1 encabezado, 2 pesos, 3 dólares, 5 título. */
export function sheetsToXlsx(
  sheets: { name: string; rows: Cell[][]; widths: number[]; freezeRow?: number }[],
): Buffer {
  return buildXlsx(sheets.map((sheet) => ({ name: sheet.name, xml: sheetXml(sheet.rows, sheet.widths, sheet.freezeRow) })));
}

export type XlsxCell = Cell;

export function reportToXlsx(report: Report): Buffer {
  const h = (v: string) => ({ v, s: 1 });
  const ars = (v: number | null) => ({ v, s: 2 });
  const usd = (v: number | null) => ({ v, s: 3 });
  const pct = (v: number | null) => ({ v, s: 4 });

  const summaryRows: Cell[][] = [
    [{ v: "Padel Store MDQ · Informe de stock", s: 5 }],
    [`Generado: ${dateLabel(report.generatedAt)}`],
    [`Categoría: ${report.categoryLabel} · Filtro: ${FILTER_LABELS[report.filter]}`],
    [`Dólar oficial BCRA usado: $ ${Math.round(report.rate)}`],
    [],
    [
      h("Categoría"),
      h("Productos"),
      h("Con stock"),
      h("Sin stock"),
      h("Unidades"),
      h("Valor venta (ARS)"),
      h("Valor venta (USD)"),
      h("Valor costo (USD)"),
    ],
    ...report.summary.map((s) => [
      s.label,
      s.total,
      s.withStock,
      s.withoutStock,
      s.units,
      ars(Math.round(s.saleValueArs)),
      usd(Number(s.saleValueUsd.toFixed(2))),
      usd(s.costValueUsd ? Number(s.costValueUsd.toFixed(2)) : null),
    ]),
    [
      { v: "Total", s: 8 },
      { v: report.totals.total, s: 8 },
      { v: report.totals.withStock, s: 8 },
      { v: report.totals.withoutStock, s: 8 },
      { v: report.totals.units, s: 8 },
      { v: Math.round(report.totals.saleValueArs), s: 6 },
      { v: Number(report.totals.saleValueUsd.toFixed(2)), s: 7 },
      { v: report.totals.costValueUsd ? Number(report.totals.costValueUsd.toFixed(2)) : null, s: 7 },
    ],
    [],
    ["El valor de costo solo suma los productos que tienen el costo cargado."],
  ];

  const productRows: Cell[][] = [
    [
      h("Categoría"),
      h("Marca"),
      h("Producto"),
      h("Stock"),
      h("Estado"),
      h("Visible"),
      h("Costo (USD)"),
      h("Precio (USD)"),
      h("Ganancia (USD)"),
      h("Margen s/costo"),
      h("Precio lista (ARS)"),
      h("Precio transf. (ARS)"),
    ],
    ...report.rows.map((row) => [
      row.categoryLabel,
      row.brand,
      row.name,
      row.stock,
      row.stock > 0 ? "Con stock" : "Sin stock",
      row.active ? "Sí" : "No",
      usd(row.costUsd),
      usd(row.priceOnRequest ? null : row.priceUsd),
      usd(row.profitUsd !== null ? Number(row.profitUsd.toFixed(2)) : null),
      pct(row.margin !== null ? Number(row.margin.toFixed(4)) : null),
      row.priceOnRequest ? "Consultar" : ars(row.priceArs),
      row.priceOnRequest ? "Consultar" : ars(Math.round(row.priceArs * 0.8)),
    ]),
  ];

  return buildXlsx([
    { name: "Resumen", xml: sheetXml(summaryRows, [26, 12, 12, 12, 12, 20, 20, 20]) },
    { name: "Productos", xml: sheetXml(productRows, [14, 16, 52, 8, 12, 9, 14, 14, 15, 14, 18, 19], 1) },
  ]);
}

function buildXlsx(sheets: { name: string; xml: string }[]): Buffer {
  const files = [
    {
      name: "[Content_Types].xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets
        .map(
          (_, i) =>
            `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
        )
        .join("")}</Types>`,
    },
    {
      name: "_rels/.rels",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets
        .map((sheet, i) => `<sheet name="${sheet.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
        .join("")}</sheets></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
        .map(
          (_, i) =>
            `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
        )
        .join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    { name: "xl/styles.xml", data: STYLES },
    ...sheets.map((sheet, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheet.xml })),
  ];
  return zip(files);
}

/* ----------------------------------------------------------------------------
 * PDF (A4 apaisado, Helvetica)
 * --------------------------------------------------------------------------*/

const PAGE_W = 842;
const PAGE_H = 595;
const MARGIN = 36;

const fmtArs = (v: number) => `$ ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(v)}`;
const fmtUsd = (v: number) =>
  `US$ ${new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)}`;
const fmtPct = (v: number) => `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(v * 100)}%`;

/** Pasa el texto a Windows-1252 (lo que entiende Helvetica estándar) y lo escapa. */
function pdfText(value: string) {
  const map: Record<string, number> = { "€": 0x80, "–": 0x96, "—": 0x97, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "…": 0x85 };
  let out = "";
  for (const ch of value.normalize("NFC")) {
    const code = ch.codePointAt(0) ?? 63;
    let byte = code <= 0xff && (code < 0x80 || code >= 0xa0) ? code : map[ch] ?? 63;
    if (byte < 0x20) byte = 32;
    const char = String.fromCharCode(byte);
    out += char === "(" || char === ")" || char === "\\" ? `\\${char}` : byte > 0x7e ? `\\${byte.toString(8).padStart(3, "0")}` : char;
  }
  return out;
}

/** Ancho aproximado de Helvetica, suficiente para recortar textos largos. */
function textWidth(value: string, size: number, bold = false) {
  let units = 0;
  for (const ch of value) {
    if ("il.,:;'|!".includes(ch)) units += 0.25;
    else if ("ftrjI ()-".includes(ch)) units += 0.33;
    else if ("mwMW".includes(ch)) units += 0.86;
    else if (ch >= "A" && ch <= "Z") units += 0.68;
    else if (ch >= "0" && ch <= "9") units += 0.556;
    else units += 0.54;
  }
  return units * size * (bold ? 1.06 : 1);
}

function fit(value: string, width: number, size: number, bold = false) {
  if (textWidth(value, size, bold) <= width) return value;
  let text = value;
  while (text.length > 1 && textWidth(`${text}…`, size, bold) > width) text = text.slice(0, -1);
  return `${text.trimEnd()}…`;
}

type Column = { title: string; width: number; align?: "right" };

class PdfPages {
  pages: string[][] = [];
  y = 0;

  newPage() {
    this.pages.push([]);
    this.y = PAGE_H - MARGIN;
  }

  get ops() {
    return this.pages[this.pages.length - 1];
  }

  text(x: number, y: number, value: string, size = 9, bold = false, gray = 0) {
    this.ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${gray} g ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfText(value)}) Tj ET`);
  }

  rect(x: number, y: number, w: number, h: number, gray: number) {
    this.ops.push(`${gray} g ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }

  line(x1: number, y1: number, x2: number, y2: number, gray = 0.8) {
    this.ops.push(`${gray} G 0.5 w ${x1} ${y1.toFixed(2)} m ${x2} ${y2.toFixed(2)} l S`);
  }

  ensure(height: number, onNewPage: () => void) {
    if (this.y - height < MARGIN + 18) {
      this.newPage();
      onNewPage();
    }
  }

  tableHeader(columns: Column[]) {
    const height = 16;
    this.rect(MARGIN, this.y - height, PAGE_W - MARGIN * 2, height, 0.12);
    let x = MARGIN;
    for (const col of columns) {
      const label = fit(col.title, col.width - 8, 8, true);
      const tx = col.align === "right" ? x + col.width - 4 - textWidth(label, 8, true) : x + 4;
      this.ops.push(`BT /F2 8 Tf 1 g ${tx.toFixed(2)} ${(this.y - 11).toFixed(2)} Td (${pdfText(label)}) Tj ET`);
      x += col.width;
    }
    this.y -= height;
  }

  tableRow(columns: Column[], values: string[], options: { bold?: boolean; shade?: boolean } = {}) {
    const height = 14;
    if (options.shade) this.rect(MARGIN, this.y - height, PAGE_W - MARGIN * 2, height, 0.95);
    let x = MARGIN;
    columns.forEach((col, i) => {
      const label = fit(values[i] ?? "", col.width - 8, 8, options.bold);
      const tx = col.align === "right" ? x + col.width - 4 - textWidth(label, 8, options.bold) : x + 4;
      this.text(tx, this.y - 10, label, 8, options.bold);
      x += col.width;
    });
    this.y -= height;
  }
}

export function reportToPdf(report: Report): Buffer {
  const doc = new PdfPages();
  doc.newPage();

  doc.text(MARGIN, doc.y - 18, "Padel Store MDQ · Informe de stock", 18, true);
  doc.y -= 34;
  doc.text(
    MARGIN,
    doc.y,
    `Generado: ${dateLabel(report.generatedAt)}   ·   ${report.categoryLabel}   ·   ${FILTER_LABELS[report.filter]}   ·   Dólar oficial BCRA: $ ${Math.round(report.rate)}`,
    9,
    false,
    0.35,
  );
  doc.y -= 22;

  // Resumen por categoría
  const summaryCols: Column[] = [
    { title: "Categoría", width: 160 },
    { title: "Productos", width: 70, align: "right" },
    { title: "Con stock", width: 70, align: "right" },
    { title: "Sin stock", width: 70, align: "right" },
    { title: "Unidades", width: 70, align: "right" },
    { title: "Valor venta (ARS)", width: 120, align: "right" },
    { title: "Valor venta (USD)", width: 105, align: "right" },
    { title: "Valor costo (USD)", width: 105, align: "right" },
  ];
  doc.text(MARGIN, doc.y, "Resumen por categoría", 11, true);
  doc.y -= 8;
  doc.tableHeader(summaryCols);
  const summaryValues = (s: CategorySummary) => [
    s.label,
    String(s.total),
    String(s.withStock),
    String(s.withoutStock),
    String(s.units),
    fmtArs(Math.round(s.saleValueArs)),
    fmtUsd(s.saleValueUsd),
    s.costValueUsd ? fmtUsd(s.costValueUsd) : "—",
  ];
  report.summary.forEach((s, i) => doc.tableRow(summaryCols, summaryValues(s), { shade: i % 2 === 1 }));
  doc.line(MARGIN, doc.y, PAGE_W - MARGIN, doc.y, 0.3);
  doc.tableRow(summaryCols, summaryValues(report.totals), { bold: true });
  doc.y -= 24;

  // Detalle de productos
  const cols: Column[] = [
    { title: "Marca", width: 82 },
    { title: "Producto", width: 248 },
    { title: "Stock", width: 40, align: "right" },
    { title: "Costo USD", width: 66, align: "right" },
    { title: "Precio USD", width: 66, align: "right" },
    { title: "Ganancia USD", width: 72, align: "right" },
    { title: "Margen", width: 50, align: "right" },
    { title: "Lista ARS", width: 73, align: "right" },
    { title: "Transf. ARS", width: 73, align: "right" },
  ];

  const groups = new Map<string, ReportRow[]>();
  for (const row of report.rows) {
    const key = `${row.categoryLabel} · ${row.stock > 0 ? "Con stock" : "Sin stock"}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  if (!report.rows.length) {
    doc.text(MARGIN, doc.y, "No hay productos para este filtro.", 10, false, 0.4);
  }

  for (const [title, rows] of groups) {
    const heading = () => {
      doc.text(MARGIN, doc.y, `${title} (${rows.length})`, 11, true);
      doc.y -= 8;
      doc.tableHeader(cols);
    };
    doc.ensure(60, () => undefined);
    heading();
    rows.forEach((row, i) => {
      doc.ensure(14, () => {
        doc.text(MARGIN, doc.y, `${title} (continúa)`, 11, true);
        doc.y -= 8;
        doc.tableHeader(cols);
      });
      doc.tableRow(
        cols,
        [
          row.brand,
          `${row.name}${row.active ? "" : " (oculto)"}`,
          String(row.stock),
          row.costUsd ? fmtUsd(row.costUsd) : "—",
          row.priceOnRequest ? "Consultar" : row.priceUsd ? fmtUsd(row.priceUsd) : "—",
          row.profitUsd !== null ? fmtUsd(row.profitUsd) : "—",
          row.margin !== null ? fmtPct(row.margin) : "—",
          row.priceOnRequest ? "Consultar" : fmtArs(row.priceArs),
          row.priceOnRequest ? "Consultar" : fmtArs(Math.round(row.priceArs * 0.8)),
        ],
        { shade: i % 2 === 1 },
      );
    });
    doc.y -= 18;
  }

  // Pie de página con numeración
  const total = doc.pages.length;
  doc.pages.forEach((ops, i) => {
    const label = `Página ${i + 1} de ${total}`;
    ops.push(
      `BT /F1 8 Tf 0.5 g ${(PAGE_W - MARGIN - textWidth(label, 8)).toFixed(2)} 20 Td (${pdfText(label)}) Tj ET`,
      `BT /F1 8 Tf 0.5 g ${MARGIN} 20 Td (${pdfText("padelstoremdq · informe interno")}) Tj ET`,
    );
  });

  // Ensamblado del archivo PDF
  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length;
  };
  const catalogId = add(""); // se completa abajo
  const pagesId = add("");
  const fontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const boldId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pageIds: number[] = [];
  for (const ops of doc.pages) {
    const stream = zlib.deflateSync(Buffer.from(ops.join("\n"), "latin1"));
    const contentId = add(`<< /Length ${stream.length} /Filter /FlateDecode >>\nstream\n${stream.toString("latin1")}\nendstream`);
    pageIds.push(
      add(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
      ),
    );
  }
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) out += `${String(offset).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
