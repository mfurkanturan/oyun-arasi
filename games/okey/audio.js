// Okey ses efektleri: tamamen Web Audio API ile gerçek zamanlı sentezlenir, harici dosya indirmez.
export function createAudio(isEnabled = () => true) {
  let ctx = null;
  let master = null;
  let noise = null;

  function ensure() {
    if (!isEnabled()) return null;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = 0.35;
        master.connect(ctx.destination);

        // Beyaz gürültü tamponu oluştur (taş sürtünmesi ve vuruş darbesi için)
        noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function tone({ type = 'sine', from = 440, to = from, time = 0.08, gain = 0.15, delay = 0, curve = 'exp' } = {}) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(10, from), t0);
    if (to !== from) {
      osc.frequency[curve === 'exp' ? 'exponentialRampToValueAtTime' : 'linearRampToValueAtTime'](Math.max(10, to), t0 + time);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + time);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + time + 0.02);
  }

  function hiss({ time = 0.08, gain = 0.12, from = 2400, to = 600, q = 1.2, delay = 0, type = 'bandpass' } = {}) {
    const c = ensure();
    if (!c || !noise) return;
    const t0 = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noise;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + time);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + time);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + time + 0.02);
  }

  return {
    // Taş seçildiğinde hafif melamin tıkı
    tileSelect() {
      tone({ type: 'triangle', from: 880, to: 1100, time: 0.035, gain: 0.07 });
    },

    // Istakadaki yuvaya taş bırakıldığında yumuşak ahşap tıkı
    tileSlot() {
      tone({ type: 'triangle', from: 380, to: 190, time: 0.05, gain: 0.1 });
      hiss({ time: 0.04, gain: 0.06, from: 1800, to: 400, type: 'bandpass' });
    },

    // Desteden veya masadan taş çekildiğinde kayma/hışırtı
    tileDraw() {
      hiss({ time: 0.12, gain: 0.1, from: 3200, to: 900, q: 0.8 });
      tone({ type: 'sine', from: 240, to: 420, time: 0.09, gain: 0.05 });
    },

    // Masaya normal taş atıldığında tok keçe ve ahşap çarpma sesi ("TOK!")
    tileDiscard() {
      // Tok gövde sesi (ahşap masa rezonansı)
      tone({ type: 'triangle', from: 140, to: 48, time: 0.11, gain: 0.28 });
      // Taşın kenarının çuhaya vuruş çıtlaması
      hiss({ time: 0.07, gain: 0.18, from: 2200, to: 350, type: 'bandpass', q: 1.5 });
      // Sert melamin tıkı
      tone({ type: 'sine', from: 950, to: 280, time: 0.04, gain: 0.12 });
    },

    // Okey atıldığında yankılı, masayı inleten şanlı vuruş ("ŞRAK!")
    okeyDiscard() {
      // Çok güçlü tok darbe
      tone({ type: 'triangle', from: 180, to: 40, time: 0.22, gain: 0.45 });
      tone({ type: 'sine', from: 70, to: 30, time: 0.35, gain: 0.4 });
      // Şiddetli çatlama/vurma efekti
      hiss({ time: 0.16, gain: 0.35, from: 4000, to: 400, q: 2 });
      // Altın çınlama / muzaffer tını
      [659, 880, 1318].forEach((f, i) => {
        tone({ type: 'sine', from: f, to: f * 1.01, time: 0.4, gain: 0.12, delay: 0.06 + i * 0.05 });
      });
    },

    // Gösterge açıldığında tebrik çınlaması
    indicator() {
      [523, 784, 1046].forEach((f, i) => {
        tone({ type: 'sine', from: f, time: 0.25, gain: 0.14, delay: i * 0.07 });
      });
    },

    // El kazanıldığında zafer akoru
    roundWin() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone({ type: 'triangle', from: f, time: 0.3, gain: 0.14, delay: i * 0.08 });
      });
    },

    // Maç kazanıldığında büyük kutlama melodisi
    matchWin() {
      const melody = [
        { f: 523, d: 0.12 }, { f: 659, d: 0.12 }, { f: 784, d: 0.12 },
        { f: 1046, d: 0.35 }
      ];
      let t = 0;
      melody.forEach(note => {
        tone({ type: 'triangle', from: note.f, time: note.d, gain: 0.16, delay: t });
        t += note.d * 0.85;
      });
    }
  };
}
