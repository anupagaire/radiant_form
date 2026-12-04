/**
 * convert.js
 * Converts a TypeScript data file (plain object/array literals with type
 * annotations) into JSON files that Django (or any backend) can load directly.
 *
 * Requires the "typescript" package:
 *   npm install typescript
 *
 * Usage:
 *   node convert.js /path/to/nepal-data.ts /path/to/output-folder
 *
 * If no arguments given, defaults to ./nepal-data.ts -> ./output/
 */

const fs = require("fs");
const path = require("path");

const inputPath = process.argv[2] || path.join(__dirname, "nepal-data.ts");
const outputDir = process.argv[3] || path.join(__dirname, "output");

if (!fs.existsSync(inputPath)) {
  console.error(`Input file not found: ${inputPath}`);
  process.exit(1);
}

let ts;
try {
  ts = require("typescript");
} catch (err) {
  console.error(
    'Missing dependency. Run "npm install typescript" in this folder first, then re-run this script.'
  );
  process.exit(1);
}

const src = fs.readFileSync(inputPath, "utf8");

// Use the real TypeScript compiler to strip all type annotations reliably,
// regardless of how complex they are (Record<...>, generics, etc).
const { outputText } = ts.transpileModule(src, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2019,
  },
});

const tempFile = path.join(__dirname, "__nepal_data_temp.js");
fs.writeFileSync(tempFile, outputText);

let data;
try {
  data = require(tempFile);
} catch (err) {
  console.error("Failed to evaluate the compiled JS. Error:", err.message);
  process.exit(1);
} finally {
  fs.unlinkSync(tempFile);
}

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// --- Write individual JSON files (adjust names below if your variable
//     names differ from provinceData / districtData / municipalityData / vdcData) ---
const files = {
  "provinces.json": data.provinceData,
  "districts.json": data.districtData,
  "municipalities.json": data.municipalityData,
  "vdcs.json": data.vdcData,
};

for (const [filename, content] of Object.entries(files)) {
  if (content === undefined) {
    console.warn(`Skipped ${filename}: variable not found in source file.`);
    continue;
  }
  fs.writeFileSync(
    path.join(outputDir, filename),
    JSON.stringify(content, null, 2)
  );
  console.log(`Wrote ${filename}`);
}

// --- Also write one combined file, handy for a single fetch() in the browser ---
fs.writeFileSync(
  path.join(outputDir, "nepal-data.json"),
  JSON.stringify(
    {
      provinces: data.provinceData,
      districts: data.districtData,
      municipalities: data.municipalityData,
      vdcs: data.vdcData,
    },
    null,
    2
  )
);
console.log("Wrote nepal-data.json (combined)");