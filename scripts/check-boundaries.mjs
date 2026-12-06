/**
 * 边界扫描。探针可以读有限字节，移动只发生在 move.ts。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const violations = [];

function walk(directory) {
  const files = [];
  for (const entry of readdirSync(directory)) {
    const full = path.join(directory, entry);
    if (statSync(full).isDirectory()) {
      files.push(...walk(full));
    } else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
      files.push(full);
    }
  }
  return files;
}

function relative(file) {
  return path.relative(ROOT, file).split(path.sep).join('/');
}

function linesOf(text) {
  return text.split('\n');
}

function findLine(lines, pattern) {
  const hits = [];
  for (let index = 0; index < lines.length; index += 1) {
    if (pattern.test(lines[index])) {
      hits.push(index + 1);
    }
  }
  return hits;
}

function report(file, line, message) {
  violations.push(`${relative(file)}:${line} → ${message}`);
}

function check(file) {
  const rel = relative(file);
  const text = readFileSync(file, 'utf8');
  const lines = linesOf(text);
  if (lines.length > 320) {
    report(file, 321, `单文件超过 300 行（当前 ${lines.length} 行）`);
  }
  if (rel.startsWith('src/shared/viewmodel/')) {
    for (const line of findLine(lines, /from\s+['"]react['"]/)) {
      report(file, line, 'ViewModel 禁止依赖 react');
    }
    for (const line of findLine(lines, /from\s+['"]node:/)) {
      report(file, line, 'ViewModel 禁止依赖 node:');
    }
  }
  if (rel.startsWith('src/renderer/views/')) {
    for (const line of findLine(lines, /from\s+['"]node:fs['"]|ipcRenderer/)) {
      report(file, line, 'View 禁止直接访问文件或 IPC');
    }
  }
  for (const line of findLine(lines, /\bfetch\s*\(|from\s+['"]openai['"]|apiKey/)) {
    report(file, line, '禁止直接 fetch、openai 包或在源码里写密钥字段');
  }
  for (const line of findLine(lines, /from\s+['"]ai['"]|from\s+['"]@ai-sdk\/openai['"]/)) {
    if (rel !== 'src/main/agent/filingAgent.ts') {
      report(file, line, '模型调用只能出现在分拣助手');
    }
  }
  if (rel === 'src/main/agent/filingAgent.ts') {
    for (const line of findLine(lines, /from\s+['"]node:fs|readFile|writeFile/)) {
      report(file, line, '分拣助手不能读取文件字节');
    }
  }
  if (rel !== 'src/main/agent/move.ts') {
    for (const line of findLine(lines, /\bunlink\b|copyFile/)) {
      report(file, line, '移动相关文件操作只允许出现在 move.ts');
    }
  }
  if (rel !== 'src/main/probe/natureProbe.ts' && rel !== 'tests/unit/probe.test.ts') {
    for (const line of findLine(lines, /yauzl|iconv-lite/)) {
      report(file, line, '内容读取库只能出现在探针中');
    }
  }
  if (rel !== 'src/main/agent/watcher.ts') {
    for (const line of findLine(lines, /chokidar/)) {
      report(file, line, 'chokidar 只能出现在 watcher.ts');
    }
  }
  for (const line of findLine(lines, /user\.md|createPreset|PresetDetail|预设编辑/)) {
    report(file, line, '不提供预设或习惯文件入口');
  }
}

function hasHeading(text, title) {
  return linesOf(text).some((line) => line.trim() === `## ${title}`);
}

function checkGuide() {
  const file = path.join(ROOT, 'user.md');
  let text = '';
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    violations.push('user.md:1 → 仓库根缺少说明文件');
    return;
  }
  for (const title of ['项目介绍', '下载', '初次启动', '测试', '数据']) {
    if (!hasHeading(text, title)) {
      violations.push(`user.md:1 → 缺少标题 ${title}`);
    }
  }
  if (text.includes('http://') || text.includes('https://')) {
    violations.push('user.md:1 → 说明里不得写网址');
  }
  const facts = [
    '分拣匣',
    '没有预设',
    '复用',
    '安装包',
    '压缩包',
    '图片',
    '音频',
    '视频',
    '表格',
    '文档',
    '留在原地',
    'pnpm install',
    'pnpm dev',
    '监视目录',
    '归档根目录',
    'SQLite 原生模块',
    'Node 自带的 SQLite',
    'pnpm test',
    'pnpm check',
    '类型检查',
    'lint',
    '边界扫描',
    'filing.db',
    'sortbox-fork',
    'Sortbox\\sortbox',
    '不使用',
    '来源',
    '实际落点',
    '命中',
    '新建',
    '原因',
    '没有移动记录',
    '不被程序读取',
    '习惯'
  ];
  for (const fact of facts) {
    if (!text.includes(fact)) {
      violations.push(`user.md:1 → 说明缺少 ${fact}`);
    }
  }
}

for (const file of walk(path.join(ROOT, 'src')).concat(walk(path.join(ROOT, 'tests')))) {
  check(file);
}
checkGuide();
if (violations.length > 0) {
  for (const violation of violations) {
    console.error(violation);
  }
  process.exit(1);
}
