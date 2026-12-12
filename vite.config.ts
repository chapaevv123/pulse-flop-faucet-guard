import { defineConfig } from 'vite';

export default defineConfig({ base: '/pulse-flop-faucet-guard/', build: { outDir: 'web-dist', modulePreload: { polyfill: false } } });
