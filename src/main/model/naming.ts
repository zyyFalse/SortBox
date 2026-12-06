import path from 'node:path';

/** 同名文件追加 _2，不覆盖已有文件。 */
export function withSuffix(fileName: string, index: number): string {
  if (index <= 1) {
    return fileName;
  }
  const dot = fileName.lastIndexOf('.');
  if (dot <= 0) {
    return `${fileName}_${index}`;
  }
  return `${fileName.slice(0, dot)}_${index}${fileName.slice(dot)}`;
}

export function fileExtension(fileName: string): string {
  const base = path.basename(fileName);
  const dot = base.lastIndexOf('.');
  if (dot <= 0) {
    return '';
  }
  return base.slice(dot + 1).toLowerCase();
}
