// An invented season for Recap's tests: nobody's log. Composers, Ragas and subjects are the
// catalog's; every Artist, Sabha and song title is made up, and so is who heard what.

import type { Page } from '@playwright/test';
import { harnessScript } from './harness/build';
import type { Harness } from './harness/entry';

/** The day the tests hold the clock at: after the last concert below. */
export const TODAY = '2026-12-31T19:00:00';

/**
 * Hold the date there, before the page opens. Not with Playwright's clock: it runs the page's timers
 * too, and in the iPhone's engine makes each wait seconds for its turn.
 */
export async function holdDate(page: Page, day = TODAY): Promise<void> {
  await page.addInitScript((day) => {
    const Real = Date;
    const now = new Real(day).getTime();
    globalThis.Date = class extends Real {
      constructor(...given: []) {
        super(...((given.length ? given : [now]) as []));
      }
      static override now = () => now;
    } as DateConstructor;
  }, day);
}

/**
 * Have Recap take this for a quick phone or a slow one, whatever else the machine running the tests
 * is doing: the clock stands still while a card is drawn, or is a second on once it is.
 */
export async function paceDrawing(page: Page, pace: 'quick' | 'slow'): Promise<void> {
  await page.addInitScript((pace) => {
    const now = performance.now.bind(performance);
    let held: number | null = null;
    performance.now = () => held ?? now();
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...given: [string]
    ) {
      if (this.width === 1080 && held === null) {
        held = now() + (pace === 'slow' ? 1000 : 0);
        queueMicrotask(() => (held = null));
      }
      return real.apply(this, given);
    } as typeof real;
  }, pace);
}

/** Hear `count` concerts from 1 December 2026 on, through the store's own writes. */
export async function hearSeason(page: Page, count: number, from = 0): Promise<void> {
  await page.addScriptTag({ content: await harnessScript() });
  await page.evaluate(
    async ([count, from]) => {
      const { events, items, people, model } = (globalThis as unknown as { harness: Harness })
        .harness;
      const { catalogValue } = model;
      const ragas = [
        ['kalyANi', 'Kalyani'],
        ['tODi', 'Todi'],
        ['kAmbhOji', 'Kambhoji'],
        ['shankarAbharaNa', 'Shankarabharana'],
        ['bhairavi', 'Bhairavi'],
        ['mOhana', 'Mohana'],
        ['mukhAri', 'Mukhari'],
        ['bEgaDa', 'Begada'],
        ['sAvEri', 'Saveri'],
        ['varALi', 'Varali'],
        ['Ahiri', 'Ahiri'],
        ['hindOLa', 'Hindola'],
        ['lalitasimharavam', 'Lalitasimharavam'],
      ] as const;
      const composers = [
        ['Tyaagaraaja', 'Tyagaraja'],
        ['Muttuswaamee Dikshitar', 'Muthuswami Dikshitar'],
        ['Paapanaasam Shivan', 'Papanasam Sivan'],
        ['Purandara Daasar', 'Purandara Dasa'],
        ['Swaati TirunaaL', 'Swati Tirunal'],
      ] as const;
      const subjects = ['Krishna', 'Rama', 'Devi', 'Shiva', 'Murugan', 'Ganesha'];
      const colours = ['white', 'red', 'blue', 'green', 'yellow', 'orange'] as const;
      const one = <T>(list: readonly T[], at: number) => list[at % list.length]!;
      const named = async (name: string, make: (name: string) => Promise<{ id: string }>) =>
        (await make(name)).id;
      const stage: string[] = [];
      for (const name of ['Sample Vocalist', 'Sample Violinist', 'Sample Mridangist', 'Guest'])
        stage.push(await named(name, (name) => people.createArtist(name)));
      const halls: string[] = [];
      for (const name of ['Sample Sabha', 'Example Fine Arts', 'Invented Gana Sabha'])
        halls.push(await named(name, (name) => people.createSabha(name)));

      for (let c = from; c < from + count; c++) {
        const event = await events.createEvent({
          kind: 'concert',
          date: `2026-12-${String(1 + (c % 28)).padStart(2, '0')}`,
          startTime: '18:00',
          // Now and then the hall wasn't logged.
          sabhaId: c % 7 === 6 ? null : one(halls, (c * c) % 5),
        });
        for (const [i, artist] of stage.entries()) {
          if ((c + i) % 3 === 2) continue;
          await people.addAppearance(event.id, artist, {
            colourPrimary: one(colours, c * 2 + i * i),
          });
        }
        for (let s = 0; s < 3 + (c % 4); s++) {
          const at = (c * 5 + s * s + s) % 17;
          const song = await items.addItem(event.id, { title: `Sample song ${at + 1}` });
          const [key, text] = one(ragas, at);
          await items.setRagas(song.id, [catalogValue(key, text)]);
          const [composer, name] = one(composers, at * at + s);
          await items.setDetail(song.id, 'composer', catalogValue(composer, name));
          const subject = one(subjects, at + c);
          await items.setDetail(song.id, 'subject', catalogValue(subject, subject));
        }
      }
    },
    [count, from] as const,
  );
}
