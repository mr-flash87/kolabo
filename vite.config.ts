import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png', '.htaccess', 'push-sw.js'],
      manifest: {
        name: 'KOLABO – Influenceurs & Marques',
        short_name: 'KOLABO',
        description: "La plateforme qui connecte influenceurs et entreprises d'Afrique de l'Ouest, avec paiement sécurisé Mobile Money.",
        lang: 'fr',
        theme_color: '#235BF7',
        background_color: '#ECEFF4',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        importScripts: ['/push-sw.js'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/\.well-known/],
        runtimeCaching: []
      }
    })
  ]
})
