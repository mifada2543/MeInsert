/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */

import { mkdir, copyFile, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompress, constants } from 'node:zlib';
import { build } from 'esbuild';
import { optimizeExifTool, sha256, upstreamName } from './optimize-exiftool.mjs';
import { promisify } from 'node:util';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const nm = join(root, 'node_modules');
const vendor = join(root, 'assets', 'vendor');
const licenses = join(vendor, 'licenses');
const licenseHeader = (await readFile(fileURLToPath(import.meta.url), 'utf8')).split('\n').slice(0, 3).join('\n') + '\n';
const decoderBanner = '/* Brotli decoder: Copyright 2013 Google Inc. Apache-2.0. See assets/THIRD_PARTY_LICENSES.md. */\n';
const copies = [
  ['@colorhythm/exiftool-wasm/LICENSE', 'licenses/exiftool-wasm-LICENSE'],
  ['mediabunny/dist/bundles/mediabunny.min.mjs', 'mediabunny.mjs'],
  ['mediabunny/LICENSE', 'licenses/mediabunny-LICENSE'],
  ['@mediabunny/flac-encoder/LICENSE', 'licenses/mediabunny-flac-encoder-LICENSE'],
  ['@mediabunny/flac-encoder/licenses/libflac/COPYING.Xiph', 'licenses/libflac-COPYING.Xiph'],
  ['@mediabunny/mp3-encoder/LICENSE', 'licenses/mediabunny-mp3-encoder-LICENSE'],
  ['@mediabunny/mp3-encoder/licenses/lame/LICENSE', 'licenses/lame-LICENSE'],
  ['@mediabunny/mp3-encoder/licenses/lame/COPYING', 'licenses/lame-COPYING'],
  ['@mediabunny/aac-encoder/LICENSE', 'licenses/mediabunny-aac-encoder-LICENSE'],
  ['@mediabunny/aac-encoder/licenses/ffmpeg/LICENSE.md', 'licenses/ffmpeg-LICENSE.md'],
  ['@mediabunny/aac-encoder/licenses/ffmpeg/COPYING.LGPLv2.1', 'licenses/ffmpeg-COPYING.LGPLv2.1'],
  ['pdf-lib/dist/pdf-lib.esm.min.js', 'pdf-lib.esm.js'],
  ['pdf-lib/LICENSE.md', 'licenses/pdf-lib-LICENSE.md'],
  ['browser-id3-writer/dist/browser-id3-writer.mjs', 'browser-id3-writer.mjs'],
  ['browser-id3-writer/LICENSE.md', 'licenses/browser-id3-writer-LICENSE.md'],
  ['fflate/esm/browser.js', 'fflate.mjs'],
  ['fflate/LICENSE', 'licenses/fflate-LICENSE'],
  ['base64-js/LICENSE', 'licenses/base64-js-LICENSE'],
];
await mkdir(vendor, { recursive: true });
await mkdir(licenses, { recursive: true });
for (const [from, to] of copies) {
  const src = join(nm, from);
  const dest = join(vendor, to);
  await mkdir(dirname(dest), { recursive: true });
  await copyFile(src, dest);
  console.log(`copied ${from}`);
}

await build({
  absWorkingDir: root,
  entryPoints: [join(nm, 'brotli', 'decompress.js')],
  outfile: join(vendor, 'brotli-decode.mjs'),
  platform: 'browser',
  format: 'esm',
  bundle: true,
  minify: true,
  legalComments: 'none',
});
const decoderPath = join(vendor, 'brotli-decode.mjs');
const decoder = (await readFile(decoderPath, 'utf8'))
  .replaceAll(licenseHeader, '')
  .replaceAll(decoderBanner, '');
await writeFile(decoderPath, licenseHeader + decoderBanner + decoder);

// Keep the upstream encoder's worker same-origin and reuse the existing Mediabunny instance.
const encoderBuild = { absWorkingDir: root, bundle: true, minify: true, platform: 'browser', format: 'esm', legalComments: 'inline' };
for (const [codec, wasmModule] of [['flac', 'flac'], ['mp3', 'lame'], ['aac', 'aac']]) {
  const encoderPackage = join(nm, '@mediabunny', `${codec}-encoder`);
  await build({
    ...encoderBuild,
    entryPoints: [join(encoderPackage, 'src', 'index.ts')],
    outfile: join(vendor, `mediabunny-${codec}-encoder.mjs`),
    plugins: [{
      name: 'local-encoder-worker',
      setup(builder) {
        // Published encoder sources reference shared modules shipped by the core package.
        builder.onResolve({ filter: /\/shared\/(aac|mp3)-misc$/ }, ({ path }) => ({
          path: join(nm, 'mediabunny', 'dist', 'modules', 'shared', `${path.split('/').at(-1)}.js`),
        }));
        builder.onResolve({ filter: /^mediabunny$/ }, () => ({ path: './mediabunny.mjs', external: true }));
        builder.onResolve({ filter: /^\.\/encode\.worker$/ }, () => ({ path: 'worker', namespace: 'local-encoder' }));
        builder.onLoad({ filter: /.*/, namespace: 'local-encoder' }, () => ({
          contents: `export default () => new Worker(new URL('./mediabunny-${codec}-worker.mjs', import.meta.url), { type: 'module' });`,
        }));
      },
    }],
  });
  await build({
    ...encoderBuild,
    entryPoints: [join(encoderPackage, 'src', 'encode.worker.ts')],
    outfile: join(vendor, `mediabunny-${codec}-worker.mjs`),
    plugins: [{
      name: 'packaged-encoder-wasm',
      setup(builder) {
        builder.onResolve({ filter: /^\.\.\/build\/\w+$/ }, () => ({
          path: wasmModule, namespace: 'packaged-encoder-wasm',
        }));
        builder.onLoad({ filter: /.*/, namespace: 'packaged-encoder-wasm' }, async () => {
          const source = await readFile(join(encoderPackage, 'dist', 'modules', 'build', `${wasmModule}.js`), 'utf8');
          return {
            contents: source
              .replace('Object.defineProperty(exports, "__esModule", { value: true });', '')
              .replace('exports.default = Module;', 'export default Module;'),
          };
        });
      },
    }],
  });
}

