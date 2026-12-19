import { Platform } from 'react-native';

let webSkiaPromise: Promise<void> | null = null;

export function ensureSkiaRuntime(): Promise<void> {
  if (Platform.OS !== 'web') return Promise.resolve();
  if (webSkiaPromise) return webSkiaPromise;

  webSkiaPromise = import('@shopify/react-native-skia/lib/module/web/LoadSkiaWeb')
    .then(({ LoadSkiaWeb }) =>
      LoadSkiaWeb({
        locateFile: file => {
          if (!file.endsWith('.wasm') || typeof window === 'undefined') return file;
          return new URL('canvaskit.wasm', window.location.href).href;
        },
      }),
    )
    .catch(error => {
      webSkiaPromise = null;
      throw error;
    });

  return webSkiaPromise;
}
