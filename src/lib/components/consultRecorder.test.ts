import { afterEach, expect, it, vi } from 'vitest';
import { mount, unmount, tick } from 'svelte';
import Editor from './VetNotesEditor.svelte';
vi.mock('$lib/stores/auth', async () => {
 const {readable} = await import('svelte/store');
 return {initAuth:vi.fn(),user:readable(null),isAuthenticated:readable(false),loading:readable(false)};
});
let app: ReturnType<typeof mount> | undefined;
afterEach(async () => {
 if (app) await unmount(app);
 app = undefined;
 vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.innerHTML = '';
});
function setup() {
 const stop = vi.fn();
 const acquire = vi.fn(async () => ({getTracks: () => [{stop}]}));
 vi.stubGlobal('navigator', {mediaDevices:{getUserMedia:acquire},language:'en-AU'});
 vi.spyOn(window,'confirm').mockReturnValue(true);
 let speech:any;
 vi.stubGlobal('SpeechRecognition',class {constructor(){speech=this} start(){} stop(){} abort(){}});
 vi.stubGlobal('MediaRecorder',class {state='inactive';onstop?:()=>void;start(){this.state='recording'}stop(){this.state='inactive';this.onstop?.()}});
 app = mount(Editor,{target:document.body});
 const click = async (action='Start') => {
  document.querySelector<HTMLButtonElement>('button[aria-label="'+action+' recording"]')!.click();
  await new Promise(resolve => setTimeout(resolve,0)); await tick();
 };
 return {stop,acquire,click,speech:()=>speech};
}
it('shows active recording and releases on stop',async()=>{
 const {stop,click}=setup();await click();
 expect(document.body.textContent).toContain('Recording — speak naturally');
 await click('Stop');expect(stop).toHaveBeenCalledOnce();
});
it('releases when leaving',async()=>{
 const {stop,click}=setup();await click();await unmount(app!);app=undefined;expect(stop).toHaveBeenCalledOnce();
});
it('allows retry after permission denial',async()=>{
 const {acquire,click}=setup();acquire.mockRejectedValueOnce(new Error('Denied'));await click();
 expect(document.body.textContent).toContain('Check site permissions');await click();expect(acquire).toHaveBeenCalledTimes(2);
});
it('stops on network failure without submitting a partial draft',async()=>{
 const {stop,click,speech}=setup();await click();speech().onerror({error:'network'});await tick();
 expect(document.body.textContent).toContain('Transcription interrupted');expect(stop).toHaveBeenCalledOnce();
});
vi.mock('$lib/services/gemini', () => ({
 structureViaCloud: vi.fn(async () => ({
  subjective:'Owner declined radiographs.',objective:'',assessment:'',plan:'',aivaSuggestions:['Review history separately']
 }))
}));
it('allows manual entry when recording is declined',async()=>{
 const {acquire,click}=setup();
 vi.mocked(window.confirm).mockReturnValue(false);
 await click();
 expect(acquire).not.toHaveBeenCalled();
 const editor=document.querySelector<HTMLTextAreaElement>('textarea[placeholder="Draft clinical notes here..."]')!;
 editor.value='Manual synthetic consult';editor.dispatchEvent(new Event('input'));await tick();
 expect(editor.value).toBe('Manual synthetic consult');
});
it('shows mock draft separately from suggestions',async()=>{
 const {speech,click}=setup();await click();
 speech().onresult({resultIndex:0,results:[{0:{transcript:'Owner declined radiographs.'},isFinal:true}]});
 await click('Stop');
 const record=document.querySelector('#soap-stream-box .prose')?.textContent;
 expect(record).toContain('Owner declined radiographs.');
 expect(record).not.toContain('Review history separately');
 expect(document.querySelector('[data-testid="aiva-suggestions"]')?.textContent).toContain('Review history separately');
});

it('exports a corrected consultation through the actual reader, unsigned and without suggestions', async () => {
 const { readVetnotesFile } = await import('../vetRecord/reader');
 const { speech, click } = setup();
 await click();
 speech().onresult({resultIndex:0, results:[{0:{transcript:'Owner declined radiographs.'},isFinal:true}]});
 await click('Stop');
 const edit=document.querySelector<HTMLTextAreaElement>('textarea[placeholder="Draft clinical notes here..."]')!;
 edit.value='Correction. Imaging deferred by owner.'; edit.dispatchEvent(new Event('input')); await tick();
 const capture=vi.fn((_blob:Blob) => 'blob:test');
 vi.stubGlobal('URL',class extends URL { static createObjectURL=capture; static revokeObjectURL=vi.fn(); });
 vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
 const button=[...document.querySelectorAll('button')].find(b=>b.textContent?.trim()==='Export .vet')!;
 button.click();
 await vi.waitFor(()=>expect(capture).toHaveBeenCalledOnce());
 const json=await new Promise<string>((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result));
  reader.onerror=()=>reject(reader.error);
  reader.readAsText(capture.mock.calls[0][0]);
 });
 const opened=await readVetnotesFile(json);
 expect(opened.kind).toBe('record');
 if(opened.kind!=='record') throw new Error('reader rejected draft');
 expect(opened.integrity.ok).toBe(true);
 expect(opened.record.notes[0].signoff).toBe('unsigned');
 expect(opened.record.subject.species).toBeNull();
 expect(opened.text).toContain(edit.value);
 expect(json).not.toMatch(/Review history separately|declined radiographs/);
 const altered=await readVetnotesFile(json.replace('Imaging deferred','Imaging accepted'));
 expect(altered).toMatchObject({kind:'record',integrity:{ok:false,reason:'note_changed'}});
});

it('withholds an invented route from the working record, copy, export and session draft', async () => {
 const {structureViaCloud}=await import('../services/gemini');
 vi.mocked(structureViaCloud).mockResolvedValueOnce({subjective:'',objective:'',assessment:'',plan:'Tablet PO',missedCharges:[]});
 const {speech,click}=setup();
 await click();
 speech().onresult({resultIndex:0,results:[{0:{transcript:'Tablet once daily'},isFinal:true}]});
 await click('Stop');
 expect(document.querySelector('[data-testid="note-checks"]')?.textContent).toContain('withheld');
 expect(document.querySelector('#soap-stream-box .prose')?.textContent?.trim()).toBe('Tablet once daily');
 for(const name of ['Export .vet','Copy Note']) {
  expect([...document.querySelectorAll('button')].find(b=>b.textContent?.trim()===name)?.disabled).toBe(true);
 }
 await new Promise(resolve=>setTimeout(resolve,650));
 expect(JSON.stringify(sessionStorage)).not.toContain('Tablet PO');
});
