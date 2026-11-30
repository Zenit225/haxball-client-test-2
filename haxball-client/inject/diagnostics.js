/* HaxBall Performance Client — diagnóstico (fase 1)
 * Mede a cadência real de quadros (requestAnimationFrame) e um proxy de latência de entrada
 * (tecla -> próximo quadro, dentro do navegador). Só leitura: não altera o jogo, não
 * intercepta nem atrasa teclas (o listener apenas guarda um timestamp). Sem rede, sem IPC.
 * F9 = mostrar/ocultar medidor   F10 = iniciar/parar gravação (baixa relatório JSON)
 */
(() => {
  if (window.__hpcDiag) return;
  window.__hpcDiag = true;

  const WINDOW = 600;                 // últimos N quadros usados nas estatísticas ao vivo
  const ring = new Float32Array(WINDOW);
  let count = 0, last = 0, pendingKey = null;
  let shown = true, overlay = null, started = false;
  let rec = null;
  const lagRing = [];

  const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];

  function stats(frames) {
    const n = frames.length;
    if (n < 10) return null;
    const s = Array.from(frames).sort((a, b) => a - b);
    const avg = s.reduce((a, b) => a + b, 0) / n;
    const med = pct(s, 0.5);
    const sd = Math.sqrt(s.reduce((a, b) => a + (b - avg) * (b - avg), 0) / n);
    return {
      frames: n,
      fpsAvg: 1000 / avg,
      fpsMin: 1000 / s[n - 1],
      fpsMax: 1000 / s[0],
      fps1Low: 1000 / pct(s, 0.99),
      frameMsAvg: avg,
      frameMsP99: pct(s, 0.99),
      frameMsStdev: sd,
      spikes: s.filter(v => v > med * 2).length,   // quadros com mais que o dobro da mediana
    };
  }

  function lagStats(arr) {
    if (arr.length < 5) return null;
    const s = arr.slice().sort((a, b) => a - b);
    return { samples: s.length, avg: s.reduce((a, b) => a + b, 0) / s.length, p50: pct(s, 0.5), p95: pct(s, 0.95), max: s[s.length - 1] };
  }

  function frame() {
    const now = performance.now();
    if (last) {
      const d = now - last;
      ring[count % WINDOW] = d;
      count++;
      if (rec) rec.frames.push(+d.toFixed(2));
    }
    last = now;
    if (pendingKey !== null) {
      const l = now - pendingKey;
      if (l >= 0 && l < 200) {
        lagRing.push(l);
        if (lagRing.length > 300) lagRing.shift();
        if (rec) rec.input.push(+l.toFixed(2));
      }
      pendingKey = null;
    }
    requestAnimationFrame(frame);
  }

  function render() {
    if (!overlay || !shown) return;
    const st = stats(count < WINDOW ? ring.subarray(0, count) : ring);
    const lg = lagStats(lagRing);
    const f = (v, d = 1) => (v == null ? '–' : v.toFixed(d));
    overlay.textContent =
      `FPS ${f(st && st.fpsAvg, 0)}  min ${f(st && st.fpsMin, 0)}  max ${f(st && st.fpsMax, 0)}  1%low ${f(st && st.fps1Low, 0)}\n` +
      `frame ${f(st && st.frameMsAvg)}ms  p99 ${f(st && st.frameMsP99)}ms  σ ${f(st && st.frameMsStdev, 2)}  picos ${st ? st.spikes : '–'}\n` +
      `tecla→quadro ${f(lg && lg.avg)}ms  p95 ${f(lg && lg.p95)}ms  (n=${lg ? lg.samples : 0})` +
      (rec ? '\n● GRAVANDO — F10 para parar' : '\nF9 ocultar · F10 gravar');
  }

  function download(name, text) {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (_) { /* fallback abaixo */ }
    try { navigator.clipboard.writeText(text); } catch (_) {}
    console.log('[HPC] relatório:', text);
  }

  function toggleRecording() {
    if (!rec) {
      rec = {
        startedAt: new Date().toISOString(),
        userAgent: navigator.userAgent,
        screen: { w: screen.width, h: screen.height, dpr: devicePixelRatio },
        viewport: { w: innerWidth, h: innerHeight },
        frames: [], input: [],
      };
      return;
    }
    const r = rec; rec = null;
    r.endedAt = new Date().toISOString();
    r.summary = stats(r.frames);
    r.inputSummary = lagStats(r.input);
    download('hpc-report-' + Date.now() + '.json', JSON.stringify(r));
    if (overlay) overlay.textContent += '\nrelatório salvo (e copiado p/ área de transferência)';
  }

  function onKey(e) {
    if (e.code === 'F9') { shown = !shown; if (overlay) overlay.style.display = shown ? 'block' : 'none'; return; }
    if (e.code === 'F10') { toggleRecording(); return; }
    if (!e.repeat && pendingKey === null) pendingKey = performance.now();
  }

  function start() {
    if (started) return;
    started = true;
    overlay = document.createElement('pre');
    overlay.style.cssText = 'position:fixed;top:4px;left:4px;margin:0;padding:6px 8px;z-index:2147483647;' +
      'pointer-events:none;font:11px/1.35 Consolas,monospace;color:#9fe;background:rgba(0,0,0,.55);border-radius:4px;white-space:pre';
    document.documentElement.appendChild(overlay);
    window.addEventListener('keydown', onKey, { capture: true, passive: true });
    requestAnimationFrame(frame);
    setInterval(render, 500);
  }

  // Só ativa no frame que contém o canvas do jogo (ignora lobby/anúncios).
  const probe = setInterval(() => {
    if (document.querySelector('canvas')) { clearInterval(probe); start(); }
  }, 500);
})();
