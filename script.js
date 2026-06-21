
const STATE = {
  board: Array(9).fill(null),

  current: 'X',

  mode: 'easy',

  locked: false,

  scores: { X: 0, O: 0 },

  lives: 3,

  maxLives: 3,

  stage: 1,

  totalScore: 0,

  history: [],

  soundOn: true,

  musicOn: true,

  theme: 'pink',

  timerSec: 30,

  timerID: null,

};

const WINS = [
  [0,1,2],
  [3,4,5],
  [6,7,8],
  [0,3,6],
  [1,4,7],
  [2,5,8],
  [0,4,8],
  [2,4,6],
];

const WIN_POS = {
  '012': [20, 50,  280, 50],
  '345': [20, 150, 280, 150],
  '678': [20, 250, 280, 250],
  '036': [50, 20,  50,  280],
  '147': [150,20,  150, 280],
  '258': [250,20,  250, 280],
  '048': [20, 20,  280, 280],
  '246': [280,20,  20,  280],
};

const $board      = document.getElementById('board');

const $status     = document.getElementById('status-text');

const $miniX      = document.getElementById('mini-score-x');

const $miniO      = document.getElementById('mini-score-o');

const $hudScore   = document.getElementById('hud-score-val');

const $timerDisp  = document.getElementById('timer-display');

const $timerWrap  = document.getElementById('hud-timer');

const $stageBadge = document.getElementById('stage-badge');

const $livesRow   = document.getElementById('lives-row');

const $panelX     = document.getElementById('panel-x');

const $panelO     = document.getElementById('panel-o');

const $wl         = document.getElementById('wl');

const confCanvas  = document.getElementById('confetti-canvas');

const confCtx     = confCanvas.getContext('2d');

function startGame(mode) {
  STATE.mode = mode;

  document.getElementById('label-o').textContent =
    mode === 'pvp' ? 'P2' : mode === 'easy' ? 'CPU' : 'AI';

  document.getElementById('label-x').textContent = 'YOU';

  document.getElementById('splash').classList.add('hidden');

  document.getElementById('game').classList.add('visible');

  fullReset();

}

function buildBoard() {
  $board.innerHTML = '';

  for (let i = 0; i < 9; i++) {

    const cell = document.createElement('div');

    cell.className = 'cell';

    cell.dataset.i = i;

    cell.dataset.preview = STATE.current === 'X' ? '✕' : '○';

    cell.addEventListener('click', onCellClick);

    $board.appendChild(cell);

  }
}

function onCellClick(e) {
  const idx = +e.currentTarget.dataset.i;

  if (STATE.locked || STATE.board[idx]) return;

  playMove(idx);

}

function playMove(idx) {
  STATE.history.push([...STATE.board]);

  STATE.board[idx] = STATE.current;

  renderSymbol(idx, STATE.current);

  playSound(STATE.current === 'X' ? 'place_x' : 'place_o');

  Array.from($board.children).forEach(c => {
    c.dataset.preview = STATE.current === 'O' ? '✕' : '○';
  });

  const result = checkWin(STATE.board);

  if (result.winner) {

    stopTimer();

    markWinCells(result.combo);

    drawWinLine(result.combo);

    STATE.scores[result.winner]++;

    STATE.totalScore += 100 + STATE.timerSec * 10;

    updateHUD();

    if (result.winner === 'X') {
      STATE.stage++;

      setStatus(`<span class="sx">✕ WINS!</span>`, false);

      setTimeout(() => showResult('win'), 600);

    } else {
      STATE.lives = Math.max(0, STATE.lives - 1);

      renderLives();

      setStatus(`<span class="so">○ WINS!</span>`, false);
      setTimeout(() => showResult('lose'), 600);
    }

    STATE.locked = true;

    return;

  }

  if (result.draw) {

    stopTimer();

    STATE.totalScore += 30;

    STATE.lives = Math.max(0, STATE.lives - 1);

    renderLives();

    updateHUD();

    setStatus('Draw! 🤝', false);

    playSound('draw');

    setTimeout(() => showResult('draw'), 500);

    STATE.locked = true;

    return;

  }

  STATE.current = STATE.current === 'X' ? 'O' : 'X';

  updateActivePanel();

  setStatus(
    STATE.current === 'X'
      ? `<span class="sx">✕</span>'s Turn`
      : `<span class="so">○</span>'s Turn`,
    true

  );

  if (STATE.mode !== 'pvp' && STATE.current === 'O') {

    STATE.locked = true;

    setTimeout(() => {

      const aiIdx = STATE.mode === 'easy' ? aiEasy(STATE.board) : aiHard(STATE.board);

      STATE.locked = false;

      playMove(aiIdx);

    }, 450);
  }
}

