export type KitRenderStatus = 'loading' | 'ready' | 'error';

export function shouldUseSvgFallback(
  platform: string,
  status: KitRenderStatus,
  artworkReady = false,
): boolean {
  if (platform === 'web') return status !== 'ready' || !artworkReady;
  return status === 'error' && (platform === 'ios' || platform === 'android');
}
