import express from 'express';
import { createApp } from './createApp.js';

// Vercel's Express runtime discovers src/app.ts and expects a default export.
// Keep the Express import in this entrypoint so Vercel can detect the framework.
const app = createApp(undefined, express());

export default app;
