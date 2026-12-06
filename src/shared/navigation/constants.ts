/** 根层：还在初始化，还是已经进入主窗。 */
export const RootNavigationConstant = {
  INITIALIZATION: 'Initialization',
  MAIN: 'Main'
} as const;

/** 左侧六个菜单。归宿页叫文件夹。 */
export const MenuNavigationConstant = {
  DASHBOARD: 'Dashboard',
  PENDING: 'Pending',
  LOGS: 'Logs',
  LIBRARY: 'Library',
  FOLDERS: 'Folders',
  SETTINGS: 'Settings'
} as const;

/** 从菜单页再点进去的详情层。 */
export const ContentNavigationConstant = {
  FOLDER_DETAIL: 'FolderDetail',
  FILE_DETAIL: 'FileDetail',
  ROUND_DETAIL: 'RoundDetail',
  RESULT: 'Result'
} as const;

export const MENU_ORDER = [
  'Dashboard',
  'Pending',
  'Logs',
  'Library',
  'Folders',
  'Settings'
] as const;

export const MENU_LABEL: Record<(typeof MENU_ORDER)[number], string> = {
  Dashboard: '控制台',
  Pending: '整理目录',
  Logs: '处理记录',
  Library: '资料库',
  Folders: '文件夹',
  Settings: '设置'
};

/** 初始化、六个菜单、四个内容页，共 11 个入口。 */
export const PAGE_KEYS = [
  RootNavigationConstant.INITIALIZATION,
  ...MENU_ORDER,
  ContentNavigationConstant.FOLDER_DETAIL,
  ContentNavigationConstant.FILE_DETAIL,
  ContentNavigationConstant.ROUND_DETAIL,
  ContentNavigationConstant.RESULT
] as const;
