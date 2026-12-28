// Kitchen screen sounds (Web Audio API): the new-order bell, and a synthesized cancellation chime.
// Cancel sound: a soft bell playing three falling notes (A5 → F5 → D5, a minor feel that reads
// as "something was removed"), played twice so it catches attention without being harsh.

// Overall loudness (0–1). Raise or lower this to match the order bell.
const MASTER_VOLUME = 0.5;

// Notes of the falling phrase, in Hz
const NOTES = [880, 698.46, 587.33];
const NOTE_GAP = 0.17; // seconds between notes
const REPEAT_GAP = 0.75; // seconds between the start of each phrase
const REPEATS = 2;

/** Roughly when the last note has rung out enough for a voice announcement to start (ms). */
export const CANCEL_CHIME_MS = Math.round(((REPEATS - 1) * REPEAT_GAP + (NOTES.length - 1) * NOTE_GAP + 0.55) * 1000);

// Bell partials: [frequency ratio, relative level, decay seconds].
// The higher overtones fade quickly, which gives a soft "ding" instead of a beep.
const PARTIALS: [number, number, number][] = [
  [1, 1, 1.4],
  [2, 0.28, 0.7],
  [3, 0.1, 0.35],
  [4.07, 0.05, 0.2],
];

let ctx: AudioContext | null = null;
let output: AudioNode | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor() as AudioContext;

  // Master chain: gentle low-pass for warmth → small echo for a sense of space → speakers
  const master = ctx.createGain();
  master.gain.value = MASTER_VOLUME;

  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 5000;

  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.13;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.22;
  const echoTone = ctx.createBiquadFilter();
  echoTone.type = "lowpass";
  echoTone.frequency.value = 2200;

  tone.connect(master);
  tone.connect(delay);
  delay.connect(echoTone);
  echoTone.connect(feedback);
  feedback.connect(delay);
  echoTone.connect(master);
  master.connect(ctx.destination);

  output = tone;
  return ctx;
}

function strike(ac: AudioContext, freq: number, start: number, level: number) {
  for (const [ratio, partLevel, decay] of PARTIALS) {
    const osc = ac.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq * ratio;

    const env = ac.createGain();
    const peak = level * partLevel * 0.3;
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(peak, start + 0.006); // soft attack, no click
    env.gain.exponentialRampToValueAtTime(0.0001, start + decay);

    osc.connect(env);
    env.connect(output!);
    osc.start(start);
    osc.stop(start + decay + 0.05);
  }
}

let bell: Promise<AudioBuffer> | null = null;

function loadBell(ac: AudioContext) {
  bell ??= fetch("/sounds/order-bell.mp3")
    .then((res) => res.arrayBuffer())
    .then((data) => ac.decodeAudioData(data));
  bell.catch(() => (bell = null)); // try again on the next order
  return bell;
}

/** The new-order bell. */
export async function playOrderBell() {
  const ac = getContext();
  try {
    if (!ac) throw new Error("No Web Audio");
    const source = ac.createBufferSource();
    source.buffer = await loadBell(ac);
    source.connect(ac.destination);
    source.start();
  } catch {
    new Audio("/sounds/order-bell.mp3").play().catch(() => {});
  }
}

/**
 * Browsers keep sound locked until someone taps the page (and iPads lock it again after a call or sleep).
 * Unlocks it on any tap or key, and reports whether it is locked right now.
 */
export function watchKitchenSound(onBlocked: (blocked: boolean) => void): () => void {
  const ac = getContext();
  if (!ac) return () => {};
  loadBell(ac);
  let speechReady = false;
  const report = () => onBlocked(ac.state !== "running");
  const unlock = () => {
    if (ac.state !== "running") ac.resume().catch(() => {});
    // Safari only allows speech later if speech was first started inside a user tap: say nothing, silently
    if (!speechReady && window.speechSynthesis) {
      const primer = new SpeechSynthesisUtterance(" ");
      primer.volume = 0;
      window.speechSynthesis.speak(primer);
    }
    speechReady = true;
  };
  ac.resume().catch(() => {}); // works right away when the page was opened with a tap inside Alayn
  const firstCheck = setTimeout(report, 800);
  ac.addEventListener("statechange", report);
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  return () => {
    clearTimeout(firstCheck);
    ac.removeEventListener("statechange", report);
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
}

let lastChimeAt = 0;

export function playCancelChime(): boolean {
  const ac = getContext();
  if (!ac || !output) return false;
  if (ac.state !== "running") ac.resume().catch(() => {}); // "suspended", or "interrupted" on Safari

  // Several cancellations arriving together get one chime, not a pile of overlapping ones
  // (each still gets its own spoken announcement)
  const nowMs = Date.now();
  if (nowMs - lastChimeAt < CANCEL_CHIME_MS) return true;
  lastChimeAt = nowMs;

  const t0 = ac.currentTime + 0.03;
  for (let r = 0; r < REPEATS; r++) {
    // Second phrase slightly quieter so it feels like an echo, not a repeat alarm
    const phraseLevel = r === 0 ? 1 : 0.75;
    NOTES.forEach((freq, i) => {
      const accent = i === 0 ? 1 : 0.85;
      strike(ac, freq, t0 + r * REPEAT_GAP + i * NOTE_GAP, phraseLevel * accent);
    });
  }
  return true;
}
