// Configuration de Vite (l'outil qui lance et prépare l'app).
// Le module PWA rend l'app « installable » sur le téléphone et le PC.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Chemins relatifs : l'app fonctionne peu importe l'adresse où on la met en ligne.
  base: './',
  // Numéro de version affiché sous le clavier du NIP (date et heure de la préparation)
  define: {
    __VERSION_APP__: JSON.stringify(
      new Date().toLocaleString('sv-SE', { timeZone: 'America/Toronto' }).slice(0, 16).replace(' ', ' · '),
    ),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate', // l'app se met à jour toute seule
      // Fichiers gardés sur l'appareil pour que l'app s'ouvre même sans Internet
      // (incluant la police et le logo)
      workbox: { globPatterns: ['**/*.{js,mjs,css,html,png,woff2,webmanifest}'], maximumFileSizeToCacheInBytes: 5 * 1024 * 1024 },
      manifest: {
        name: 'Assistant Masso',
        short_name: 'Masso',
        description: 'Finances et dossiers de massothérapie',
        lang: 'fr-CA',
        theme_color: '#06205b', // bleu marine du logo C-A Nicol
        background_color: '#f6f8fc',
        display: 'standalone', // s'ouvre comme une vraie app, sans barre d'adresse
        start_url: '.',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          // Version avec plus de marge, pour les téléphones qui arrondissent les icônes
          { src: 'icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
