/// <reference lib="webworker" />
// Builds the index of the catalog's words off the page (ADR 0015), which on a phone takes a few
// seconds. Started once a launch by open-search.ts: it is given the snapshot's bytes, answers with
// the index, and is stopped. An error here reaches the page, which then builds the index itself.

import { decodeSnapshot } from './load';
import { buffersOf, buildWordIndex } from './word-index';

declare const self: DedicatedWorkerGlobalScope;

self.addEventListener('message', (event: MessageEvent<ArrayBuffer>) => {
  // The page has checked the bytes against their hash.
  const index = buildWordIndex(decodeSnapshot(JSON.parse(new TextDecoder().decode(event.data))));
  self.postMessage(index, buffersOf(index));
});
