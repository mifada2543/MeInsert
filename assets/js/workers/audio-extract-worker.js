/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import {
  ALL_FORMATS, BlobSource, BufferTarget, canEncodeAudio, Conversion, EncodedAudioPacketSource, EncodedPacketSink,
  FlacOutputFormat, Input, MkvOutputFormat, Mp3OutputFormat, Mp4OutputFormat, OggOutputFormat,
  Output, QUALITY_HIGH,
} from '../../vendor/mediabunny.mjs';
import { estimateForCut } from '../core/memory-estimate.js';

const m4a = { create: () => new Mp4OutputFormat(), extension: 'm4a', mime: 'audio/mp4' };
const ogg = { create: () => new OggOutputFormat(), extension: 'ogg', mime: 'audio/ogg' };
const flac = { create: () => new FlacOutputFormat(), extension: 'flac', mime: 'audio/flac' };
const mp3 = { create: () => new Mp3OutputFormat(), extension: 'mp3', mime: 'audio/mpeg' };
const mka = { create: () => new MkvOutputFormat(), extension: 'mka', mime: 'audio/x-matroska' };
const nativeFormats = new Map([
  ['aac', m4a], ['opus', ogg], ['vorbis', ogg], ['flac', flac], ['mp3', mp3],
]);
const transcodeFormats = new Map([['opus', ogg], ['flac', flac], ['aac', m4a], ['mp3', mp3]]);

let input;
let inputSize;
let tracks = [];

function openInput(blob) {
  return new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
}

const encoderFallbacks = {
  flac: () => import('../../vendor/mediabunny-flac-encoder.mjs').then((module) => module.registerFlacEncoder()),
  mp3: () => import('../../vendor/mediabunny-mp3-encoder.mjs').then((module) => module.registerMp3Encoder()),
  aac: () => import('../../vendor/mediabunny-aac-encoder.mjs').then((module) => module.registerAacEncoder()),
};
const registeredFallbacks = new Map();
const mp3SampleRates = new Set([8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000]);

async function canEncode(codec, options) {
  if (await canEncodeAudio(codec, options).catch(() => false)) return true;
  if (!Object.hasOwn(encoderFallbacks, codec)) return false;
  if (!registeredFallbacks.has(codec)) {
    registeredFallbacks.set(codec, encoderFallbacks[codec]().catch(() => {}));
  }
  await registeredFallbacks.get(codec);
  return canEncodeAudio(codec, options).catch(() => false);
}

async function targetsFor(track, codec) {
  const original = nativeFormats.get(codec) ?? (mka.create().getSupportedAudioCodecs().includes(codec) ? mka : null);
  const targets = original ? [{ id: 'original', codec, ...original }] : [];
  if (!await track.canDecode().catch(() => false)) return targets;
  const [numberOfChannels, sourceRate] = await Promise.all([track.getNumberOfChannels(), track.getSampleRate()]);
  const candidates = await Promise.all([...transcodeFormats].filter(([id]) => id !== codec).map(async ([id, format]) => {
    const sampleRate = id === 'opus' || (id === 'mp3' && !mp3SampleRates.has(sourceRate)) ? 48000 : sourceRate;
    const channels = id === 'mp3' ? Math.min(numberOfChannels, 2) : numberOfChannels;
    const options = { sampleRate, numberOfChannels: channels, quality: QUALITY_HIGH };
    const available = await canEncode(id, options);
    return available ? { id, codec: id, ...format, options, downmix: channels < numberOfChannels } : null;
  }));
  return targets.concat(candidates.filter(Boolean));
}

async function inspect(file) {
  input = openInput(file);
  inputSize = file.size;
  tracks = await Promise.all((await input.getAudioTracks()).map(async (track, index) => {
    const codec = await track.getCodec();
    return { id: track.id, number: index + 1, codec, targets: await targetsFor(track, codec), track };
  }));
  self.postMessage({
    type: 'tracks',
    tracks: tracks.map(({ id, number, codec, targets }) => ({
      id, number, codec,
      targets: targets.map(({ id: targetId, codec: outputCodec, extension, downmix }) => ({ id: targetId, codec: outputCodec, extension, downmix })),
    })),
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

function progressReporter() {
  let lastPercent = -1;
  return (progress) => {
    const percent = Math.round(Math.max(0, Math.min(progress, 1)) * 100);
    if (percent === lastPercent) return;
    lastPercent = percent;
    self.postMessage({ type: 'progress', percent });
  };
}

async function copyAudio(track, codec, output, report) {
  const source = new EncodedAudioPacketSource(codec);
  const decoderConfig = await track.getDecoderConfig();
  const duration = await track.getDurationFromMetadata();
  output.addAudioTrack(source);
  await output.start();
  try {
    let start;
    for await (const packet of new EncodedPacketSink(track).packets()) {
      start ??= packet.timestamp;
      const timestamp = packet.timestamp - start;
      await source.add(packet.clone({ timestamp }), { decoderConfig: decoderConfig ?? undefined });
      if (duration > 0) report((timestamp + packet.duration) / duration);
    }
    source.close();
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  }
}

async function encodeAudio(trackId, format, output, report) {
  const conversion = await Conversion.init({
    input, output,
    video: { discard: true },
    audio: (track) => track.id === trackId
      ? { ...format.options, codec: format.codec, forceTranscode: true }
      : { discard: true },
    copy: false,
    tags: {},
    showWarnings: false,
  });
  if (!conversion.isValid || conversion.utilizedTracks.length !== 1
    || conversion.utilizedTracks[0].id !== trackId) {
    throw new Error('The selected audio track cannot be transcoded');
  }
  conversion.onProgress = report;
  try {
    await conversion.execute();
  } catch (error) {
    await conversion.cancel().catch(() => {});
    throw error;
  }
}

async function extract(trackId, targetId) {
  const selected = tracks.find(({ id }) => id === trackId);
  const format = selected?.targets.find(({ id }) => id === targetId);
  if (!format) throw new Error('Unsupported audio output');
  const original = targetId === 'original';
  if (!original && targetId === 'flac') {
    const duration = await selected.track.computeDuration();
    // FLAC can grow far beyond a compressed input. Budget against uncompressed 32-bit samples.
    const rawBytes = duration * format.options.sampleRate * format.options.numberOfChannels * 4;
    if (!Number.isFinite(rawBytes) || estimateForCut({ fileSize: inputSize + rawBytes }).level === 'block') {
      self.postMessage({ type: 'failed', stage: 'memory' });
      return;
    }
  }
  const target = new BufferTarget();
  const output = new Output({ format: format.create(), target });
  const report = progressReporter();
  if (original) await copyAudio(selected.track, format.codec, output, report);
  else await encodeAudio(trackId, format, output, report);
  self.postMessage({ type: 'verifying' });
  const result = openInput(new Blob([target.buffer], { type: format.mime }));
  try {
    const [track, ...others] = await result.getTracks();
    if (!track?.isAudioTrack() || others.length || await track.getCodec() !== format.codec) {
      throw new Error('Unexpected audio output');
    }
    if (original) await verifyPackets(selected.track, track);
    else if (!await new EncodedPacketSink(track).getFirstPacket()) throw new Error('Output has no audio');
  } finally {
    result.dispose();
  }
  self.postMessage({ type: 'done', buffer: target.buffer, extension: format.extension, mime: format.mime }, [target.buffer]);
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
      await extract(data.trackId, data.targetId);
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
