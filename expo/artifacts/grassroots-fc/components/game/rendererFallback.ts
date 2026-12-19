export type KitRenderStatus = 'loading' | 'ready' | 'error';

export function shouldUseSvgFallback(platform: string, status: KitRenderStatus): boolean {
  return status === 'error' && (platform === 'ios' || platform === 'android');
}
