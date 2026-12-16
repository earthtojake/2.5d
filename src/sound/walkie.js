// The walkie-talkie around Relay's calls, made on the spot (no files): a
// squelch as the channel opens, a thin hiss under the voice while it
// talks, and a squelch tail and roger beep as it lets go. The browser's
// speech cannot be routed through the mix, so the radio is built around it.

function noise(ctx, seconds) {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate*seconds), ctx.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random()*2-1
  return b
}

export function createWalkie(audio) {
  let bed = null, hiss = null
  function burst(ctx, out, t, length, level, freq) {
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain()
    src.buffer = hiss ??= noise(ctx, 2)
    band.type = 'bandpass'; band.frequency.value = freq; band.Q.value = .9
    g.gain.setValueAtTime(level, t)
    g.gain.exponentialRampToValueAtTime(.0005, t+length)
    src.connect(band).connect(g).connect(out)
    src.start(t, Math.random()); src.stop(t+length+.02)
  }
  function tone(ctx, out, t, freq, length, level) {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = 'square'; o.frequency.value = freq
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(level, t+.006)
    g.gain.setValueAtTime(level, t+length-.01)
    g.gain.linearRampToValueAtTime(0, t+length)
    o.connect(g).connect(out); o.start(t); o.stop(t+length+.02)
  }
  return {
    open() {
      const a = audio(); if (!a) return
      const { ctx, out } = a, t = ctx.currentTime
      burst(ctx, out, t, .16, .22, 2200)
      tone(ctx, out, t+.02, 1750, .045, .035)
      // The carrier's hiss under the voice.
      bed?.stop?.()
      const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain()
      src.buffer = hiss ??= noise(ctx, 2); src.loop = true
      band.type = 'bandpass'; band.frequency.value = 2600; band.Q.value = .6
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t+.15)
      src.connect(band).connect(g).connect(out); src.start(t)
      bed = { stop() { const n = ctx.currentTime; g.gain.setTargetAtTime(0, n, .03); src.stop(n+.2) } }
    },
    close() {
      const a = audio(); if (!a) return
      const { ctx, out } = a, t = ctx.currentTime
      bed?.stop(); bed = null
      tone(ctx, out, t+.03, 1200, .09, .04)
      burst(ctx, out, t+.12, .22, .16, 1900)
    },
  }
}
