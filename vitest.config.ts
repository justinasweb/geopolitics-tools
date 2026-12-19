import { getViteConfig } from 'astro/config';

// Astro's Vite config, so a test can render a component with the container API (tests/unit/components.test.ts).
export default getViteConfig({
  // 30 s a test: the data-heavy ones (the route registry, layers, views) take a few seconds alone and more when `npm run check` runs lint and the type check beside them.
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 30_000 },
});
