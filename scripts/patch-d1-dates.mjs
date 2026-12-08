// Prisma D1 6.19.3: bind DateTime queries as epoch milliseconds for the
// application's integer-stored data. Decode both integer and text date rows as
// Prisma DateTime values in both adapter entry points and module formats.
import { readFileSync, writeFileSync } from 'node:fs';

const normalize = `    // cheap-api DateTime compatibility
    const dates = new Set(["createdAt", "updatedAt", "expiresAt", "emailVerifiedAt", "lastUsedAt", "creditedAt"]);
    for (const row of results) for (let i = 0; i < row.length; i++) {
      if (!dates.has(columnNames[i]) || row[i] === null) continue;
      const v = row[i];
      const ms = typeof v === "number" ? v : /^-?\\d+$/.test(v) ? Number(v) : Date.parse(sqliteDateRegex.test(v) ? v.replace(" ", "T") + "Z" : v);
      if (Number.isFinite(ms)) row[i] = new Date(ms).toISOString();
    }
`;
for (const ext of ['js','mjs']) {
  const file = new URL(`../node_modules/@prisma/adapter-d1/dist/index.${ext}`,import.meta.url);
  let source = readFileSync(file,'utf8');
  if (source.includes('// cheap-api DateTime compatibility')) continue;
  // Remove the older, partial patch if this install has already run it.
  source = source.replace(/^    for \(const row of results\).*row\[i\] = Date\.parse.*\r?\n/m,'');
  const binding = 'return arg.toISOString().replace("Z", "+00:00");';
  if (source.includes(binding)) source = source.replace(binding,'return arg.getTime();');
  if (!source.includes('return arg.getTime();')) throw new Error(`D1 date bind patch target not found (${ext})`);
  const targets = ['    const columnTypes = getColumnTypes(columnNames, results);','    const columnTypes = Object.values(getColumnTypes(columnNames, results));'];
  for (const target of targets) {
    if (!source.includes(target)) throw new Error(`D1 date read patch target not found (${ext})`);
    source = source.replace(target,normalize+target);
  }
  writeFileSync(file,source);
}
console.log('D1 adapter date compatibility verified on disk (CJS and ESM).');
