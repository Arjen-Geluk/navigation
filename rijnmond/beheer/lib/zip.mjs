// Minimale zip-lezer: eerste bestand uit een zip (deflate of opgeslagen), met de centrale map voor de juiste groottes.
import { inflateRawSync } from 'node:zlib';
export function eersteUitZip(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('geen zip');
  const cd = buf.readUInt32LE(e + 16);
  if (buf.readUInt32LE(cd) !== 0x02014b50) throw new Error('zip: centrale map niet gevonden');
  const methode = buf.readUInt16LE(cd + 10), csize = buf.readUInt32LE(cd + 20), naamLen = buf.readUInt16LE(cd + 28), lho = buf.readUInt32LE(cd + 42);
  const naam = buf.subarray(cd + 46, cd + 46 + naamLen).toString();
  const start = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28), data = buf.subarray(start, start + csize);
  return { naam, data: methode === 0 ? data : inflateRawSync(data) };
}