function renderSymbol(idx, player) {
  const cell = $board.children[idx];

  cell.classList.add('taken');

  const sym = document.createElement('div');

  sym.className = `cell-sym sym-${player.toLowerCase()}`;

  if (player === 'X') {
    sym.innerHTML = `
      <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
        <line x1="10" y1="10" x2="50" y2="50" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>
        <line x1="50" y1="10" x2="10" y2="50" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>
      </svg>`;

  } else {
    sym.innerHTML = `
      <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="30" cy="30" r="17" stroke="currentColor" stroke-width="9"/>
      </svg>`;

  }

  cell.appendChild(sym);

}

function checkWin(board) {
  for (const combo of WINS) {

    const [a, b, c] = combo;

    if (board[a] && board[a] === board[b] && board[a] === board[c])
      return { winner: board[a], combo };

  }

  if (board.every(v => v !== null)) return { draw: true };

  return {};

}

function markWinCells(combo) {
  combo.forEach(i => $board.children[i].classList.add('win-cell'));

}

function drawWinLine(combo) {
  const key = combo.join('');

  const coords = WIN_POS[key];

  if (!coords) return;

  const [x1, y1, x2, y2] = coords;

  $wl.setAttribute('x1', x1);
  $wl.setAttribute('y1', y1);
  $wl.setAttribute('x2', x2);
  $wl.setAttribute('y2', y2);

  const len = Math.hypot(x2-x1, y2-y1);

  $wl.style.strokeDasharray  = len;

  $wl.style.strokeDashoffset = len;

  $wl.style.opacity = '1';

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      $wl.style.strokeDashoffset = '0';

    });
  });
}

function clearWinLine() {
  $wl.style.opacity = '0';

  $wl.setAttribute('x1', 0);
  $wl.setAttribute('y1', 0);
  $wl.setAttribute('x2', 0);
  $wl.setAttribute('y2', 0);

}

function updateActivePanel() {
  $panelX.classList.toggle('active', STATE.current === 'X');

  $panelO.classList.toggle('active', STATE.current === 'O');

}

function updateHUD() {
  $miniX.textContent     = STATE.scores.X;

  $miniO.textContent     = STATE.scores.O;

  $hudScore.textContent  = STATE.totalScore;

  $stageBadge.textContent = `STAGE ${String(STATE.stage).padStart(2, '0')}`;

}

function setStatus(html, updatePreviews) {
  $status.innerHTML = html;

  if (updatePreviews) {

    Array.from($board.children).forEach(c => {
      c.dataset.preview = STATE.current === 'X' ? '✕' : '○';

    });
  }
}

function renderLives() {
  $livesRow.innerHTML = '';

  for (let i = 0; i < STATE.maxLives; i++) {

    const h = document.createElement('span');

    h.className = 'heart' + (i >= STATE.lives ? ' lost' : '');

    h.textContent = '♥';

    $livesRow.appendChild(h);

  }
}

