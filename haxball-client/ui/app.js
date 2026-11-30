const { invoke } = window.__TAURI__.core;
const modeEl = document.getElementById('mode');
const statusEl = document.getElementById('status');

modeEl.value = localStorage.getItem('hpc.mode') || 'default';
modeEl.addEventListener('change', () => localStorage.setItem('hpc.mode', modeEl.value));

document.getElementById('play').addEventListener('click', async () => {
  statusEl.textContent = 'Abrindo…';
  try {
    statusEl.textContent = await invoke('open_game', { uncapped: modeEl.value === 'uncapped' });
  } catch (e) {
    statusEl.textContent = 'Erro: ' + e;
  }
});
