import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';

/* Live checks that call real services and cost money. Never matched by `npm test`
   (vitest.config.ts includes src/** only). Run with `npm run eval:scribe`. */
export default defineConfig({
	plugins: [sveltekit()],
	test: {
		include: ['evals/**/*.eval.ts'],
		environment: 'node',
		testTimeout: 60 * 60 * 1000,
		fileParallelism: false,
		env: {
			// src/lib/firebase.ts needs a syntactically valid key at import; nothing here uses it.
			VITE_FIREBASE_API_KEY: 'AIzaSyTEST-not-a-real-key-hermetic-tests-only'
		}
	}
});
