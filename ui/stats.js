let lastCount = -1;
let sonarAudio = null;

let lastPingTime = 0;

function playRadarPing() {
  const now = Date.now();
  if (now - lastPingTime < 6000) return;
  lastPingTime = now;

  try {
    if (!sonarAudio) {
      sonarAudio = new Audio('assets/sonar sound effect.mp3');
      sonarAudio.volume = 0.5; // Adjust volume if needed
    }
    // Clone node to allow overlapping sounds
    const ping = sonarAudio.cloneNode();
    ping.play().catch(e => { });
  } catch (e) { }
}

export function updateStats(count) {
  const statsBar = document.getElementById('stats-bar');
  if (statsBar) {
    statsBar.innerHTML = '';
    const dot = document.createElement('span');
    dot.style.cssText = 'width:7px;height:7px;border-radius:50%;background:#00ff88;box-shadow:0 0 6px #00ff88;display:inline-block;flex-shrink:0;margin-right:6px';
    statsBar.appendChild(dot);
    statsBar.appendChild(document.createTextNode(`Aircraft visible: ${count}`));
  }

  // Play radar ping only when count changes and is greater than 0
  if (count !== lastCount && count > 0) {
    if (lastCount !== -1) playRadarPing();
    lastCount = count;
  }

  const hint = document.getElementById('zoom-hint');
  if (!hint) return;
  if (count === 0) {
    hint.classList.remove('hidden');
  } else {
    hint.classList.add('hidden');
  }
}
