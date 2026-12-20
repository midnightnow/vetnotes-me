import type { RequestHandler } from './$types';
import { sitemapXml } from '$lib/seo/pageMeta';

export const GET: RequestHandler = () =>
	new Response(sitemapXml(), {
		headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }
	});
