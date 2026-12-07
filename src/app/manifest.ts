import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Garage.co — Workshop Management SaaS',
    short_name: 'Garage.co',
    description:
      'Multi-tenant SaaS platform for 2-wheeler and 4-wheeler garages in India.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0f172a',
    theme_color: '#e11d48',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  };
}
