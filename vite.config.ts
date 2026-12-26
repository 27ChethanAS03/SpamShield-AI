import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  const hmrDisabled = process.env.DISABLE_HMR === 'true';

  return {
    plugins: [
      react(),
      tailwindcss(),
      // In AI Studio's cloud preview, Vite 8 still opens port 24678 and emits a WebSocket
      // connect call in /@vite/client even when server.hmr is false. When DISABLE_HMR=true,
      // neutralize the WebSocket connection while preserving updateStyle/removeStyle/ErrorOverlay.
      ...(hmrDisabled
        ? [
            {
              name: 'disable-hmr-client-ws',
              apply: 'serve' as const,
              enforce: 'post' as const,
              transform(code: string, id: string) {
                const cleanId = id.split('?', 1)[0].replace(/\\/g, '/');
                if (
                  !cleanId.endsWith('/vite/dist/client/client.mjs') &&
                  !cleanId.endsWith('/@vite/client')
                ) {
                  return null;
                }
                const target = 'transport.connect(createHMRHandler(handleMessage));';
                if (!code.includes(target)) {
                  return null;
                }
                return {
                  code: code.replace(target, '/* HMR WebSocket disabled via DISABLE_HMR=true */'),
                  map: null,
                };
              },
            },
          ]
        : []),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', '@supabase/supabase-js', 'recharts'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // Allow preview hosts (*.run.app) when Vite runs in middlewareMode behind Express.
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: !hmrDisabled,
      // Vite 8 requires server.ws = false explicitly to stop binding port 24678 when HMR is disabled.
      ...(hmrDisabled ? {ws: false as const} : {}),
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: hmrDisabled ? null : {},
    },
  };
});