const LOADER_PATCHES = [
  {
    name: 'geometric output growth',
    from: 'let S=$.position,y=p.reduce((C,k)=>C+k.byteLength,0),g=S+y,b;if(g>P($.node))b=new Uint8Array(g),b.set($.node.content,0);else b=$.node.content;',
    to: 'let S=$.position,y=p.reduce((C,k)=>C+k.byteLength,0),g=S+y,b,N=$.node;if(!N._cap){N._cap=N.content.byteLength;N._buf=N.content}if(g>N._cap){let nc=Math.max(g,Math.ceil(N._cap*1.5));b=new Uint8Array(nc);b.set(N.content,0);N._buf=b;N._cap=nc}else b=N._buf;',
  },
  {
    name: 'logical length after growth',
    from: '$.node.content=b,$.position=S,c.setUint32(u,F,!0),i.WASI_ESUCCESS},fd_close',
    to: 'N.content=b.subarray(0,Math.max(S,N.content.byteLength)),$.position=S,c.setUint32(u,F,!0),i.WASI_ESUCCESS},fd_close',
  },
  {
    name: 'truncate resets capacity',
    from: 'if(k.type!=="file")return i.WASI_ERRNO_INVAL;k.content=new Uint8Array(0)',
    to: 'if(k.type!=="file")return i.WASI_ERRNO_INVAL;k.content=new Uint8Array(0),k._cap=0,k._buf=null',
  },
  {
    name: 'truncate resets capacity (path)',
    from: 'if(T.type!=="file")return i.WASI_ERRNO_INVAL;T.content=new Uint8Array(0)',
    to: 'if(T.type!=="file")return i.WASI_ERRNO_INVAL;T.content=new Uint8Array(0),T._cap=0,T._buf=null',
  },
  {
    name: 'logical output slice',
    from: 'A.content instanceof Blob?await A.content.arrayBuffer():A.content.buffer,exitCode:0',
    to: 'A.content instanceof Blob?await A.content.arrayBuffer():A.content.buffer.slice(A.content.byteOffset,A.content.byteOffset+A.content.byteLength),exitCode:0',
  },
  {
    name: 'binary tag arguments',
    from: 'l.push(...r.args||[]),l.push(...ge(a));',
    to: 'l.push(...r.args||[]),l.push(...ge(Object.fromEntries(Object.entries(a).filter(([k,v])=>!ArrayBuffer.isView(v)))));for(let[k,v]of Object.entries(a))if(ArrayBuffer.isView(v)){let bp=`/tag-${k.replace(/[^A-Za-z0-9]/g,"_")}.bin`;n.addFile(bp,v),o.push(bp),l.push(`-${k}<=${bp}`)}',
  },
];
function patchExifToolLoader(loader) {
  let patched = loader;
  for (const { name, from, to } of LOADER_PATCHES) {
    if (!patched.includes(from)) throw new Error(`Upstream ExifTool loader changed (${name}).`);
    patched = patched.replace(from, to);
  }
  return patched;
}

if (!process.argv.includes('--reuse-engine')) {
  const wasmDir = join(nm, '@colorhythm', 'exiftool-wasm', 'dist', 'esm');
  const engineDir = join(vendor, 'exiftool-wasm');
  const manifestUrl = new URL('../assets/js/core/image-engine-build.js', import.meta.url);
  const { exiftoolBuild: previous } = await import(manifestUrl);
  const wasm = optimizeExifTool(await readFile(join(wasmDir, upstreamName)));
  const hash = sha256(wasm);
  const name = `zeroperl-${hash.slice(0, 12)}.wasm`;
  const br = await promisify(brotliCompress)(wasm, { params: {
    [constants.BROTLI_PARAM_QUALITY]: 11,
    [constants.BROTLI_PARAM_LGWIN]: 24,
  } });
  const loader = patchExifToolLoader(
    (await readFile(join(wasmDir, 'index.js'), 'utf8'))
      .split('\n').filter((line) => !line.startsWith('//#')).join('\n'),
  );
  if (!loader.includes(upstreamName)) throw new Error('Upstream ExifTool loader changed.');
  await mkdir(engineDir, { recursive: true });
  await writeFile(join(engineDir, 'index.js'), loader.replaceAll(upstreamName, name));
  await writeFile(join(engineDir, `${name}.br`), br);
  const manifest = {
    name, sha256: hash, rawBytes: wasm.length,
    brotliBytes: br.length, brotliSha256: sha256(br),
  };
  await writeFile(manifestUrl,
    `${licenseHeader}export const exiftoolBuild = Object.freeze(${JSON.stringify(manifest, null, 2)});
`);
  const swPath = join(root, 'sw.js');
  const sw = await readFile(swPath, 'utf8');
  const formatInteger = (value) => value.toLocaleString('en-US').replaceAll(',', '_');
  await writeFile(swPath, sw.replaceAll(previous.name, name).replaceAll(previous.sha256, hash)
    .replaceAll(formatInteger(previous.rawBytes), formatInteger(wasm.length)));
  if (previous.name !== name) {
    await rm(join(engineDir, `${previous.name}.br`), { force: true });
  }
  console.log(`ExifTool: ${wasm.length} raw, ${br.length} Brotli (${name}).`);
}
