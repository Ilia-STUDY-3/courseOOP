const canvas = document.getElementById('tetris');
const context = canvas.getContext('2d');
context.scale(20, 20);

const nextCanvas = document.getElementById('next');
const nextCtx = nextCanvas.getContext('2d');
nextCtx.scale(20, 20);

let score = 0;
let highScore = localStorage.getItem('highScore') || 0;
let isPaused = false;
let isGameOver = false;
let isStarted = false;

const colors = [
  null,
  '#FF0D72', // T
  '#0DC2FF', // O
  '#0DFF72', // L
  '#F538FF', // J
  '#FF8E0D', // I
  '#FFE138', // S
  '#3877FF', // Z
];

function createPiece(type) {
  if (type === 'T') return [[0, 1, 0], [1, 1, 1], [0, 0, 0]];
  if (type === 'O') return [[2, 2], [2, 2]];
  if (type === 'L') return [[0, 0, 3], [3, 3, 3], [0, 0, 0]];
  if (type === 'J') return [[4, 0, 0], [4, 4, 4], [0, 0, 0]];
  if (type === 'I') return [[0, 5, 0, 0], [0, 5, 0, 0], [0, 5, 0, 0], [0, 5, 0, 0]];
  if (type === 'S') return [[0, 6, 6], [6, 6, 0], [0, 0, 0]];
  if (type === 'Z') return [[7, 7, 0], [0, 7, 7], [0, 0, 0]];
}

function rotate(matrix, dir) {
  for (let y = 0; y < matrix.length; ++y) {
    for (let x = 0; x < y; ++x) {
      [matrix[x][y], matrix[y][x]] = [matrix[y][x], matrix[x][y]];
    }
  }
  dir > 0 ? matrix.forEach(row => row.reverse()) : matrix.reverse();
}

function createMatrix(w, h) {
  const matrix = [];
  while (h--) matrix.push(new Array(w).fill(0));
  return matrix;
}

const arena = createMatrix(12, 20);

function lighten(color, percent) {
  const num = parseInt(color.slice(1), 16);
  const amt = Math.floor(255 * percent);
  const R = Math.min(((num >> 16) & 255) + amt, 255);
  const G = Math.min(((num >> 8) & 255) + amt, 255);
  const B = Math.min((num & 255) + amt, 255);
  return `rgb(${R},${G},${B})`;
}

function darken(color, percent) {
  const num = parseInt(color.slice(1), 16);
  const amt = Math.floor(255 * percent);
  const R = Math.max(((num >> 16) & 255) - amt, 0);
  const G = Math.max(((num >> 8) & 255) - amt, 0);
  const B = Math.max((num & 255) - amt, 0);
  return `rgb(${R},${G},${B})`;
}

function drawBlock(x, y, color, ctx) {
  const size = 1;
  const grad = ctx.createLinearGradient(x, y, x + size, y + size);
  grad.addColorStop(0, lighten(color, 0.4));
  grad.addColorStop(0.3, color);
  grad.addColorStop(1, darken(color, 0.4));
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = darken(color, 0.6);
  ctx.lineWidth = 0.05;
  ctx.strokeRect(x, y, size, size);
}

function drawMatrix(matrix, offset, ctx) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) drawBlock(x + offset.x, y + offset.y, colors[value], ctx);
    });
  });
}

function draw() {
  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  drawMatrix(arena, {x: 0, y: 0}, context);
  drawMatrix(player.matrix, player.pos, context);
  drawNext();
}

function drawNext() {
  nextCtx.fillStyle = '#000';
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (nextPiece) {
    const offset = {
      x: Math.floor((nextCanvas.width / 20 - nextPiece[0].length) / 2),
      y: Math.floor((nextCanvas.height / 20 - nextPiece.length) / 2),
    };
    drawMatrix(nextPiece, offset, nextCtx);
  }
}

function showStartScreen() {
  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#fff';
  context.font = '0.9px Arial';
  context.textAlign = 'center';
  context.fillText('Нажмите Enter для начала', canvas.width / 40, canvas.height / 2 / 20);
}

