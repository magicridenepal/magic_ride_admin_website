/** Short sounds made by the browser itself, so there is no file to load. */
let ctx: AudioContext | null = null;

/** Browsers only allow sound after the first click or key press on the page. */
export function prepareChime() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    // No sound on this browser: the pop-ups still show
  }
}

export function playChime(urgent = false) {
  if (!ctx || ctx.state !== "running") return;
  const notes = urgent ? [880, 660, 880, 660, 880, 660] : [660, 880];
  notes.forEach((freq, i) => {
    const at = ctx!.currentTime + i * (urgent ? 0.22 : 0.16);
    const osc = ctx!.createOscillator();
    const gain = ctx!.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(urgent ? 0.35 : 0.2, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    osc.connect(gain).connect(ctx!.destination);
    osc.start(at);
    osc.stop(at + 0.21);
  });
}
