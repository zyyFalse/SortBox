export class ServiceLocator {
  private readonly items = new Map<string, unknown>();

  register(token: string, service: unknown): void {
    this.items.set(token, service);
  }

  resolve<T>(token: string): T {
    const service = this.items.get(token);
    if (service === undefined) {
      throw new Error(`未注册的服务：${token}`);
    }
    return service as T;
  }
}
