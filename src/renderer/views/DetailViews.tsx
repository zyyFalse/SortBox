import type { MainViewModel } from '@shared/viewmodel/MainViewModel';
import type { RoundMoveRow, RoundPreviewRow } from '@shared/types/api';
import { useViewModel } from '../hooks/useViewModel';
import { formatBytes, formatTime } from '../format';

export function FolderDetailView({ vm }: { vm: object }): JSX.Element {
  const model = vm as MainViewModel;
  const state = useViewModel(model);
  return (
    <section className="page">
      <h1>{state.folder?.label ?? '文件夹'}</h1>
      <p>{state.folder?.directory}</p>
      {state.folderFiles.length === 0 ? <p className="empty">这个文件夹里没有文件</p> : null}
      <table>
        <thead>
          <tr><th>文件</th><th>扩展名</th><th>大小</th><th>修改时间</th></tr>
        </thead>
        <tbody>
          {state.folderFiles.map((file) => (
            <tr key={file.path}>
              <td><button type="button" className="ghost" onClick={() => model.navigateContent('FileDetail', file)}>{file.fileName}</button></td>
              <td>{file.extension}</td>
              <td>{formatBytes(file.sizeBytes)}</td>
              <td>{formatTime(file.modifiedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="ghost" onClick={() => model.goBack()}>返回</button>
    </section>
  );
}

export function FileDetailView({ vm }: { vm: object }): JSX.Element {
  const model = vm as MainViewModel;
  const state = useViewModel(model);
  const legacy = useViewModel(model.fileDetail);
  const file = state.inspected;
  const detail = legacy.detail;
  return (
    <section className="page">
      <h1>{file?.fileName ?? detail?.fileName ?? '文件'}</h1>
      {file ? (
        <div className="form">
          <label>扩展名</label><span>{file.extension || '无'}</span>
          <label>大小</label><span>{formatBytes(file.sizeBytes)}</span>
          <label>修改时间</label><span>{formatTime(file.modifiedAt)}</span>
          <label>当前路径</label><span>{file.path}</span>
          <label>来源</label><span>{file.originPath ?? '没有更早的路径记录'}</span>
          <label>所在文件夹</label><span>{file.folderLabel ?? '仍在整理目录'}</span>
        </div>
      ) : detail ? (
        <div className="form">
          <label>状态</label><span>{detail.status === 'filed' ? '已归档' : '仍在整理目录'}</span>
          <label>大小</label><span>{formatBytes(detail.sizeBytes)}</span>
          <label>当前路径</label><span>{detail.currentPath}</span>
          <label>来源</label><span>{detail.originPath}</span>
          <label>文件夹</label><span>{detail.folderLabel ?? ''}</span>
        </div>
      ) : null}
      <button type="button" className="ghost" onClick={() => model.goBack()}>返回</button>
    </section>
  );
}

export function RoundDetailView({ vm }: { vm: object }): JSX.Element {
  const model = vm as MainViewModel;
  const state = useViewModel(model);
  const round = state.round;
  return (
    <section className="page">
      <h1>这一轮</h1>
      {round ? (
        <p>
          {round.dryRun ? '试运行，文件未移动。' : ''}
          扫描 {round.scanned}，归档 {round.filed}，留下 {round.stayed}，失败 {round.failed}
        </p>
      ) : (
        <p className="empty">没有这一轮</p>
      )}
      {roundFiles(state).length === 0 ? <p className="empty">这一轮没有文件记录</p> : null}
      <table>
        <thead>
          <tr><th>文件</th><th>结果</th><th>原因</th></tr>
        </thead>
        <tbody>
          {roundFiles(state).map((row) => (
            <tr key={row.id}>
              <td>{row.fileName}</td>
              <td>{row.result}</td>
              <td>{row.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="ghost" onClick={() => model.goBack()}>返回</button>
    </section>
  );
}

function roundFiles(state: {
  round: { dryRun: boolean } | null;
  roundPreviews: RoundPreviewRow[];
  roundMoves: RoundMoveRow[];
}): Array<{ id: number; fileName: string; result: string; reason: string }> {
  const dry = state.round?.dryRun === true;
  if (state.roundPreviews.length > 0) {
    return state.roundPreviews.map((row) => ({
      id: row.id,
      fileName: row.fileName,
      result: resultText(row.action, row.folderLabel, dry),
      reason: row.reason
    }));
  }
  return state.roundMoves.map((row) => ({
    id: row.id,
    fileName: row.fileName,
    result: row.outcome === 'hit' ? '归档' : '新建',
    reason: '这次没有记下原因'
  }));
}

function resultText(action: string, folder: string, dry: boolean): string {
  if (action === 'failed') {
    return '失败';
  }
  if (action === 'stay') {
    return '留下';
  }
  const place = folder || '文件夹';
  if (dry) {
    return `打算归入${place}`;
  }
  if (action === 'create' || action === 'created') {
    return `新建${place}`;
  }
  return `归档到${place}`;
}

export function ResultView({ vm }: { vm: object }): JSX.Element {
  const model = vm as MainViewModel;
  const state = useViewModel(model);
  return (
    <section className="page">
      <h1>搜索结果</h1>
      {state.materials.length === 0 ? <p className="empty">没有匹配的文件</p> : null}
      <table>
        <thead><tr><th>文件</th><th>路径</th><th>状态</th><th>大小</th><th>文件夹</th></tr></thead>
        <tbody>
          {state.materials.map((file) => (
            <tr key={file.id}>
              <td>{file.fileName}</td>
              <td>{file.currentPath}</td>
              <td>{file.status === 'filed' ? '已归档' : '仍在整理目录'}</td>
              <td>{file.sizeBytes}</td>
              <td>{file.folderLabel ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="ghost" onClick={() => model.goBack()}>返回</button>
    </section>
  );
}
