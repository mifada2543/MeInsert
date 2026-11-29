/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import {
  ALL_FORMATS, BlobSource, BufferTarget, Conversion, EncodedPacketSink, Input, Mp4OutputFormat, Output,
} from '../../vendor/mediabunny.mjs';

let input;
let tracks = [];

function openInput(blob) {
  return new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
}

async function inspect(file) {
  input = openInput(file);
  if (!(await input.getVideoTracks()).length) throw new Error('Input has no video track');
  tracks = await Promise.all((await input.getAudioTracks()).map(async (track, index) => {
    const codec = await track.getCodec();
    return { id: track.id, number: index + 1, codec: codec?.toUpperCase() ?? '?', supported: codec === 'aac', track };
  }));
  self.postMessage({
    type: 'tracks',
    tracks: tracks.map(({ id, number, codec, supported }) => ({ id, number, codec, supported })),
  });
}

async function verifyPackets(original, exported) {
  const before = new EncodedPacketSink(original).packets();
  const after = new EncodedPacketSink(exported).packets();
  let hasAudio = false;
  try {
    while (true) {
      const [source, result] = await Promise.all([before.next(), after.next()]);
      if (source.done || result.done) {
        if (source.done && result.done && hasAudio) return;
        throw new Error('Unexpected audio packet count');
      }
      const data = source.value.data;
      const copied = result.value.data;
      if (data.length !== copied.length || data.some((byte, index) => byte !== copied[index])) {
        throw new Error('Encoded audio changed');
      }
      hasAudio = true;
    }
  } finally {
    await Promise.allSettled([before.return(), after.return()]);
  }
}

async function extract(trackId) {
  const selected = tracks.find(({ id, supported }) => id === trackId && supported);
  if (!selected) throw new Error('Unsupported audio track');
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const conversion = await Conversion.init({
    input, output,
    video: { discard: true },
    audio: (track) => ({ discard: track.id !== trackId }),
    copy: { mode: 'forced' },
    tags: {},
    showWarnings: false,
  });
  if (!conversion.isValid || conversion.utilizedTracks.length !== 1
    || conversion.utilizedTracks[0].id !== trackId) {
    throw new Error('The selected audio track cannot be copied');
  }
  let lastPercent = -1;
  conversion.onProgress = (progress) => {
    const percent = Math.round(progress * 100);
    if (percent === lastPercent) return;
    lastPercent = percent;
    self.postMessage({ type: 'progress', percent });
  };
  try {
    await conversion.execute();
  } catch (error) {
    await conversion.cancel().catch(() => {});
    throw error;
  }
  const result = openInput(new Blob([target.buffer], { type: 'audio/mp4' }));
  try {
    const [track, ...others] = await result.getTracks();
    if (!track?.isAudioTrack() || others.length || await track.getCodec() !== 'aac') {
      throw new Error('Unexpected audio output');
    }
    await verifyPackets(selected.track, track);
  } finally {
    result.dispose();
  }
  self.postMessage({ type: 'done', buffer: target.buffer }, [target.buffer]);
}

let busy = false;
self.addEventListener('message', async ({ data }) => {
  if (busy || !['inspect', 'extract'].includes(data.type)) return;
  busy = true;
  try {
    if (data.type === 'inspect') {
      input?.dispose();
      tracks = [];
      await inspect(data.file);
    } else {
      await extract(data.trackId);
    }
  } catch {
    if (data.type === 'inspect') {
      input?.dispose();
      input = undefined;
    }
    self.postMessage({ type: 'failed', stage: data.type });
  } finally {
    busy = false;
  }
});
