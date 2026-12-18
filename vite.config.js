import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The repository is expected to be named `slot-booking-frontend` when
// deployed to GitHub Pages. Local development and other hosts use `/`.
const base = process.env.GITHUB_ACTIONS ? '/slot-booking-frontend/' : '/';

export default defineConfig({
  plugins: [react()],
  base,
});
