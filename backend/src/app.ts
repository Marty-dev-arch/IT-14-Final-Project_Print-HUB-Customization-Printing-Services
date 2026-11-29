import { createApp } from './createApp.js';

// Vercel's Express runtime discovers src/app.ts and expects a default export.
const app = createApp();

export default app;