function startTimer() {
  stopTimer();

  STATE.timerSec = 30;

  updateTimerDisplay();

  STATE.timerID = setInterval(() => {

    STATE.timerSec--;

    updateTimerDisplay();

    $timerWrap.classList.toggle('warning', STATE.timerSec <= 5);

    if (STATE.timerSec <= 0) {

      stopTimer();

      STATE.locked = true;

      STATE.lives = Math.max(0, STATE.lives - 1);

      renderLives();

      setStatus("⏱ Time's Up!", false);

      playSound('draw');

      setTimeout(() => showResult('draw'), 500);

    }
  }, 1000);

}

function stopTimer() {
  clearInterval(STATE.timerID);

  STATE.timerID = null;

  $timerWrap.classList.remove('warning');

}

function updateTimerDisplay() {
  const m = Math.floor(STATE.timerSec / 60);

  const s = STATE.timerSec % 60;

  $timerDisp.textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;

}

function showResult(type) {
  const $overlay = document.getElementById('result-overlay');

  const $stars = document.getElementById('res-stars');

  if (type === 'win') {
    document.getElementById('res-emoji').textContent = '🏆';

    document.getElementById('res-title').textContent = 'YOU WIN!';

    document.getElementById('res-sub').textContent =
      `Stage ${STATE.stage - 1} cleared! +${100 + STATE.timerSec * 10} pts`;

    $stars.innerHTML = '<span class="star">⭐</span><span class="star">⭐</span><span class="star">⭐</span>';

    launchConfetti();

    playSound('win');

  } else if (type === 'lose') {
    document.getElementById('res-emoji').textContent = '💀';

    document.getElementById('res-title').textContent = 'YOU LOSE!';

    document.getElementById('res-sub').textContent =
      STATE.lives > 0
        ? `${STATE.lives} ${STATE.lives === 1 ? 'life' : 'lives'} remaining.`
        : 'Game Over!';

    $stars.innerHTML = STATE.lives > 0
      ? '<span class="star">⭐</span>'

      : '💔';

    playSound('draw');

  } else {

    document.getElementById('res-emoji').textContent = '🤝';

    document.getElementById('res-title').textContent = "IT'S A DRAW!";

    document.getElementById('res-sub').textContent = 'Evenly matched. Try again!';

    $stars.innerHTML = '<span class="star">⭐</span><span class="star">⭐</span>';

    playSound('draw');
  }

  $overlay.classList.add('show');

}

function closeResult() {
  document.getElementById('result-overlay').classList.remove('show');

}

function restartGame() {

  STATE.board = Array(9).fill(null);

  STATE.current = 'X';

  STATE.locked = false;

  STATE.history = [];

  buildBoard();

  clearWinLine();

  updateActivePanel();

  setStatus(`<span class="sx">✕</span>'s Turn`, true);

  startTimer();

}

function fullReset() {

  STATE.scores = { X: 0, O: 0 };

  STATE.lives = STATE.maxLives;

  STATE.stage = 1;

  STATE.totalScore = 0;

  updateHUD();

  renderLives();

  restartGame();

}

function undoMove() {
  if (STATE.locked || STATE.history.length === 0) return;

  stopTimer();

  const steps = (STATE.mode !== 'pvp' && STATE.history.length >= 2) ? 2 : 1;

  for (let i = 0; i < steps; i++) {

    if (STATE.history.length > 0) {
      STATE.board = STATE.history.pop();

      STATE.current = STATE.current === 'X' ? 'O' : 'X';

    }
  }

  clearWinLine();

  buildBoard();

  STATE.board.forEach((v, i) => {
    if (v) renderSymbol(i, v);

  });

  updateActivePanel();

  setStatus(`<span class="sx">✕</span>'s Turn`, true);

  startTimer();

}

function aiEasy(board) {
  const empty = board.reduce((acc, v, i) => {
    if (!v) acc.push(i);

    return acc;
  }, []);

  return empty[Math.floor(Math.random() * empty.length)];

}