let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;
let nextPiece = createPiece('T'); // начальное значение

function update(time = 0) {
  if (!isStarted || isPaused || isGameOver) return;
  const deltaTime = time - lastTime;
  lastTime = time;
  dropCounter += deltaTime;
  if (dropCounter > dropInterval) {
    playerDrop();
  }
  draw();
  requestAnimationFrame(update);
}

document.addEventListener('keydown', event => {
  if (isGameOver && event.key !== 'r' && event.key !== 'R') return;
  if (event.key === 'ArrowLeft') playerMove(-1);
  else if (event.key === 'ArrowRight') playerMove(1);
  else if (event.key === 'ArrowDown') playerDrop();
  else if (event.key === 'ArrowUp') playerRotate(1);
  else if (event.code === 'Space' || event.key === 'Enter') togglePauseOrStart();
  else if (event.key === 'r' || event.key === 'R' || event.key === 'К' || event.key === 'к') restartGame();
});

function togglePauseOrStart() {
  if (!isStarted) {
    isStarted = true;
    playerReset();
    lastTime = performance.now();
    update();
    return;
  }
  togglePause();
}

function togglePause() {
  isPaused = !isPaused;
  if (!isPaused) {
    lastTime = performance.now();
    update();
  }
}

function restartGame() {
  arena.forEach(row => row.fill(0));
  score = 0;
  isGameOver = false;
  updateScore();
  nextPiece = createPiece('T'); // сброс следующей фигуры
  playerReset();
  lastTime = performance.now();
  update();
}

const player = {
  pos: {x: 0, y: 0},
  matrix: null,
};

function playerReset() {
  player.matrix = nextPiece;
  nextPiece = createPiece('TJLOSZI'[Math.floor(Math.random() * 7)]);
  player.pos.y = 0;
  player.pos.x = (arena[0].length / 2 | 0) - (player.matrix[0].length / 2 | 0);
  if (collide(arena, player)) {
    isGameOver = true;
    alert('Игра окончена');
  }
}

function playerMove(dir) {
  player.pos.x += dir;
  if (collide(arena, player)) player.pos.x -= dir;
}

function playerDrop() {
  player.pos.y++;
  if (collide(arena, player)) {
    player.pos.y--;
    merge(arena, player);
    arenaSweep();
    playerReset();
  }
  dropCounter = 0;
}

function playerRotate(dir) {
  const pos = player.pos.x;
  let offset = 1;
  rotate(player.matrix, dir);
  while (collide(arena, player)) {
    player.pos.x += offset;
    offset = -(offset + (offset > 0 ? 1 : -1));
    if (offset > player.matrix[0].length) {
      rotate(player.matrix, -dir);
      player.pos.x = pos;
      return;
    }
  }
}

function collide(arena, player) {
  const m = player.matrix;
  const o = player.pos;
  for (let y = 0; y < m.length; ++y) {
    for (let x = 0; x < m[y].length; ++x) {
      if (m[y][x] !== 0 && (arena[y + o.y] && arena[y + o.y][x + o.x]) !== 0) return true;
    }
  }
  return false;
}

function merge(arena, player) {
  player.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        arena[y + player.pos.y][x + player.pos.x] = value;
      }
    });
  });
}

function arenaSweep() {
  let linesCleared = 0;
  for (let y = arena.length - 1; y >= 0; --y) {
    if (arena[y].every(cell => cell !== 0)) {
      arena.splice(y, 1);
      arena.unshift(new Array(arena[0].length).fill(0));
      ++linesCleared;
      ++y;
    }
  }

  if (linesCleared > 0) {
    const scoreTable = {1: 50, 2: 150, 3: 300, 4: 500};
    score += scoreTable[linesCleared] || (linesCleared * 500);
    updateScore();
  }
}

function updateScore() {
  document.getElementById('score').textContent = 'Счёт: ' + score;
  document.getElementById('highScore').textContent = 'Рекорд: ' + highScore;
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('highScore', highScore);
  }
}

showStartScreen();
