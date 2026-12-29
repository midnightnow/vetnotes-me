import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';

// Do not load a test runner or any cloud clients without a local input.
if (!process.env.SCRIBE_EVAL_RESCORE) {
	throw new Error('Paid scribe evaluation disabled. Set SCRIBE_EVAL_RESCORE to a saved results.json.');
}
export default defineConfig({
	plugins: [sveltekit()],
	test: {
		include: ['evals/scribe-truth.eval.ts'],
		environment: 'node',
		testTimeout: 60 * 60 * 1000,
		fileParallelism: false,
		env: {
			// src/lib/firebase.ts needs a syntactically valid key at import; nothing here uses it.
			VITE_FIREBASE_API_KEY: 'AIzaSyTEST-not-a-real-key-hermetic-tests-only'
		}
	}
});