function aiHard(board) {

  for (const [a, b, c] of WINS) {
    if (board[a]==='O' && board[b]==='O' && !board[c]) return c;

    if (board[a]==='O' && !board[b] && board[c]==='O') return b;

    if (!board[a] && board[b]==='O' && board[c]==='O') return a;

  }

  for (const [a, b, c] of WINS) {
    if (board[a]==='X' && board[b]==='X' && !board[c]) return c;

    if (board[a]==='X' && !board[b] && board[c]==='X') return b;
    if (!board[a] && board[b]==='X' && board[c]==='X') return a;
  }

  let best = -Infinity;

  let bestMove = 4;

  board.forEach((v, i) => {
    if (v) return;

    board[i] = 'O';

    const score = minimax(board, 0, false, -Infinity, Infinity);

    board[i] = null;

    if (score > best) {
      best = score;
      bestMove = i;

    }
  });

  return bestMove;

}

function minimax(board, depth, isMaximising, alpha, beta) {
  const res = checkWin(board);

  if (res.winner === 'O') return 10 - depth;

  if (res.winner === 'X') return depth - 10;

  if (res.draw) return 0;

  if (isMaximising) {

    let best = -Infinity;

    for (let i = 0; i < 9; i++) {
      if (board[i]) continue;

      board[i] = 'O';

      best = Math.max(best, minimax(board, depth+1, false, alpha, beta));

      board[i] = null;

      alpha = Math.max(alpha, best);

      if (beta <= alpha) break;

    }

    return best;

  } else {

    let best = Infinity;

    for (let i = 0; i < 9; i++) {
      if (board[i]) continue;

      board[i] = 'X';

      best = Math.min(best, minimax(board, depth+1, true, alpha, beta));

      board[i] = null;

      beta = Math.min(beta, best);

      if (beta <= alpha) break;

    }

    return best;
  }
}

function setTheme(t, dotEl) {
  STATE.theme = t;

  const map = { pink: '', green: 'green', blue: 'blue', light: 'light' };

  document.documentElement.setAttribute('data-theme', map[t]);

  if (dotEl) {

    document.querySelectorAll('.theme-dot').forEach(d => d.classList.remove('active'));

    dotEl.classList.add('active');

  }

  syncDots();

}

function syncDots() {

  ['carousel-dots'].forEach(id => {

    document.querySelectorAll(`#${id} .dot`).forEach(d => {
      d.classList.toggle('active', d.dataset.t === STATE.theme);

    });
  });

  document.querySelectorAll('.s-dot').forEach(d => {
    d.classList.toggle('active', d.dataset.t === STATE.theme);

  });

  document.querySelectorAll('.theme-dot').forEach(d => {
    d.classList.toggle('active', d.dataset.t === STATE.theme);

  });
}

function setThemeFromSettings(t) {
  setTheme(t, null);

  syncDots();

}

function openSettings() {
  document.getElementById('settings-overlay').classList.add('open');

}

function closeSettings() {
  document.getElementById('settings-overlay').classList.remove('open');

}

function toggleSetting(which) {

  if (which === 'music') {
    STATE.musicOn = !STATE.musicOn;

    document.getElementById('music-toggle').classList.toggle('on', STATE.musicOn);

  } else {
    STATE.soundOn = !STATE.soundOn;

    document.getElementById('sound-toggle').classList.toggle('on', STATE.soundOn);
  }
}

function quitToSplash() {
  closeSettings();

  stopTimer();

  document.getElementById('game').classList.remove('visible');

  document.getElementById('splash').classList.remove('hidden');

}

let _audioCtx = null;

function getACtx() {
  if (!_audioCtx) {
    _audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  }
  return _audioCtx;

}

