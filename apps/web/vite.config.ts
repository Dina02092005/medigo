import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { quasar, transformAssetUrls } from '@quasar/vite-plugin';
import { fileURLToPath } from 'node:url';
export default defineConfig({plugins:[vue({template:{transformAssetUrls}}),quasar({sassVariables:fileURLToPath(new URL('./src/css/quasar.variables.scss',import.meta.url))})],server:{port:5175,strictPort:true}});
