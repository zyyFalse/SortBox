/**
 * 本地分拣模型。
 * 输入是本机证据和已经生成的文件夹，输出只有三种：命中、新建、留下。
 * 它不接收自由路径，也不知道磁盘上的文件怎么搬。
 */

export type FolderKind = 'builtin' | 'specific';

export interface KnownFolder {
  id: number;
  label: string;
  kind: FolderKind;
  createdAt: number;
}

export interface FilingEvidence {
  fileName: string;
  extension: string;
  repairedName: string;
  title: string | null;
  archiveNames: string[];
}

export type FilingDecision =
  | { action: 'stay'; reason: string }
  | { action: 'hit'; folderId: number; label: string; reason?: string }
  | { action: 'create'; label: string; kind: FolderKind; reason?: string };

const BUILTIN: Record<string, string> = {
  exe: '安装包',
  msi: '安装包',
  zip: '压缩包',
  '7z': '压缩包',
  rar: '压缩包',
  png: '图片',
  jpg: '图片',
  jpeg: '图片',
  gif: '图片',
  webp: '图片',
  mp3: '音频',
  wav: '音频',
  flac: '音频',
  mp4: '视频',
  mkv: '视频',
  avi: '视频',
  xls: '表格',
  xlsx: '表格',
  csv: '表格',
  pdf: '文档',
  doc: '文档',
  docx: '文档',
  ppt: '文档',
  pptx: '文档',
  txt: '文档'
};

const REPEAT_BEFORE_SPECIFIC = 2;

/** 扩展名对应的内置类别。未知扩展名返回空。 */
export function builtinCategory(extension: string): string | null {
  return BUILTIN[extension.toLowerCase()] ?? null;
}

/** 从标题或修复后的文件名里取出至少两个字的名称。 */
export function extractLabels(repairedName: string, title: string | null): string[] {
  const stem = stemOf(repairedName);
  const sources = [title, stem].filter((item): item is string => item !== null && item.trim() !== '');
  const found = new Set<string>();
  for (const source of sources) {
    for (const part of source.split(/[\s_\-.—·,，。()（）[\]]+/u)) {
      const token = part.trim();
      if (Array.from(token).length >= 2 && !/^\d+$/u.test(token)) {
        found.add(token);
      }
    }
  }
  return [...found];
}

function stemOf(fileName: string): string {
  const base = fileName.split(/[/\\]/u).pop() ?? fileName;
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(0, dot) : base;
}

function blob(evidence: FilingEvidence): string {
  return [evidence.fileName, evidence.repairedName, evidence.title ?? '', ...evidence.archiveNames]
    .join('\n')
    .toLowerCase();
}

function earlier(left: KnownFolder, right: KnownFolder): number {
  if (left.createdAt !== right.createdAt) {
    return left.createdAt - right.createdAt;
  }
  return left.id - right.id;
}

function nameHits(folders: KnownFolder[], evidence: FilingEvidence): KnownFolder[] {
  const text = blob(evidence);
  return folders
    .filter((folder) => folder.kind === 'specific' && text.includes(folder.label.toLowerCase()))
    .sort(earlier);
}

/**
 * 先命中已有的具体文件夹，再看某个名称是否已经出现过两次，
 * 然后才用内置类别。没有把握时留下。
 */
export function decideFiling(input: {
  evidence: FilingEvidence;
  folders: KnownFolder[];
  priorCounts: Record<string, number>;
}): FilingDecision {
  const named = nameHits(input.folders, input.evidence);
  const firstNamed = named[0];
  if (firstNamed) {
    return { action: 'hit', folderId: firstNamed.id, label: firstNamed.label };
  }
  const ready = extractLabels(input.evidence.repairedName, input.evidence.title)
    .filter((label) => (input.priorCounts[label] ?? 0) >= REPEAT_BEFORE_SPECIFIC)
    .filter((label) => !input.folders.some((folder) => folder.label === label))
    .sort((left, right) => right.length - left.length || left.localeCompare(right, 'zh'));
  const specific = ready[0];
  if (specific) {
    return { action: 'create', label: specific, kind: 'specific' };
  }
  const category = builtinCategory(input.evidence.extension);
  if (!category) {
    return { action: 'stay', reason: '证据不足以确定归宿' };
  }
  const coarse = input.folders
    .filter((folder) => folder.kind === 'builtin' && folder.label === category)
    .sort(earlier);
  const existing = coarse[0];
  if (existing) {
    return { action: 'hit', folderId: existing.id, label: existing.label };
  }
  return { action: 'create', label: category, kind: 'builtin' };
}