function playSound(type) {
  if (!STATE.soundOn) return;

  try {

    const ctx = getACtx();

    const now = ctx.currentTime;

    const mkOsc = (id, freq, gainVal, dur, wave = 'sine') => {
      const o = ctx.createOscillator();

      const g = ctx.createGain();

      o.connect(g);
      g.connect(ctx.destination);

      o.type = wave;

      o.frequency.setValueAtTime(freq, now);

      g.gain.setValueAtTime(gainVal, now);

      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      o.start(now);

      o.stop(now + dur);

      return { o, g };

    };

    switch (type) {
      case 'place_x':

        { const { o } = mkOsc('x', 480, 0.15, 0.13, 'sawtooth');
          o.frequency.exponentialRampToValueAtTime(240, now + 0.13);

        }
        break;

      case 'place_o':

        { const { o } = mkOsc('o', 520, 0.15, 0.13, 'sine');
          o.frequency.exponentialRampToValueAtTime(660, now + 0.13);

        }
        break;

      case 'win':

        [523, 659, 784, 1047].forEach((f, i) => {
          const t = now + i * 0.1;

          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.connect(g);
          g.connect(ctx.destination);

          o.type = 'triangle';

          o.frequency.setValueAtTime(f, t);

          g.gain.setValueAtTime(0, t);

          g.gain.linearRampToValueAtTime(0.2, t + 0.03);

          g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

          o.start(t);

          o.stop(t + 0.3);

        });
        break;

      case 'draw':

        { const { o } = mkOsc('d', 350, 0.12, 0.3, 'square');
          o.frequency.linearRampToValueAtTime(200, now + 0.3);

        }
        break;
    }
  } catch (_) {

  }
}

const CONF_COLORS = ['#ff2d78','#00e5ff','#ffe600','#7c3aed','#10b981','#f97316','#fff'];

let confParticles = [];

let confRAF = null;

class ConfettiParticle {

  reset(fromTop = false) {

    this.x = Math.random() * confCanvas.width;

    this.y = fromTop
      ? -12

      : Math.random() * confCanvas.height - confCanvas.height;

    this.vx = (Math.random() - 0.5) * 3.5;

    this.vy = 2 + Math.random() * 3;

    this.w = 5 + Math.random() * 8;

    this.h = 8 + Math.random() * 6;

    this.angle = Math.random() * 360;

    this.spin = (Math.random() - 0.5) * 9;

    this.color = CONF_COLORS[Math.floor(Math.random() * CONF_COLORS.length)];

    this.shape = Math.random() > 0.45 ? 'rect' : 'circle';

  }

  constructor() {
    this.reset(false);

  }

  update() {

    this.x += this.vx;

    this.y += this.vy + 0.04;

    this.angle += this.spin;

    if (this.y > confCanvas.height + 20) {
      this.reset(true);

    }
  }

  draw(ctx) {

    ctx.save();

    ctx.translate(this.x, this.y);

    ctx.rotate(this.angle * Math.PI / 180);

    ctx.fillStyle = this.color;

    ctx.globalAlpha = 0.9;

    if (this.shape === 'rect') {
      ctx.fillRect(-this.w / 2, -this.h / 2, this.w, this.h);

    } else {
      ctx.beginPath();

      ctx.ellipse(0, 0, this.w / 2, this.h / 2, 0, 0, Math.PI * 2);

      ctx.fill();

    }

    ctx.restore();

  }
}

function launchConfetti() {
  confCanvas.width  = window.innerWidth;
  confCanvas.height = window.innerHeight;

  confParticles = Array.from({ length: 130 }, () => new ConfettiParticle());

  if (confRAF) cancelAnimationFrame(confRAF);

  let frames = 0;

  const loop = () => {

    confCtx.clearRect(0, 0, confCanvas.width, confCanvas.height);

    confParticles.forEach(p => {
      p.update();

      p.draw(confCtx);

    });

    if (++frames < 230) {
      confRAF = requestAnimationFrame(loop);

    } else {
      confCtx.clearRect(0, 0, confCanvas.width, confCanvas.height);

    }
  };

  loop();

}

window.addEventListener('resize', () => {

  confCanvas.width  = window.innerWidth;
  confCanvas.height = window.innerHeight;

});

renderLives();