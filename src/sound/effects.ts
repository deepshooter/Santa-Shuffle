import recording from "../assets/holiday-sounds.m4a?inline";

// Start and duration in seconds within the original stereo recording.
const clips = {
  shuffle: [0, 4.9],
  paper: [5, .46],
  ornament: [5.6, .76],
  joined: [6.5, .86],
  collected: [7.5, .52],
  reveal: [8.2, 1.18],
} as const;
type Cue = keyof typeof clips;
const silent = () => {};

class SoundEffects {
  #enabled = true;
  #context?: AudioContext;
  #buffer?: Promise<AudioBuffer>;
  #active?: { source: AudioBufferSourceNode; gain: GainNode };
  #revision = 0;
  #listeners = new Set<() => void>();

  isEnabled = () => this.#enabled;
  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => { this.#listeners.delete(listener); };
  };
  setEnabled = (enabled: boolean) => {
    if (enabled === this.#enabled) return;
    this.#enabled = enabled;
    this.stop();
    for (const listener of this.#listeners) listener();
    if (enabled) this.play("ornament");
  };

  #fadeOut() {
    const playing = this.#active;
    if (!playing) return;
    this.#active = undefined;
    const now = playing.source.context.currentTime;
    playing.gain.gain.setTargetAtTime(0, now, .003);
    playing.source.stop(now + .015);
  }
  stop() {
    this.#revision++;
    this.#fadeOut();
  }

  #decode(context: AudioContext) {
    if (!this.#buffer) {
      const data = atob(recording.slice(recording.indexOf(",") + 1));
      const bytes = Uint8Array.from(data, character => character.charCodeAt(0));
      this.#buffer = context.decodeAudioData(bytes.buffer).catch(error => {
        this.#buffer = undefined;
        throw error;
      });
    }
    return this.#buffer;
  }

  // Unlock on the gesture. An async join or reveal calls the returned cue only on success.
  prepare(cue: Cue): () => void {
    if (!this.#enabled || document.hidden || !window.AudioContext) return silent;
    const revision = ++this.#revision;
    try {
      const context = this.#context ??= new AudioContext({ latencyHint: "interactive" });
      const ready = Promise.all([this.#decode(context), context.resume()]).catch(() => null);
      return () => {
        const triggered = performance.now();
        void ready.then(result => {
          if (!result || revision !== this.#revision || document.hidden || context.state !== "running") return;
          const [offset, duration] = clips[cue];
          const elapsed = (performance.now() - triggered) / 1000;
          if (elapsed >= duration) return;
          this.#fadeOut();
          const source = context.createBufferSource();
          const gain = context.createGain();
          source.buffer = result[0];
          source.connect(gain).connect(context.destination);
          this.#active = { source, gain };
          source.onended = () => {
            source.disconnect();
            gain.disconnect();
            if (this.#active?.source === source) this.#active = undefined;
          };
          source.start(0, offset + elapsed, duration - elapsed);
        }).catch(silent);
      };
    } catch {
      return silent;
    }
  }

  play(cue: Cue) {
    this.prepare(cue)();
  }
}

export const soundEffects = new SoundEffects();
