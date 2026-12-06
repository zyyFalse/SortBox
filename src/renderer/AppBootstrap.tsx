import { createElement } from 'react';
import type { FilingApi } from '@shared/types/api';
import { MainViewModel } from '@shared/viewmodel/MainViewModel';
import { ServiceLocator } from './services/ServiceLocator';
import { ViewLocator } from './services/ViewLocator';
import { Shell, registerPages } from './views/pages';

export function bootstrap(api: FilingApi): { locator: ServiceLocator; views: ViewLocator; vm: MainViewModel; view: JSX.Element } {
  const locator = new ServiceLocator();
  locator.register('FilingApi', api);
  const views = new ViewLocator();
  registerPages(views);
  const vm = new MainViewModel(api);
  void vm.enter();
  return { locator, views, vm, view: createElement(Shell, { vm }) };
}
