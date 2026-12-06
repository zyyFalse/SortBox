/**
 * 只读证据。每种读取都有字节或条数上限。
 * 读失败时返回空证据，不把异常抛给整轮分拣。
 */
import { open } from 'node:fs/promises';
import path from 'node:path';
import iconv from 'iconv-lite';
import yauzl from 'yauzl';
import { fileExtension } from '../model/naming';

const HEAD_BYTES = 65_536;
const XML_BYTES = 8_192;
const ENTRY_LIMIT = 40;

export interface NatureEvidence {
  fileName: string;
  extension: string;
  repairedName: string;
  title: string | null;
  archiveNames: string[];
}

export async function probeFile(filePath: string): Promise<NatureEvidence> {
  const fileName = path.basename(filePath);
  const extension = fileExtension(fileName);
  const repairedName = repairName(fileName);
  try {
    const head = await readHead(filePath, HEAD_BYTES);
    const title = extension === 'pdf' ? pdfTitle(head) : null;
    const archiveNames = isZip(extension) ? await zipNames(filePath) : [];
    const fromOffice = extension === 'docx' || extension === 'pptx' ? await officeTitle(filePath) : null;
    return {
      fileName,
      extension,
      repairedName,
      title: title ?? fromOffice,
      archiveNames
    };
  } catch {
    return { fileName, extension, repairedName, title: null, archiveNames: [] };
  }
}

/** 把按拉丁字母误读的 GBK 文件名试着还原。还原不成则用原名。 */
export function repairName(fileName: string): string {
  const bytes = Buffer.from(fileName, 'latin1');
  const decoded = iconv.decode(bytes, 'gbk');
  if (decoded.includes('\uFFFD') || decoded === fileName) {
    return fileName;
  }
  if (!/[\u4e00-\u9fff]/u.test(decoded)) {
    return fileName;
  }
  return decoded;
}

export function pdfTitle(head: Buffer): string | null {
  const text = head.subarray(0, HEAD_BYTES).toString('latin1');
  const match = /\/Title\s*\(([^)]{1,200})\)/u.exec(text);
  const value = match?.[1]?.trim();
  if (!value) {
    return null;
  }
  const asUtf8 = Buffer.from(value, 'latin1').toString('utf8');
  return asUtf8.includes('\uFFFD') ? value : asUtf8;
}

export function coreTitle(xml: string): string | null {
  const match = /<dc:title[^>]*>([^<]{1,80})<\/dc:title>/u.exec(xml.slice(0, XML_BYTES));
  const value = match?.[1]?.trim();
  return value && value.length > 0 ? value : null;
}

async function readHead(filePath: string, limit: number): Promise<Buffer> {
  const handle = await open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(limit);
    const result = await handle.read(buffer, 0, limit, 0);
    return buffer.subarray(0, result.bytesRead);
  } finally {
    await handle.close();
  }
}

function isZip(extension: string): boolean {
  return extension === 'zip' || extension === 'docx' || extension === 'pptx';
}

function zipNames(filePath: string): Promise<string[]> {
  return new Promise((resolve) => {
    yauzl.open(filePath, { lazyEntries: true, autoClose: true }, (error, zip) => {
      if (error || !zip) {
        resolve([]);
        return;
      }
      const names: string[] = [];
      zip.on('entry', (entry: yauzl.Entry) => {
        if (names.length < ENTRY_LIMIT && !entry.fileName.endsWith('/')) {
          names.push(entry.fileName);
        }
        zip.readEntry();
      });
      zip.on('end', () => resolve(names));
      zip.on('error', () => resolve(names));
      zip.readEntry();
    });
  });
}

function officeTitle(filePath: string): Promise<string | null> {
  return new Promise((resolve) => {
    yauzl.open(filePath, { lazyEntries: true, autoClose: true }, (error, zip) => {
      if (error || !zip) {
        resolve(null);
        return;
      }
      let settled = false;
      const finish = (value: string | null): void => {
        if (settled) {
          return;
        }
        settled = true;
        resolve(value);
        zip.close();
      };
      zip.on('entry', (entry: yauzl.Entry) => {
        if (entry.fileName !== 'docProps/core.xml') {
          zip.readEntry();
          return;
        }
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError || !stream) {
            finish(null);
            return;
          }
          const chunks: Buffer[] = [];
          let total = 0;
          stream.on('data', (chunk: Buffer) => {
            if (total >= XML_BYTES) {
              return;
            }
            const piece = chunk.subarray(0, XML_BYTES - total);
            chunks.push(piece);
            total += piece.length;
          });
          stream.on('end', () => finish(coreTitle(Buffer.concat(chunks).toString('utf8'))));
          stream.on('error', () => finish(null));
        });
      });
      zip.on('end', () => finish(null));
      zip.on('error', () => finish(null));
      zip.readEntry();
    });
  });
}
