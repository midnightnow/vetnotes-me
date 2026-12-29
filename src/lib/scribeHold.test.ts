import { expect, it, vi } from 'vitest';
import { structureViaGemini, structureViaCloud } from './services/gemini';
import { structureToSOAP } from './services/aiva';
import { structureTranscript } from './server/soap_structurer';
vi.mock('./firebase',()=>({auth:{get currentUser(){ throw Error('credential access'); }}}));
it('denies cloud SOAP before auth, BYOK, legacy calls and server credential acquisition',async()=>{
	const transport=vi.spyOn(globalThis,'fetch').mockRejectedValue(new Error('transport touched'));
	try {
		await expect(structureViaCloud('test')).rejects.toMatchObject({reason:'held'});
		await expect(structureViaGemini('test','test-only')).rejects.toMatchObject({reason:'held'});
		await expect(structureToSOAP('test',true)).rejects.toThrow('paused');
		await expect(structureTranscript('test')).rejects.toThrow('paused');
		expect(transport).not.toHaveBeenCalled();
	} finally { transport.mockRestore(); }
});

it('loads no analytics tag or page payload on the preview',async()=>{
	const ga=await import('./analytics/googleAnalytics');
	const send=vi.fn();
	vi.stubGlobal('gtag',send);
	try {
		ga.initGoogleAnalytics();
		ga.trackGaPageView('/patient/synthetic');
		expect(ga.gaEnabled()).toBe(false);
		expect(send).not.toHaveBeenCalled();
		expect(document.querySelector('script[src*="googletagmanager"]')).toBeNull();
	} finally { vi.unstubAllGlobals(); }
});

vi.mock('./server/pro_entitlement',()=>({hasProEntitlement:vi.fn(()=>{throw Error('entitlement lookup');})}));
it('returns 503 on direct signed-in SOAP requests before entitlement or model access',async()=>{
	const {POST}=await import('../routes/api/soap/structure/+server');
	const response=await POST({locals:{user:{uid:'synthetic'}},request:new Request('http://localhost/api/soap/structure',{method:'POST',body:JSON.stringify({transcript:'synthetic'})})} as Parameters<typeof POST>[0]);
	expect(response.status).toBe(503);
	expect(await response.json()).toMatchObject({success:false});
});
