import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  base:'./',
  plugins:[react()],
  server:{port:5180,strictPort:true},
  build:{
    outDir:'dist',
    emptyOutDir:true,
    // Offline report fonts are large and stable. Cache them independently
    // of report code and keep both out of the initial studio load.
    rolldownOptions:{
      output:{
        codeSplitting:{
          groups:[{name:'report-fonts',test:/report-math-css\.ts$/}],
        },
      },
    },
  },
});
