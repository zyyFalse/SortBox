/**
 * 一轮分拣：读证据、判断、必要时移动。
 * 工具读取只进 tool_trace。移动才进 agent_log。
 */
import { mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { extractLabels, type KnownFolder } from '@shared/filing/decide';
import { pathKey } from '../core/paths';
import { fileExtension } from '../model/naming';
import { probeFile } from '../probe/natureProbe';
import type { FilingDecider, FilingOutcome } from '../agent/filingAgent';
import { MoveGate } from '../agent/gate';
import type { Database } from '../storage/sqlite/Database';
import { FilingRepository } from '../storage/sqlite/FilingRepository';

export interface RoundTally {
  id: number;
  startedAt: number;
  finishedAt: number;
  scanned: number;
  filed: number;
  stayed: number;
  failed: number;
}

export interface RoundControl {
  stopped(): boolean;
  onProgress(done: number, total: number, fileName: string): void;
}

export class FilingService {
  private issued = 0;

  constructor(
    private readonly db: Database,
    private readonly decider: FilingDecider
  ) {}

  repo(): FilingRepository {
    return new FilingRepository(this.db.raw);
  }

  async runRound(watchDir: string, archiveRoot: string, now = Date.now(), control?: RoundControl): Promise<RoundTally> {
    const id = this.nextId(now);
    const dryRun = this.repo().getPreference('dry_run') === '1';
    const tally: RoundTally = { id, startedAt: now, finishedAt: now, scanned: 0, filed: 0, stayed: 0, failed: 0 };
    const names = await readdir(watchDir).catch(() => null);
    if (!names) {
      tally.failed = 1;
      tally.finishedAt = Date.now();
      this.repo().insertRound({ ...tally, dryRun });
      return tally;
    }
    const files: string[] = [];
    for (const name of names) {
      const full = path.join(watchDir, name);
      const info = await stat(full).catch(() => null);
      if (info?.isFile()) {
        files.push(full);
      }
    }
    for (const full of files) {
      if (control?.stopped()) {
        break;
      }
      control?.onProgress(tally.scanned, files.length, path.basename(full));
      tally.scanned += 1;
      const outcome = await this.fileOne(full, archiveRoot, tally.id, now, dryRun);
      if (outcome === 'filed') {
        tally.filed += 1;
      } else if (outcome === 'stayed') {
        tally.stayed += 1;
      } else {
        tally.failed += 1;
      }
      control?.onProgress(tally.scanned, files.length, '');
    }
    tally.finishedAt = Date.now();
    this.repo().insertRound({ ...tally, dryRun });
    return tally;
  }

  private nextId(preferred: number): number {
    const row = this.db.raw.prepare('SELECT COALESCE(MAX(id), 0) AS id FROM agent_round').get() as { id: number };
    const id = Math.max(preferred, Number(row.id) + 1, this.issued + 1);
    this.issued = id;
    return id;
  }

  private async fileOne(
    filePath: string,
    archiveRoot: string,
    roundId: number,
    now: number,
    dryRun: boolean
  ): Promise<'filed' | 'stayed' | 'failed'> {
    try {
      return await this.placeFile(filePath, archiveRoot, roundId, now, dryRun);
    } catch (error) {
      const existing = this.repo().findMaterialByKey(pathKey(filePath));
      const message = error instanceof Error ? error.message : '整理失败';
      const repo = this.repo();
      if (existing) {
        repo.markStay(existing.id, message, now);
      }
      this.noteFile(repo, roundId, filePath, 'failed', '', message, now);
      return 'failed';
    }
  }

  private async placeFile(
    filePath: string,
    archiveRoot: string,
    roundId: number,
    now: number,
    dryRun: boolean
  ): Promise<'filed' | 'stayed' | 'failed'> {
    const repo = this.repo();
    const existing = repo.findMaterialByKey(pathKey(filePath));
    if (existing?.status === 'filed') {
      this.noteFile(repo, roundId, filePath, 'stay', '', '已经归档', now);
      return 'stayed';
    }
    const info = await stat(filePath);
    const material =
      existing ??
      repo.insertMaterial({
        fileName: path.basename(filePath),
        originPath: filePath,
        pathKey: pathKey(filePath),
        extension: fileExtension(filePath),
        sizeBytes: info.size,
        now
      });
    const evidence = await probeFile(filePath);
    repo.insertTrace(roundId, material.id, 'probe', `title:${evidence.title ?? ''}`, now);
    const folders: KnownFolder[] = repo.listFolders();
    const decision = await this.decider.decide({
      evidence,
      folders,
      priorCounts: repo.priorCounts(material.id),
      sizeBytes: info.size,
      userHint: repo.getPreference('filing_hint') ?? ''
    });
    for (const detail of decision.traces) {
      repo.insertTrace(roundId, material.id, 'agent', detail, now);
    }
    for (const label of extractLabels(evidence.repairedName, evidence.title)) {
      repo.observe(material.id, label, now);
    }
    if (decision.action === 'stay' || dryRun) {
      const folderLabel = this.previewLabel(repo, decision);
      const stayedReason = decision.action === 'stay' ? decision.reason : '试运行，未移动';
      this.noteFile(repo, roundId, filePath, decision.action === 'stay' ? 'stay' : decision.action, folderLabel, stayedReason, now);
      repo.markStay(material.id, stayedReason, now);
      return 'stayed';
    }
    const folder =
      decision.action === 'create'
        ? await this.createFolder(repo, archiveRoot, decision.label, decision.kind, now)
        : repo.getFolder(decision.folderId);
    if (!folder) {
      repo.markStay(material.id, '文件夹不存在', now);
      this.noteFile(repo, roundId, filePath, 'failed', '', '文件夹不存在', now);
      return 'failed';
    }
    try {
      if (pathKey(filePath) !== pathKey(material.currentPath)) {
        repo.setCurrentPath(material.id, filePath);
      }
      const moved = await new MoveGate(repo, archiveRoot).commit(material.id, folder.id);
      repo.markFiled(material.id, folder.id, moved.actualPath, now);
      repo.insertMove({
        roundId,
        materialId: material.id,
        folderId: folder.id,
        folderLabel: folder.label,
        outcome: decision.action === 'create' ? 'created' : 'hit',
        fromPath: filePath,
        toPath: moved.actualPath,
        createdAt: now
      });
      this.noteFile(
        repo,
        roundId,
        filePath,
        decision.action === 'create' ? 'created' : 'hit',
        folder.label,
        decision.reason?.trim() || `归入${folder.label}`,
        now
      );
      return 'filed';
    } catch (error) {
      const message = error instanceof Error ? error.message : '移动失败';
      repo.markStay(material.id, message, now);
      this.noteFile(repo, roundId, filePath, 'failed', folder.label, message, now);
      return 'failed';
    }
  }

  private noteFile(
    repo: FilingRepository,
    roundId: number,
    filePath: string,
    action: string,
    folderLabel: string,
    reason: string,
    now: number
  ): void {
    repo.insertPreview({
      roundId,
      fileName: path.basename(filePath),
      action,
      folderLabel,
      reason,
      createdAt: now
    });
  }

  private previewLabel(repo: FilingRepository, decision: FilingOutcome): string {
    if (decision.action === 'create') {
      return decision.label;
    }
    if (decision.action === 'hit') {
      return repo.getFolder(decision.folderId)?.label ?? '';
    }
    return '';
  }

  private async createFolder(
    repo: FilingRepository,
    archiveRoot: string,
    label: string,
    kind: 'builtin' | 'specific',
    now: number
  ): Promise<ReturnType<FilingRepository['getFolder']>> {
    const directory = path.join(archiveRoot, label);
    await mkdir(directory, { recursive: true });
    return repo.insertFolder(label, kind, directory, now);
  }
}
