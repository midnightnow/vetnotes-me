import { createClassComponent } from 'svelte/legacy';
import { expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import Page from './+page.svelte';
const listeners = vi.hoisted(() => new Map<string,{next: (value:unknown)=>void, stop: ReturnType<typeof vi.fn>}>());
vi.mock('$lib/firebase',()=>({db:{}}));
vi.mock('firebase/firestore',()=>({
 doc: (_db: unknown,path:string)=>path,
 onSnapshot: (path:string,next:(value:unknown)=>void)=>{
  const stop=vi.fn();
  listeners.set(path,{next,stop});
  return stop;
 }
}));
it('unsubscribes and ignores a late callback when the patient route changes',async()=>{
 const data=(slug:string)=>({slug, activePath:'notes/'+slug, patientContext:null, pending:true});
 const props = {data:data('one')};
 const target=document.createElement('div');
 const app=createClassComponent({component:Page,target,props:props as any});
 flushSync();
 const note=(name:string)=>({exists:()=>true,data:()=>({registry:{patients:[{name}]}})});
 const first=listeners.get('notes/one')!;
 first.next(note('FelineOne'));flushSync();
 expect(target.textContent).toContain('FelineOne');
 app.$set({data:data('two')});flushSync();
 expect(first.stop).toHaveBeenCalledOnce();
 expect(target.textContent).not.toContain('FelineOne');
 const second=listeners.get('notes/two')!;
 second.next(note('FelineTwo'));first.next(note('FelineOne'));flushSync();
 expect(target.textContent).toContain('FelineTwo');
 expect(target.textContent).not.toContain('FelineOne');
 app.$destroy();
 expect(second.stop).toHaveBeenCalledOnce();
});
