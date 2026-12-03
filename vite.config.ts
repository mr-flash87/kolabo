import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // .htaccess ne doit jamais être mis en cache : le serveur refuse de le servir (403),
      // ce qui faisait échouer l'installation du service worker (et donc les notifications)
      includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png'],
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
        globIgnores: ['**/.htaccess', 'push-sw.js'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/\.well-known/],
        runtimeCaching: []
      }
    })
  ]
})
