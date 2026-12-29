/**
 * Every cue of a turn, in the order the story gave them (ADR 0002, issue #9).
 *
 * The engine's `sound` and `transition` channels each carry one value a turn,
 * the last one. Turn the valve as the first act in the Cistern and the spray
 * comes on the same turn, so the valve's screech and drain never reached the
 * page. This module adds one channel, `cues`, that lists all of them, and
 * plays the list in moments. A moment is a sound and a transition, in either
 * order; the next moment waits for that transition to end, so the water drains
 * and then the pipes hiss.
 *
 * The two standard channels still run, but their renderers are silenced here;
 * nothing plays twice, even if the engine starts sending every cue itself.
 */

import {
  channelRegistry, soundChannel, transitionChannel, type IOChannel,
} from '@sharpee/stdlib';
import {
  createSoundChannelRenderer, createTransitionChannelRenderer, type BrowserClient,
} from '@sharpee/platform-browser';

interface Cue {
  channel: string;
  data: unknown;
}

const cuesChannel: IOChannel = {
  id: 'cues',
  contentType: 'json',
  mode: 'event',
  emit: 'sparse',
  // Ask the standard channels about one event at a time, so each cue keeps the
  // shape its own renderer expects.
  produce: (ctx) => {
    const cues: Cue[] = [];
    for (const event of ctx.events) {
      for (const channel of [soundChannel, transitionChannel]) {
        const data = channel.produce({ ...ctx, events: [event] });
        if (data !== undefined) cues.push({ channel: channel.id, data });
      }
    }
    return cues.length > 0 ? cues : undefined;
  },
};

/** Cues still waiting their turn, with the timer that will play each one. */
let waiting: { timer: number; play: () => void }[] = [];

/** Wire the channel. Call after `connectEngine()` and before `start()`. */
export function playEveryCue(client: BrowserClient, doc: Document = document): void {
  const win = doc.defaultView;
  const frame = doc.querySelector<HTMLElement>('.sharpee-window');
  if (!win || !frame) return;

  const players: Record<string, { onValue(value: unknown): void }> = {
    [soundChannel.id]: createSoundChannelRenderer(client.getAudioManager()),
    [transitionChannel.id]: createTransitionChannelRenderer(frame),
  };

  channelRegistry.add(cuesChannel);
  const renderer = client.getChannelRenderer();
  for (const id of Object.keys(players)) renderer.registerRenderer(id, { onValue() {} });
  renderer.registerRenderer(cuesChannel.id, {
    onValue(value: unknown) {
      if (!Array.isArray(value)) return;

      // The player has moved on: play what the last turn still owed, now.
      const owed = waiting;
      waiting = [];
      for (const { timer, play } of owed) {
        win.clearTimeout(timer);
        play();
      }

      let delay = 0;
      let length = 0;
      let moment = new Set<string>();
      for (const { channel, data } of value as Cue[]) {
        if (moment.has(channel)) {
          delay += length;
          length = 0;
          moment = new Set();
        }
        moment.add(channel);
        const play = (): void => players[channel]?.onValue(data);
        if (delay === 0) {
          play();
        } else {
          const entry = { timer: 0, play };
          entry.timer = win.setTimeout(() => {
            waiting = waiting.filter((other) => other !== entry);
            play();
          }, delay);
          waiting.push(entry);
        }
        if (channel === transitionChannel.id) {
          length = (data as { durationMs?: number }).durationMs ?? 0;
        }
      }
    },
  });
}
