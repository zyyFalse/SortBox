import type { MainViewModel } from '@shared/viewmodel/MainViewModel';
import { useViewModel } from '../hooks/useViewModel';
import { formatBytes, formatTime } from '../format';

export function PendingView({ vm }: { vm: object }): JSX.Element {
  const model = vm as MainViewModel;
  const state = useViewModel(model);
  const dash = useViewModel(model.dashboard);
  return (
    <section className="page">
      <h1>整理目录</h1>
      <p>{dash.watchDir || '还没有选择要整理的目录'}</p>
      {dash.watchDir && state.watchFiles.length === 0 ? <p className="empty">这个目录里没有文件</p> : null}
      <table>
        <thead>
          <tr><th>文件</th><th>扩展名</th><th>大小</th><th>修改时间</th></tr>
        </thead>
        <tbody>
          {state.watchFiles.map((file) => (
            <tr key={file.path}>
              <td><button type="button" className="ghost" onClick={() => model.navigateContent('FileDetail', file)}>{file.fileName}</button></td>
              <td>{file.extension}</td>
              <td>{formatBytes(file.sizeBytes)}</td>
              <td>{formatTime(file.modifiedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function LogView({ vm }: { vm: object }): JSX.Element {
  const model = vm as MainViewModel;
  const state = useViewModel(model);
  return (
    <section className="page">
      <h1>处理记录</h1>
      {state.history.length === 0 ? <p className="empty">还没有整理记录</p> : null}
      <table>
        <thead>
          <tr><th>时间</th><th>这一轮</th><th></th></tr>
        </thead>
        <tbody>
          {state.history.map((round) => (
            <tr key={round.id}>
              <td>{formatTime(round.startedAt)}</td>
              <td>
                {round.dryRun ? '试运行，文件未移动。' : ''}
                扫描 {round.scanned}，归档 {round.filed}，留下 {round.stayed}，失败 {round.failed}
              </td>
              <td><button type="button" className="ghost" onClick={() => model.navigateContent('RoundDetail', round.id)}>查看</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function LibraryView({ vm }: { vm: object }): JSX.Element {
  const model = vm as MainViewModel;
  return (
    <section className="page">
      <h1>资料库</h1>
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const value = data.get('q');
          void model.search(typeof value === 'string' ? value : '');
        }}
      >
        <input name="q" placeholder="关键字" />
        <button type="submit">搜索</button>
      </form>
    </section>
  );
}

export function FolderView({ vm }: { vm: object }): JSX.Element {
  const model = vm as MainViewModel;
  const state = useViewModel(model);
  const dash = useViewModel(model.dashboard);
  return (
    <section className="page">
      <h1>文件夹</h1>
      <p>{dash.archiveRoot || '还没有选择整理后的目录'}</p>
      {dash.archiveRoot && state.folders.length === 0 ? <p className="empty">整理后的目录里还没有文件夹</p> : null}
      <table>
        <thead>
          <tr><th>名称</th><th>路径</th><th>文件数</th></tr>
        </thead>
        <tbody>
          {state.folders.map((folder) => (
            <tr key={folder.directory}>
              <td><button type="button" className="ghost" onClick={() => model.navigateContent('FolderDetail', folder.directory)}>{folder.label}</button></td>
              <td>{folder.directory}</td>
              <td>{folder.fileCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function SettingsView({ vm }: { vm: object }): JSX.Element {
  const model = vm as MainViewModel;
  const state = useViewModel(model);
  const deepseek = state.modelProvider === 'deepseek';
  return (
    <section className="page">
      <h1>设置</h1>
      <p>数据目录与参考实现分开。归宿由整理过程生成。</p>
      <form
        className="model-settings"
        onSubmit={(event) => {
          event.preventDefault();
          void model.saveModelSettings();
        }}
      >
        <label>
          提供方
          <select value={state.modelProvider} onChange={(event) => model.setModelProvider(event.target.value)}>
            <option value="openai">OpenAI</option>
            <option value="deepseek">DeepSeek</option>
          </select>
        </label>
        <label>
          模型
          <select value={state.modelId} onChange={(event) => model.setModelId(event.target.value)}>
            {state.modelChoices.map((choice) => (
              <option key={choice.id} value={choice.id}>{choice.label}</option>
            ))}
          </select>
        </label>
        <p>{deepseek ? '这些模型通过 DeepSeek 接口调用。' : '这些模型通过 OpenAI 接口调用。'}</p>
        <label>
          密钥
          <input type="password" value={state.modelSecret} autoComplete="off" onChange={(event) => model.setModelSecret(event.target.value)} />
        </label>
        <p>留空保存时保留已有密钥。密钥只写在本机数据库。</p>
        <label>
          补充提示
          <textarea value={state.filingHint} onChange={(event) => model.setFilingHint(event.target.value)} />
        </label>
        <p>留空则只按文件类型整理。写了内容后，模型会一并考虑，例如文件夹怎么称呼、哪些要分得更细。</p>
        <button type="submit">保存</button>
        <p>{state.modelNotice}</p>
      </form>
    </section>
  );
}
