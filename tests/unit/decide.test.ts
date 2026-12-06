import { describe, expect, it } from 'vitest';
import { decideFiling, type KnownFolder } from '@shared/filing/decide';

const pdf = {
  fileName: 'a.pdf',
  extension: 'pdf',
  repairedName: 'a.pdf',
  title: null as string | null,
  archiveNames: [] as string[]
};

describe('decideFiling', () => {
  it('creates a builtin folder when nothing exists and the type is known', () => {
    const decision = decideFiling({ evidence: pdf, folders: [], priorCounts: {} });
    expect(decision).toEqual({ action: 'create', label: '文档', kind: 'builtin' });
  });

  it('stays when the type is unknown', () => {
    const decision = decideFiling({
      evidence: { ...pdf, fileName: 'a.xyz', extension: 'xyz', repairedName: 'a.xyz' },
      folders: [],
      priorCounts: {}
    });
    expect(decision.action).toBe('stay');
  });

  it('hits an existing folder and does not create a second one', () => {
    const folders: KnownFolder[] = [{ id: 3, label: '文档', kind: 'builtin', createdAt: 1 }];
    const decision = decideFiling({ evidence: pdf, folders, priorCounts: {} });
    expect(decision).toEqual({ action: 'hit', folderId: 3, label: '文档' });
  });

  it('prefers the earlier folder when two names are equally supported', () => {
    const folders: KnownFolder[] = [
      { id: 2, label: '课件', kind: 'specific', createdAt: 2 },
      { id: 1, label: '课件', kind: 'specific', createdAt: 1 }
    ];
    const decision = decideFiling({
      evidence: { ...pdf, title: '课件' },
      folders,
      priorCounts: {}
    });
    expect(decision).toEqual({ action: 'hit', folderId: 1, label: '课件' });
  });

  it('prefers a specific folder over the coarse category', () => {
    const folders: KnownFolder[] = [
      { id: 1, label: '文档', kind: 'builtin', createdAt: 1 },
      { id: 2, label: '课件', kind: 'specific', createdAt: 2 }
    ];
    const decision = decideFiling({
      evidence: { ...pdf, repairedName: '课件-1.pdf', title: '课件' },
      folders,
      priorCounts: {}
    });
    expect(decision).toEqual({ action: 'hit', folderId: 2, label: '课件' });
  });
});
