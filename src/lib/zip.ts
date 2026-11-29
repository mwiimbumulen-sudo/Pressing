import "server-only";
import fs from "node:fs";

/**
 * Minimal streaming ZIP writer (STORE method — audio is already compressed,
 * so deflate buys nothing). No dependencies; ZIP64 not needed below 4 GB.
 */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

async function crcOf(path: string) {
  let c = 0xffffffff;
  for await (const chunk of fs.createReadStream(path) as AsyncIterable<Buffer>) {
    for (let i = 0; i < chunk.length; i++) c = CRC_TABLE[(c ^ chunk[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export type ZipEntry = { name: string; path: string };

export function zipStream(entries: ZipEntry[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    async start(ctrl) {
      try {
        const central: Buffer[] = [];
        let offset = 0;
        const now = new Date();
        const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
        const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
        for (const e of entries) {
          const name = Buffer.from(e.name, "utf8");
          const size = fs.statSync(e.path).size;
          const crc = await crcOf(e.path);
          const lh = Buffer.alloc(30);
          lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6);
          lh.writeUInt16LE(0, 8); lh.writeUInt16LE(dosTime, 10); lh.writeUInt16LE(dosDate, 12);
          lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(size, 18); lh.writeUInt32LE(size, 22);
          lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
          ctrl.enqueue(new Uint8Array(lh)); ctrl.enqueue(new Uint8Array(name));
          for await (const chunk of fs.createReadStream(e.path) as AsyncIterable<Buffer>) ctrl.enqueue(new Uint8Array(chunk));
          const ch = Buffer.alloc(46);
          ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8);
          ch.writeUInt16LE(0, 10); ch.writeUInt16LE(dosTime, 12); ch.writeUInt16LE(dosDate, 14);
          ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(size, 20); ch.writeUInt32LE(size, 24);
          ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(offset, 42);
          central.push(ch, name);
          offset += 30 + name.length + size;
        }
        const cd = Buffer.concat(central);
        const end = Buffer.alloc(22);
        end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
        end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
        ctrl.enqueue(new Uint8Array(cd)); ctrl.enqueue(new Uint8Array(end));
        ctrl.close();
      } catch (err) {
        ctrl.error(err);
      }
    },
  });
}
