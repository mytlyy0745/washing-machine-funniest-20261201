// The Funniest Thing Your Washing Machine Would Say — entry program.
//
// Reads the one-liner from entry.txt next to this file, checks it against
// the competition gate (UTF-8 text, 1 to 280 characters, not only
// whitespace), and writes it byte-for-byte to $MAKEFUN_OUTPUT_DIR/entry.txt
// (default /output/entry.txt). The output is then read back and compared
// byte for byte, so a bad write can never pass silently.
//
// Node 22, standard library only, fully deterministic.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const sourcePath = join(dirname(fileURLToPath(import.meta.url)), "entry.txt");
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const outputPath = join(outputDir, "entry.txt");

function die(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

function readEntry(): string {
  let raw: Buffer;
  try {
    raw = readFileSync(sourcePath);
  } catch {
    die(`cannot read ${sourcePath}`);
  }
  // Strict UTF-8: a malformed byte sequence must fail loudly, not silently
  // turn into replacement characters that would change the entry.
  // ignoreBOM keeps a leading byte-order mark as U+FEFF instead of silently
  // stripping it, so checkGate below can reject it outright.
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw!);
  } catch {
    die("entry.txt is not valid UTF-8");
  }
  return text!;
}

function checkGate(text: string): void {
  // A leading byte-order mark would silently become part of the output, so
  // reject it outright instead of letting the gate count it as content.
  if (text.charCodeAt(0) === 0xfeff) {
    die("entry.txt starts with a byte-order mark");
  }
  // Control characters cannot be part of a spoken one-liner.
  if (/[\u0000-\u001f\u007f]/.test(text)) {
    die("entry contains a control character, which the gate would reject");
  }
  // Characters are Unicode code points, so an astral character counts as
  // one character, matching how the gate reads the text.
  const size = [...text].length;
  if (size < 1 || size > 280) {
    die(`entry is ${size} characters, outside the 1-280 gate`);
  }
  if (text.trim().length === 0) {
    die("entry is only whitespace, which the gate rejects");
  }
}

const entry = readEntry();
checkGate(entry);

mkdirSync(outputDir, { recursive: true });
const encoded = Buffer.from(entry, "utf8");
writeFileSync(outputPath, encoded);

const writtenBack = readFileSync(outputPath);
if (!writtenBack.equals(encoded)) {
  die("verification failed: output bytes do not match entry.txt");
}

console.log(`Wrote ${[...entry].length}-character entry to ${outputPath}`);
