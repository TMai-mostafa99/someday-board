import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative paths let the same build work at any GitHub Pages address.
export default defineConfig({ base: './', plugins: [react()] })
