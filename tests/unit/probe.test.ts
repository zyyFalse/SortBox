import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { crc32 } from 'node:zlib';
import iconv from 'iconv-lite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { coreTitle, pdfTitle, probeFile, repairName } from '../../src/main/probe/natureProbe';

const originals: string[] = [];

afterEach(() => {
  vi.unstubAllGlobals();
});

function storeZip(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name);
    const crc = crc32(entry.data) >>> 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(entry.data.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    const localFull = Buffer.concat([local, name, entry.data]);
    parts.push(localFull);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(entry.data.length, 20);
    cen.writeUInt32LE(entry.data.length, 24);
    cen.writeUInt16LE(name.length, 28);
    cen.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([cen, name]));
    offset += localFull.length;
  }
  const centralDir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralDir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, centralDir, end]);
}

describe('nature probe', () => {
  it('reads a pdf title and an office title without calling fetch', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', () => {
      calls.push('fetch');
      throw new Error('network');
    });
    const dir = await mkdtemp(path.join(tmpdir(), 'probe-'));
    originals.push(dir);
    const pdf = path.join(dir, 'a.pdf');
    const docx = path.join(dir, 'b.docx');
    await writeFile(pdf, Buffer.from('%PDF-1.1\n1 0 obj << /Title (课件示例) >> endobj\n'));
    const xml = Buffer.from('<dc:title>实验报告</dc:title>');
    await writeFile(docx, storeZip([{ name: 'docProps/core.xml', data: xml }, { name: 'word/a.txt', data: Buffer.from('x') }]));
    const pdfEvidence = await probeFile(pdf);
    const office = await probeFile(docx);
    expect(pdfEvidence.title).toBe('课件示例');
    expect(office.title).toBe('实验报告');
    expect(office.archiveNames).toContain('word/a.txt');
    expect(calls).toEqual([]);
    expect(pdfTitle(Buffer.from('/Title (你好)'))).toBe('你好');
    expect(coreTitle('<dc:title>标题</dc:title>')).toBe('标题');
  });

  it('returns empty evidence for a corrupt file', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'probe-bad-'));
    const file = path.join(dir, 'bad.pdf');
    await writeFile(file, Buffer.from([0, 1, 2, 3, 4]));
    const evidence = await probeFile(file);
    expect(evidence.title).toBeNull();
    expect(evidence.archiveNames).toEqual([]);
  });

  it('repairs a gbk name misread as latin1', () => {
    const garbled = iconv.encode('课件', 'gbk').toString('latin1');
    expect(repairName(garbled)).toBe('课件');
    expect(repairName('plain.txt')).toBe('plain.txt');
  });
});
