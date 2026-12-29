import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { get } from 'svelte/store';
import Signup from './signup/+page.svelte';
import Login from './login/+page.svelte';
import { initAuth, destroyAuth, user } from '$lib/stores/auth';
import { initAuthListener } from '$lib/auth';

const h = vi.hoisted(() => {
  const listeners = new Set<(u:any)=>void>();
  const auth:{currentUser:any} = {currentUser:null};
  const listen = (_:unknown, cb:(u:any)=>void) => { listeners.add(cb); return ()=>listeners.delete(cb); };
  const login = async () => {
    const u = { uid:'synthetic', getIdToken:async ()=>'mock-token' };
    auth.currentUser=u;
    listeners.forEach(fn=>fn(u));
    return {user:u};
  };
  return {auth,listen,login,listeners,goto:vi.fn(),post:vi.fn()};
});
vi.mock('$app/navigation',()=>({goto:h.goto}));
vi.mock('$app/stores',async()=>({page:(await import('svelte/store')).readable({url:new URL('https://example.invalid/')})}));
vi.mock('$lib/firebase',()=>({auth:h.auth,googleProvider:{}}));
vi.mock('$lib/services/vetsorcery',()=>({resolveClinicContext:async()=>null,clearClinicContext:vi.fn()}));
vi.mock('firebase/auth',()=>({
  signInWithPopup:h.login, createUserWithEmailAndPassword:h.login, signInWithEmailAndPassword:h.login,
  updateProfile:vi.fn(),getIdToken:async(u:any)=>u.getIdToken(),onIdTokenChanged:h.listen,onAuthStateChanged:h.listen,
  signOut:async()=>{h.auth.currentUser=null;h.listeners.forEach(fn=>fn(null));}
}));
let cleanup:()=>void;
let component:ReturnType<typeof mount> | undefined;
beforeEach(()=>{
  h.post.mockReset(); h.goto.mockClear(); h.auth.currentUser=null;
  vi.stubGlobal('fetch',h.post); initAuth(); cleanup=initAuthListener();
});
afterEach(async()=>{
  if(component)await unmount(component);
  component=undefined;
  cleanup();destroyAuth();user.set(null);vi.unstubAllGlobals();
});
async function submit(provider:string) {
  if(provider==='Google'){
    const button=[...document.querySelectorAll('button')].find(b=>b.textContent?.includes('Google'))!;
    button.click();
  }else{
    for(const input of document.querySelectorAll('input')){
      input.value=input.type==='password'?'synthetic-test-only':input.type==='email'?'test@example.invalid':'Tester';
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    await tick();
    document.querySelector('form')!.dispatchEvent(new Event('submit',{cancelable:true}));
  }
  await new Promise(r=>setTimeout(r,0));await tick();
}
for(const [page,Page] of [['signup',Signup],['login',Login]] as const){
  for(const provider of ['email','Google']){
    for(const status of [200,401,503,0]){
      it(page+' '+provider+' session '+status,async()=>{
        h.post.mockImplementation(async()=>{
          if(!status)throw Error('offline');
          return Response.json({status:status===200?'ok':'failed'},{status});
        });
        component=mount(Page,{target:document.body});
        await submit(provider);
        expect(h.goto).toHaveBeenCalledTimes(status===200?1:0);
        expect(h.post.mock.calls.filter(c=>JSON.parse(c[1].body).token)).toHaveLength(1);
        expect(get(user)?.uid).toBe(status===200?'synthetic':undefined);
        if(status!==200) {
          expect(h.auth.currentUser).toBeNull();
          expect(document.body.textContent).toMatch(/session/i);
          h.post.mockImplementation(async()=>Response.json({status:'ok'}));
          await submit(provider);
          expect(h.goto).toHaveBeenCalledOnce();
        }
      });
    }
  }
}

it('rejects an HTTP 200 response that did not confirm a session',async()=>{
  h.post.mockImplementation(async()=>Response.json({status:'cleared'}));
  component=mount(Login,{target:document.body});
  await submit('email');
  expect(h.goto).not.toHaveBeenCalled();
  expect(get(user)).toBeNull();
  expect(h.auth.currentUser).toBeNull();
});
it('one listener renews a restored login and clears on sign-out', async()=>{
  expect(h.listeners.size).toBe(1);
  const notify=[...h.listeners][0];
  const restored={uid:'synthetic', getIdToken:async ()=>'refreshed-test-token'};
  h.auth.currentUser=restored;
  h.post.mockImplementation(async()=>Response.json({status:'ok'}));
  await notify(restored);
  expect(get(user)?.uid).toBe('synthetic');
  h.post.mockRejectedValueOnce(Error('offline'));
  await notify(restored);
  expect(get(user)?.uid).toBe('synthetic');
  h.post.mockImplementation(async()=>Response.json({status:'cleared'}));
  await notify(null);
  expect(get(user)).toBeNull();
  expect(h.post).toHaveBeenCalledTimes(3);
  expect(JSON.parse(h.post.mock.calls[2][1].body)).toEqual({token:null});
});
