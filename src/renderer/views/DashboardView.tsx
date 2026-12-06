import type { MainViewModel } from '@shared/viewmodel/MainViewModel';
import { useViewModel } from '../hooks/useViewModel';
import { formatTime } from '../format';

export function DashboardView({ vm }: { vm: object }): JSX.Element {
  const model = vm as MainViewModel;
  const state = useViewModel(model.dashboard);
  return (
    <section className="page">
      <h1>控制台</h1>
      {state.notice ? <p className="notice">{state.notice}</p> : null}
      <div className="stats">
        <div className="stat"><span>待处理</span><strong>{state.pendingCount}</strong></div>
        <div className="stat"><span>文件夹</span><strong>{state.folderCount}</strong></div>
      </div>
      <div className="form">
        <span>要整理的目录</span>
        <div className="row">
          <span>{state.watchDir || '尚未选择'}</span>
          <button type="button" className="ghost" onClick={() => void model.dashboard.chooseDirectory('watch')}>选择</button>
        </div>
        <span>整理后的目录</span>
        <div className="row">
          <span>{state.archiveRoot || '尚未选择'}</span>
          <button type="button" className="ghost" onClick={() => void model.dashboard.chooseDirectory('archive')}>选择</button>
        </div>
      </div>
      <div className="row">
        <button type="button" onClick={() => void model.dashboard.runNow().then(() => model.refresh())}>立即整理</button>
        <button type="button" className="ghost" onClick={() => void model.dashboard.stopRun()}>停止整理</button>
        <button type="button" className="ghost" onClick={() => void model.dashboard.setWatch(!state.watching)}>
          {state.watching ? '停止监视' : '开始监视'}
        </button>
        <label>
          <input
            type="checkbox"
            checked={state.dryRun}
            onChange={(event) => void model.dashboard.setDryRun(event.target.checked)}
          />
          {state.dryRun ? '试运行：开' : '试运行：关'}
        </label>
      </div>
      {state.progress.running ? (
        <div className="progress-wrap">
          <div className="progress">
            <div style={{ width: `${state.progress.total ? Math.round((100 * state.progress.done) / state.progress.total) : 0}%` }} />
          </div>
          <p>{state.progress.done}/{state.progress.total} {state.progress.fileName}</p>
        </div>
      ) : null}
      <h2>每一轮</h2>
      {state.rounds.length === 0 ? <p className="empty">还没有整理过</p> : null}
      <table>
        <thead>
          <tr>
            <th>时间</th>
            <th>扫描</th>
            <th>归档</th>
            <th>留下</th>
            <th>失败</th>
            <th>是否移动文件</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {state.rounds.map((round) => (
            <tr key={round.id}>
              <td>{formatTime(round.startedAt)}</td>
              <td>{round.scanned}</td>
              <td>{round.filed}</td>
              <td>{round.stayed}</td>
              <td>{round.failed}</td>
              <td>{round.dryRun ? '试运行、文件未移动' : '正式整理'}</td>
              <td><button type="button" className="ghost" onClick={() => model.navigateContent('RoundDetail', round.id)}>查看</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
