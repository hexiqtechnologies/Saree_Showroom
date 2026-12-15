import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
const mem=!!process.env.VITE_MEM // single-file preview build
export default defineConfig({plugins:[react()],build:{chunkSizeWarningLimit:720,rollupOptions:{output:mem?{inlineDynamicImports:true}:{manualChunks:{react:['react','react-dom','react-router-dom'],motion:['framer-motion'],gsap:['gsap','@gsap/react','lenis'],three:['three']}}}}})
