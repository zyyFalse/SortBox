export function formatTime(value: number): string {
  return new Date(value).toLocaleString();
}

export function formatBytes(value: number): string {
  return `${value} 字节`;
}
