/**
 * verify.js
 * Compares the original nepal-data.ts against the converted JSON output
 * to confirm nothing was dropped during conversion.
 *
 * Requires the "typescript" package (same one convert.js needs):
 *   npm install typescript
 *
 * Usage:
 *   node verify.js nepal-data.ts output/nepal-data.json
 */

const fs = require("fs");
const path = require("path");

const tsPath = process.argv[2] || path.join(__dirname, "nepal-data.ts");
const jsonPath = process.argv[3] || path.join(__dirname, "output", "nepal-data.json");

let ts;
try {
  ts = require("typescript");
} catch (err) {
  console.error('Run "npm install typescript" first.');
  process.exit(1);
}

if (!fs.existsSync(tsPath)) {
  console.error(`Not found: ${tsPath}`);
  process.exit(1);
}
if (!fs.existsSync(jsonPath)) {
  console.error(`Not found: ${jsonPath}`);
  process.exit(1);
}

// --- Load the ORIGINAL data straight from the .ts file ---
const src = fs.readFileSync(tsPath, "utf8");
const { outputText } = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
});
const tempFile = path.join(__dirname, "__verify_temp.js");
fs.writeFileSync(tempFile, outputText);
const original = require(tempFile);
fs.unlinkSync(tempFile);

// --- Load the CONVERTED JSON ---
const converted = JSON.parse(fs.readFileSync(jsonPath, "utf8"));

let problems = 0;

function checkArray(name, origArr, convArr) {
  if (!origArr) return; // variable didn't exist in source, nothing to check
  if (!convArr) {
    console.log(`❌ ${name}: MISSING entirely in JSON output`);
    problems++;
    return;
  }
  if (origArr.length !== convArr.length) {
    console.log(`❌ ${name}: count mismatch — original has ${origArr.length}, JSON has ${convArr.length}`);
    problems++;
  } else {
    console.log(`✅ ${name}: ${origArr.length} items match`);
  }
  // Check every id is present
  const convIds = new Set(convArr.map((x) => x.id));
  const missingIds = origArr.filter((x) => !convIds.has(x.id)).map((x) => x.id);
  if (missingIds.length) {
    console.log(`   ❌ missing ids in ${name}: ${missingIds.join(", ")}`);
    problems++;
  }
}

function checkRecord(name, origRec, convRec) {
  if (!origRec) return;
  if (!convRec) {
    console.log(`❌ ${name}: MISSING entirely in JSON output`);
    problems++;
    return;
  }
  const origKeys = Object.keys(origRec);
  const convKeys = Object.keys(convRec);

  const missingKeys = origKeys.filter((k) => !convKeys.includes(k));
  const extraKeys = convKeys.filter((k) => !origKeys.includes(k));

  if (missingKeys.length) {
    console.log(`❌ ${name}: missing keys in JSON: ${missingKeys.join(", ")}`);
    problems++;
  }
  if (extraKeys.length) {
    console.log(`⚠️  ${name}: extra keys in JSON not in original: ${extraKeys.join(", ")}`);
  }

  let totalOrig = 0;
  let totalConv = 0;
  let keyProblems = 0;

  for (const key of origKeys) {
    const origArr = origRec[key] || [];
    const convArr = (convRec[key]) || [];
    totalOrig += origArr.length;
    totalConv += convArr.length;

    if (origArr.length !== convArr.length) {
      console.log(`   ❌ [${name}][${key}]: count mismatch — original ${origArr.length}, JSON ${convArr.length}`);
      keyProblems++;
      problems++;
    }
    const convIds = new Set(convArr.map((x) => x.id));
    const missingIds = origArr.filter((x) => !convIds.has(x.id)).map((x) => x.id);
    if (missingIds.length) {
      console.log(`   ❌ [${name}][${key}]: missing ids: ${missingIds.join(", ")}`);
      keyProblems++;
      problems++;
    }
  }

  console.log(`✅ ${name}: ${origKeys.length} keys, ${totalOrig} total items in original vs ${totalConv} in JSON${keyProblems ? " (see errors above)" : " — all match"}`);
}

console.log("=== Verifying conversion ===\n");

checkArray("provinceData", original.provinceData, converted.provinces);
checkRecord("districtData", original.districtData, converted.districts);
checkRecord("municipalityData", original.municipalityData, converted.municipalities);
checkRecord("vdcData", original.vdcData, converted.vdcs);

console.log("\n=== Summary ===");
if (problems === 0) {
  console.log("✅ No discrepancies found. Conversion is complete and accurate.");
} else {
  console.log(`❌ Found ${problems} discrepancies. Check the log above for details.`);
}