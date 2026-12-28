import { afterEach, expect, it, vi } from 'vitest';
import { consultMic } from './consultMic';
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
function setup(agreed = true) {
 const confirm = vi.spyOn(window,'confirm').mockReturnValue(agreed);
 const stop = vi.fn();
 const getUserMedia = vi.fn(async () => ({getTracks: () => [{stop}]}));
 vi.stubGlobal('navigator',{mediaDevices:{getUserMedia}});
 return {mic:consultMic(),confirm,stop,getUserMedia};
}
it('refusal never requests a device', async () => {
 const {mic,getUserMedia,confirm} = setup(false);
 await mic.start(true);
 expect(confirm).toHaveBeenCalledWith(expect.stringContaining('before redaction'));
 expect(getUserMedia).not.toHaveBeenCalled();
});
it('only captures once and asks again after stop',async () => {
 const {mic,getUserMedia,confirm,stop} = setup();
 await Promise.all([mic.start(false),mic.start(false)]);
 expect(getUserMedia).toHaveBeenCalledTimes(1);
 mic.stop(); await mic.start(false); mic.destroy();
 expect(confirm).toHaveBeenCalledTimes(2);
 expect(stop).toHaveBeenCalledTimes(2);
});
it('releases a late permission result after leaving',async () => {
 const {mic,stop} = setup();
 const pending = mic.start(true); mic.destroy();
 expect(await pending).toBeUndefined();
 expect(stop).toHaveBeenCalledOnce();
});
