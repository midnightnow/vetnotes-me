/* VENDORED. Change it in core first and re-copy; scripts/check-vetrecord-vendored.mjs enforces it.
   core 2f091680de56f5fba33912608cf2287c1fcac915 packages/functions/src/lib/vetRecord/read.ts */
/**
 * The total loader for a .vet file's text. It never throws. A first line starting
 * `DOTVET-NOTE ` is a text-first container (R6): this library defines no such container,
 * so readers refuse it plainly instead of handing it to JSON.parse.
 */
export const TEXT_CONTAINER_MESSAGE =
  'This is a text-first .vet file. This reader cannot open those yet. Ask the sender for the standard .vet file.';

const MAGIC = 'DOTVET-NOTE ';

export type ReadVetFileResult =
  | { kind: 'json'; data: unknown }
  | { kind: 'text_container'; message: string }
  | { kind: 'not_json' };

export function readVetFile(text: string): ReadVetFileResult {
  if (typeof text !== 'string') return { kind: 'not_json' };
  const t = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const nl = t.indexOf('\n');
  const first = (nl === -1 ? t : t.slice(0, nl)).replace(/\r/g, '');
  if (first.startsWith(MAGIC)) return { kind: 'text_container', message: TEXT_CONTAINER_MESSAGE };
  try {
    return { kind: 'json', data: JSON.parse(t) as unknown };
  } catch {
    return { kind: 'not_json' };
  }
}
