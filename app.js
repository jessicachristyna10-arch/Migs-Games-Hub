const q = document.getElementById('q')
const cat = document.getElementById('cat')
const limpar = document.getElementById('limpar')
const grid = document.getElementById('grid')
const vazio = document.getElementById('vazio')
const cards = Array.from(grid.querySelectorAll('.card'))
const overlay = document.getElementById('overlay')
const gameContainer = document.getElementById('game-container')
const fechar = document.getElementById('fechar')
const reiniciar = document.getElementById('reiniciar')
const statusEl = document.getElementById('status')
let currentCleanup = null
let currentStarter = null
let currentGameKey = null

const overlayInner = document.querySelector('.overlay-inner')
const onlineWrap = document.createElement('div')
onlineWrap.className = 'online'
const onlineLeft = document.createElement('div')
onlineLeft.className = 'online-left'
const nameInput = document.createElement('input')
nameInput.className = 'input name'
nameInput.placeholder = 'Seu nome'
const connectBtn = document.createElement('button')
connectBtn.className = 'button small'
connectBtn.textContent = 'Conectar'
const onlineChip = document.createElement('div')
onlineChip.className = 'status-chip'
onlineChip.textContent = 'Offline'
onlineLeft.appendChild(nameInput)
onlineLeft.appendChild(connectBtn)
onlineLeft.appendChild(onlineChip)
const leaderboard = document.createElement('div')
leaderboard.className = 'leaderboard'
const lbTitle = document.createElement('h4')
lbTitle.textContent = 'Ranking'
const lbList = document.createElement('div')
lbList.className = 'lb-list'
leaderboard.appendChild(lbTitle)
leaderboard.appendChild(lbList)
onlineWrap.appendChild(onlineLeft)
onlineWrap.appendChild(leaderboard)
overlayInner.insertBefore(onlineWrap, gameContainer)

const ONLINE_URL = 'http://localhost:8080'
const online = {
  connected: false,
  name: '',
  timer: null,
  connect() { this.name = nameInput.value.trim() || 'Jogador'; this.connected = true; onlineChip.textContent = 'Conectado'; this.start() },
  disconnect() { this.connected = false; onlineChip.textContent = 'Offline'; if (this.timer) { clearInterval(this.timer); this.timer = null } },
  start() { if (this.timer) clearInterval(this.timer); this.timer = setInterval(() => { if (currentGameKey && this.connected) this.load(currentGameKey) }, 2500); if (currentGameKey) this.load(currentGameKey) },
  async load(game) { try { const r = await fetch(ONLINE_URL + '/leaderboard?game=' + encodeURIComponent(game)); const data = await r.json(); lbList.innerHTML = ''; (data.top||[]).forEach((row,i)=>{ const el=document.createElement('div'); el.className='lb-item'; el.innerHTML = '<div>#'+(i+1)+' '+row.name+'</div><div>'+row.score+'</div>'; lbList.appendChild(el) }) } catch {} },
  async submit(game, score) { if (!this.connected) return; try { await fetch(ONLINE_URL + '/score', { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ game, name: this.name, score }) }) } catch {} }
}
connectBtn.addEventListener('click', () => { if (!online.connected) { online.connect(); connectBtn.textContent = 'Desconectar' } else { online.disconnect(); connectBtn.textContent = 'Conectar' } })

// Grupos privados e chat (SSE)
const group = document.createElement('div')
group.className = 'group'
const gLeft = document.createElement('div')
gLeft.className = 'row'
const createBtn = document.createElement('button')
createBtn.className = 'button small'
createBtn.textContent = 'Criar grupo'
const codeInput = document.createElement('input')
codeInput.className = 'input code'
codeInput.placeholder = 'Código do grupo'
const joinBtn = document.createElement('button')
joinBtn.className = 'button small'
joinBtn.textContent = 'Entrar'
gLeft.appendChild(createBtn)
gLeft.appendChild(codeInput)
gLeft.appendChild(joinBtn)
const chat = document.createElement('div')
chat.className = 'chat'
const chatLog = document.createElement('div')
chatLog.className = 'chat-log'
const chatSend = document.createElement('div')
chatSend.className = 'chat-send'
const chatInput = document.createElement('input')
chatInput.className = 'input'
chatInput.placeholder = 'Mensagem'
const chatBtn = document.createElement('button')
chatBtn.className = 'button small'
chatBtn.textContent = 'Enviar'
chatSend.appendChild(chatInput)
chatSend.appendChild(chatBtn)
chat.appendChild(chatLog)
chat.appendChild(chatSend)
group.appendChild(gLeft)
group.appendChild(chat)
overlayInner.insertBefore(group, gameContainer)

const net = {
  connected: false,
  code: '',
  role: -1,
  ev: null,
  async create() { const r = await fetch(ONLINE_URL + '/room', { method: 'POST' }); const data = await r.json(); codeInput.value = data.code; return data.code },
  async join(code) {
    this.code = code
    try {
      this.ev = new EventSource(ONLINE_URL + '/events?room=' + encodeURIComponent(code) + '&name=' + encodeURIComponent(online.name || 'Jogador'))
      this.ev.addEventListener('room_state', e => { const data = JSON.parse(e.data||'{}'); this.role = data.role; this.connected = true })
      this.ev.addEventListener('chat', e => { const data = JSON.parse(e.data||'{}'); const el=document.createElement('div'); el.className='chat-item'; el.textContent = data.name + ': ' + (data.text||''); chatLog.appendChild(el); chatLog.scrollTop = chatLog.scrollHeight })
      this.ev.addEventListener('game', e => { const data = JSON.parse(e.data||'{}'); this.onGame && this.onGame(data) })
    } catch {}
  },
  async emit(type, data) { if (!this.code) return; try { await fetch(ONLINE_URL + '/emit', { method: 'POST', headers: { 'Content-Type':'application/json' }, body: JSON.stringify({ room: this.code, type, data, name: online.name || 'Jogador' }) }) } catch {} }
}
createBtn.addEventListener('click', async () => { const c = await net.create(); statusEl.textContent = 'Grupo criado: ' + c })
joinBtn.addEventListener('click', async () => { const c = codeInput.value.trim(); if (c) { await net.join(c); statusEl.textContent = 'Conectado ao grupo ' + c } })
chatBtn.addEventListener('click', async () => { const t = chatInput.value.trim(); if (t) { await net.emit('chat', { text: t }); chatInput.value = '' } })

function aplicaFiltro() {
  const termo = q.value.trim().toLowerCase()
  const categoria = cat.value
  let visiveis = 0
  for (const el of cards) {
    const titulo = (el.dataset.titulo || '').toLowerCase()
    const catEl = el.dataset.categoria || ''
    const correspondeTermo = termo === '' || titulo.includes(termo)
    const correspondeCat = categoria === '' || catEl === categoria
    const mostrar = correspondeTermo && correspondeCat
    el.style.display = mostrar ? '' : 'none'
    if (mostrar) visiveis++
  }
  vazio.style.display = visiveis === 0 ? 'block' : 'none'
}

q.addEventListener('input', aplicaFiltro)
cat.addEventListener('change', aplicaFiltro)
limpar.addEventListener('click', () => { q.value = ''; cat.value = ''; aplicaFiltro() })

function openOverlay() { overlay.classList.remove('hidden') }
function closeOverlay() { overlay.classList.add('hidden'); gameContainer.innerHTML = ''; statusEl.textContent = 'Pronto'; if (currentCleanup) { currentCleanup(); currentCleanup = null } }

function startGame(key) {
  if (currentCleanup) { currentCleanup(); currentCleanup = null }
  gameContainer.innerHTML = ''
  statusEl.textContent = 'Pronto'
  let starter = null
  if (key === 'snake') starter = startSnake
  else if (key === 'pong') starter = startPong
  else if (key === 'velha') starter = (net.connected && net.code) ? startTicTacToeOnline : startTicTacToe
  else if (key === 'memory') starter = startMemory
  else if (key === 'breakout') starter = startBreakout
  else if (key === 'paciencia') starter = startSolitaire
  else if (key === 'subway') starter = (net.connected && net.code) ? startSubwayOnline : startSubway
  else if (key === 'fazenda') starter = startFarm
  else if (key === 'carro') starter = (net.connected && net.code) ? startCarOnline : startCar
  else if (key === 'futebol') starter = (net.connected && net.code) ? startSoccerOnline : startSoccer
  else if (key === 'g2048') starter = (net.connected && net.code) ? start2048Online : start2048
  else if (key === 'braintest') starter = startBrainTest
  currentStarter = starter
  currentGameKey = key
  if (starter) currentCleanup = starter(gameContainer, statusEl)
  if (online.connected) online.load(key)
}

Array.from(document.querySelectorAll('.play[data-game]')).forEach(el => {
  el.addEventListener('click', e => { e.preventDefault(); openOverlay(); startGame(el.dataset.game) })
})

fechar.addEventListener('click', () => closeOverlay())
reiniciar.addEventListener('click', () => { if (currentGameKey) startGame(currentGameKey) })

document.addEventListener('keydown', e => { if (e.key === 'Escape' && !overlay.classList.contains('hidden')) closeOverlay() })

aplicaFiltro()

function startSnake(container, statusEl) {
  const canvas = document.createElement('canvas')
  canvas.width = 420
  canvas.height = 420
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  const size = 20
  let dir = { x: 1, y: 0 }
  let snake = [{ x: 10, y: 10 }]
  let food = { x: 15, y: 10 }
  let score = 0
  let running = true
  let timer = null
  function placeFood() { food.x = Math.floor(Math.random() * (canvas.width / size)); food.y = Math.floor(Math.random() * (canvas.height / size)) }
  function drawRect(x, y, c) { ctx.fillStyle = c; ctx.fillRect(x * size, y * size, size, size) }
  function step() {
    if (!running) return
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y }
    if (head.x < 0 || head.y < 0 || head.x >= canvas.width / size || head.y >= canvas.height / size) { running = false; statusEl.textContent = 'Fim de jogo'; return }
    for (let i = 0; i < snake.length; i++) { if (snake[i].x === head.x && snake[i].y === head.y) { running = false; statusEl.textContent = 'Fim de jogo'; return } }
    snake.unshift(head)
    if (head.x === food.x && head.y === food.y) { score++; statusEl.textContent = 'Pontos: ' + score; placeFood() } else { snake.pop() }
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    drawRect(food.x, food.y, '#4fd1c5')
    for (let i = 0; i < snake.length; i++) drawRect(snake[i].x, snake[i].y, i === 0 ? '#7c4fff' : '#b8bfd2')
  }
  function key(e) {
    if (e.key === 'ArrowUp' && dir.y !== 1) dir = { x: 0, y: -1 }
    else if (e.key === 'ArrowDown' && dir.y !== -1) dir = { x: 0, y: 1 }
    else if (e.key === 'ArrowLeft' && dir.x !== 1) dir = { x: -1, y: 0 }
    else if (e.key === 'ArrowRight' && dir.x !== -1) dir = { x: 1, y: 0 }
  }
  document.addEventListener('keydown', key)
  timer = setInterval(step, 90)
  return function cleanup() { clearInterval(timer); document.removeEventListener('keydown', key) }
}

function startTicTacToe(container, statusEl) {
  const grid = document.createElement('div')
  grid.className = 'ttt'
  container.appendChild(grid)
  let board = Array(9).fill('')
  let turn = 'X'
  statusEl.textContent = 'Vez: ' + turn
  function checkWin(b) {
    const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
    for (const [a,c,d] of lines) { if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a] }
    if (b.every(x => x)) return 'Empate'
    return ''
  }
  function render() {
    grid.innerHTML = ''
    for (let i = 0; i < 9; i++) {
      const btn = document.createElement('button')
      btn.textContent = board[i]
      btn.disabled = !!board[i] || !!checkWin(board)
      btn.addEventListener('click', () => { board[i] = turn; const w = checkWin(board); if (w) { statusEl.textContent = w === 'Empate' ? 'Empate' : 'Venceu: ' + w } else { turn = turn === 'X' ? 'O' : 'X'; statusEl.textContent = 'Vez: ' + turn } render() })
      grid.appendChild(btn)
    }
  }
  render()
  return function cleanup() { grid.innerHTML = '' }
}

function startTicTacToeOnline(container, statusEl) {
  const grid = document.createElement('div')
  grid.className = 'ttt'
  container.appendChild(grid)
  let board = Array(9).fill('')
  const my = net.role === 0 ? 'X' : 'O'
  let turn = 'X'
  statusEl.textContent = 'Você: ' + my + ' • Vez: ' + turn
  function checkWin(b) {
    const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
    for (const [a,c,d] of lines) { if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a] }
    if (b.every(x => x)) return 'Empate'
    return ''
  }
  net.onGame = data => { if (data && data.type === 'ttt_move') { const i = data.index; if (!board[i]) { board[i] = turn; turn = turn === 'X' ? 'O' : 'X'; const w = checkWin(board); statusEl.textContent = w ? ('Venceu: ' + w) : ('Você: ' + my + ' • Vez: ' + turn); render() } } }
  function render() {
    grid.innerHTML = ''
    for (let i = 0; i < 9; i++) {
      const btn = document.createElement('button')
      btn.textContent = board[i]
      btn.disabled = !!board[i] || !!checkWin(board) || turn !== my
      btn.addEventListener('click', () => { if (btn.disabled) return; board[i] = my; const w = checkWin(board); if (w) { statusEl.textContent = w === 'Empate' ? 'Empate' : 'Venceu: ' + w } else { turn = turn === 'X' ? 'O' : 'X'; statusEl.textContent = 'Você: ' + my + ' • Vez: ' + turn } net.emit('game', { type:'ttt_move', index: i }); render() })
      grid.appendChild(btn)
    }
  }
  render()
  return function cleanup() { grid.innerHTML = ''; net.onGame = null }
}

function startPong(container, statusEl) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 400
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  let ball = { x: canvas.width/2, y: canvas.height/2, vx: 3, vy: 2, r: 7 }
  let pad = { w: 80, h: 12, x: canvas.width/2 - 40, y: canvas.height - 24 }
  let targetX = pad.x
  const easing = 0.18
  let score = 0
  let running = true
  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle = '#7c4fff'
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI*2); ctx.fill()
    ctx.fillStyle = '#4fd1c5'
    ctx.fillRect(pad.x, pad.y, pad.w, pad.h)
  }
  function step() {
    if (!running) return
    ball.x += ball.vx
    ball.y += ball.vy
    pad.x += (targetX - pad.x) * easing
    if (pad.x < 0) pad.x = 0
    if (pad.x + pad.w > canvas.width) pad.x = canvas.width - pad.w
    if (ball.x < ball.r || ball.x > canvas.width - ball.r) ball.vx *= -1
    if (ball.y < ball.r) ball.vy *= -1
    if (ball.y + ball.r >= pad.y && ball.x >= pad.x && ball.x <= pad.x + pad.w) { ball.vy *= -1; score++; statusEl.textContent = 'Pontos: ' + score }
    if (ball.y > canvas.height + 20) { running = false; statusEl.textContent = 'Fim de jogo' }
    draw()
    requestAnimationFrame(step)
  }
  function move(e) { if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') { pad.x -= 20; targetX = pad.x } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') { pad.x += 20; targetX = pad.x } if (pad.x < 0) pad.x = 0; if (pad.x + pad.w > canvas.width) pad.x = canvas.width - pad.w }
  function moveMouse(e) { const r = canvas.getBoundingClientRect(); const x = e.clientX - r.left; targetX = x - pad.w/2 }
  function moveTouch(e) { const t = e.touches[0]; if (!t) return; const r = canvas.getBoundingClientRect(); const x = t.clientX - r.left; targetX = x - pad.w/2 }
  document.addEventListener('keydown', move)
  canvas.addEventListener('mousemove', moveMouse)
  canvas.addEventListener('touchmove', moveTouch)
  draw(); requestAnimationFrame(step)
  return function cleanup() { document.removeEventListener('keydown', move); canvas.removeEventListener('mousemove', moveMouse); canvas.removeEventListener('touchmove', moveTouch) }
}

function startMemory(container, statusEl) {
  const grid = document.createElement('div')
  grid.className = 'memory'
  container.appendChild(grid)
  const icons = ['🍎','🍌','🍇','🍒','🍓','🍊']
  let cards = []
  for (const i of icons) { cards.push({ v: i, open: false, done: false }); cards.push({ v: i, open: false, done: false }) }
  cards = cards.sort(() => Math.random() - 0.5)
  let opened = []
  let found = 0
  statusEl.textContent = 'Pares: 0/' + icons.length
  function render() {
    grid.innerHTML = ''
    for (let idx = 0; idx < cards.length; idx++) {
      const c = cards[idx]
      const btn = document.createElement('button')
      btn.textContent = c.open || c.done ? c.v : '❓'
      btn.disabled = c.done || c.open
      btn.addEventListener('click', () => {
        c.open = true
        opened.push(idx)
        render()
        if (opened.length === 2) {
          const [a,b] = opened
          if (cards[a].v === cards[b].v) { cards[a].done = true; cards[b].done = true; opened = []; found++; statusEl.textContent = 'Pares: ' + found + '/' + icons.length; if (found === icons.length) statusEl.textContent = 'Concluído' }
          else { setTimeout(() => { cards[a].open = false; cards[b].open = false; opened = []; render() }, 700) }
        }
      })
      grid.appendChild(btn)
    }
  }
  render()
  return function cleanup() { grid.innerHTML = '' }
}

function startBreakout(container, statusEl) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 400
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  let ball = { x: canvas.width/2, y: canvas.height-60, vx: 3, vy: -3, r: 7 }
  let pad = { w: 80, h: 12, x: canvas.width/2 - 40, y: canvas.height - 24 }
  let targetX = pad.x
  const easing = 0.18
  const cols = 8, rows = 4, bw = 70, bh = 20, gap = 8, startX = 30, startY = 40
  let bricks = []
  for (let r = 0; r < rows; r++) { for (let c = 0; c < cols; c++) { bricks.push({ x: startX + c*(bw+gap), y: startY + r*(bh+gap), alive: true }) } }
  let score = 0
  let running = true
  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle = '#7c4fff'
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI*2); ctx.fill()
    ctx.fillStyle = '#4fd1c5'
    ctx.fillRect(pad.x, pad.y, pad.w, pad.h)
    ctx.fillStyle = 'rgba(255,255,255,.85)'
    for (const b of bricks) { if (!b.alive) continue; ctx.fillRect(b.x, b.y, bw, bh) }
  }
  function step() {
    if (!running) return
    ball.x += ball.vx
    ball.y += ball.vy
    pad.x += (targetX - pad.x) * easing
    if (pad.x < 0) pad.x = 0
    if (pad.x + pad.w > canvas.width) pad.x = canvas.width - pad.w
    if (ball.x < ball.r || ball.x > canvas.width - ball.r) ball.vx *= -1
    if (ball.y < ball.r) ball.vy *= -1
    if (ball.y + ball.r >= pad.y && ball.x >= pad.x && ball.x <= pad.x + pad.w) ball.vy *= -1
    for (const b of bricks) {
      if (!b.alive) continue
      if (ball.x > b.x && ball.x < b.x + bw && ball.y - ball.r < b.y + bh && ball.y + ball.r > b.y) { b.alive = false; ball.vy *= -1; score++; statusEl.textContent = 'Pontos: ' + score }
    }
    if (ball.y > canvas.height + 20) { running = false; statusEl.textContent = 'Fim de jogo' }
    if (bricks.every(b => !b.alive)) { running = false; statusEl.textContent = 'Concluído' }
    draw()
    requestAnimationFrame(step)
  }
  function move(e) { if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') { pad.x -= 20; targetX = pad.x } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') { pad.x += 20; targetX = pad.x } if (pad.x < 0) pad.x = 0; if (pad.x + pad.w > canvas.width) pad.x = canvas.width - pad.w }
  function moveMouse(e) { const r = canvas.getBoundingClientRect(); const x = e.clientX - r.left; targetX = x - pad.w/2 }
  function moveTouch(e) { const t = e.touches[0]; if (!t) return; const r = canvas.getBoundingClientRect(); const x = t.clientX - r.left; targetX = x - pad.w/2 }
  document.addEventListener('keydown', move)
  canvas.addEventListener('mousemove', moveMouse)
  canvas.addEventListener('touchmove', moveTouch)
  draw(); requestAnimationFrame(step)
  return function cleanup() { document.removeEventListener('keydown', move); canvas.removeEventListener('mousemove', moveMouse); canvas.removeEventListener('touchmove', moveTouch) }
}

function startSolitaire(container, statusEl) {
  const suits = ['♠','♥','♦','♣']
  const colors = s => (s === '♠' || s === '♣') ? 'black' : 'red'
  const deck = []
  for (const s of suits) for (let r = 1; r <= 13; r++) deck.push({ r, s, up: false })
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]] }
  const tableau = Array.from({ length: 7 }, () => [])
  for (let c = 0; c < 7; c++) { for (let k = 0; k <= c; k++) { const card = deck.pop(); card.up = k === c; tableau[c].push(card) } }
  const foundations = { '♠': [], '♥': [], '♦': [], '♣': [] }
  const stock = deck
  const waste = []
  let selected = null
  const top = document.createElement('div')
  top.className = 'sol-top'
  const stockBtn = document.createElement('button')
  stockBtn.className = 'button small'
  stockBtn.textContent = 'Comprar'
  const wastePile = document.createElement('div')
  wastePile.className = 'pile'
  const fWrap = document.createElement('div')
  fWrap.style.display = 'flex'
  fWrap.style.gap = '12px'
  for (const s of suits) { const p = document.createElement('div'); p.className = 'pile'; p.dataset.suit = s; fWrap.appendChild(p) }
  top.appendChild(stockBtn); top.appendChild(wastePile); top.appendChild(fWrap)
  container.appendChild(top)
  const board = document.createElement('div')
  board.className = 'solitaire'
  container.appendChild(board)
  function label(card) { const map = {1:'A',11:'J',12:'Q',13:'K'}; const t = map[card.r] || card.r; return t + card.s }
  function render() {
    wastePile.textContent = waste.length ? label(waste[waste.length-1]) : 'Vazio'
    Array.from(fWrap.children).forEach(p => { const s = p.dataset.suit; const f = foundations[s]; p.textContent = f.length ? label({ r: f.length, s }) : s })
    board.innerHTML = ''
    for (let c = 0; c < 7; c++) {
      const colEl = document.createElement('div')
      colEl.className = 'sol-col'
      const col = tableau[c]
      for (let i = Math.max(0, col.length - 1); i < col.length; i++) {
        const card = col[i]
        const el = document.createElement('div')
        el.className = 'scard ' + (card.up ? 'faceup' : 'facedown')
        el.textContent = card.up ? label(card) : ''
        el.addEventListener('click', () => onCardClick(c))
        colEl.appendChild(el)
      }
      if (col.length === 0) { const empty = document.createElement('div'); empty.className = 'pile'; empty.textContent = 'Vazio'; empty.addEventListener('click', () => onEmptyClick(c)); colEl.appendChild(empty) }
      board.appendChild(colEl)
    }
  }
  function onCardClick(cidx) {
    const col = tableau[cidx]
    if (!col.length) return
    const card = col[col.length-1]
    if (!card.up) { card.up = true; render(); return }
    if (!selected) { selected = { type:'col', cidx }; return }
    const src = tableau[selected.cidx][tableau[selected.cidx].length-1]
    if (canStack(src, card)) { tableau[cidx].push(tableau[selected.cidx].pop()); flip(selected.cidx); selected = null; render(); return }
    selected = { type:'col', cidx }
  }
  function onEmptyClick(cidx) {
    const src = selected && selected.type === 'col' ? tableau[selected.cidx][tableau[selected.cidx].length-1] : null
    if (src && src.r === 13) { tableau[cidx].push(tableau[selected.cidx].pop()); flip(selected.cidx); selected = null; render() }
  }
  function flip(cidx) { const col = tableau[cidx]; if (col.length && !col[col.length-1].up) col[col.length-1].up = true }
  function canStack(top, targetTop) {
    if (!top || !targetTop) return false
    const alt = (colors(top.s) !== colors(targetTop.s))
    return alt && top.r + 1 === targetTop.r
  }
  stockBtn.addEventListener('click', () => { if (stock.length) { const card = stock.pop(); card.up = true; waste.push(card); render() } })
  wastePile.addEventListener('click', () => {
    if (!waste.length) return
    const card = waste[waste.length-1]
    const f = foundations[card.s]
    if (f.length + 1 === card.r) { f.push(card); waste.pop(); statusEl.textContent = 'Fundação ' + card.s + ': ' + f.length; render(); if (Object.values(foundations).every(arr => arr.length === 13)) statusEl.textContent = 'Concluído' }
  })
  render()
  return function cleanup() { container.innerHTML = '' }
}

function startSubway(container, statusEl) {
  const canvas = document.createElement('canvas')
  canvas.width = 420
  canvas.height = 520
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  const lanes = [80, 210, 340]
  let player = { lane: 1, y: canvas.height - 60 }
  let obs = []
  let coins = []
  let score = 0
  let running = true
  function spawn() { obs.push({ lane: Math.floor(Math.random()*3), y: -40 }); if (Math.random() < 0.5) coins.push({ lane: Math.floor(Math.random()*3), y: -20 }) }
  let lastSent = 0
  function step() {
    if (!running) return
    score += 1
    obs.forEach(o => o.y += 4)
    coins.forEach(c => c.y += 4)
    obs = obs.filter(o => o.y < canvas.height + 50)
    coins = coins.filter(c => c.y < canvas.height + 50)
    for (const o of obs) { const dx = Math.abs(lanes[o.lane] - lanes[player.lane]); const dy = Math.abs(o.y - player.y); if (dx < 30 && dy < 20) { running = false; statusEl.textContent = 'Fim de jogo' } }
    for (const c of coins) { const dx = Math.abs(lanes[c.lane] - lanes[player.lane]); const dy = Math.abs(c.y - player.y); if (dx < 30 && dy < 20) { score += 50; c.y = canvas.height + 100 } }
    if (online.connected && Date.now() - lastSent > 1500) { online.submit('subway', score); lastSent = Date.now() }
    draw(); requestAnimationFrame(step)
  }
  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle = '#1a1d31'; ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2
    for (const x of lanes) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,canvas.height); ctx.stroke() }
    ctx.fillStyle = '#4fd1c5'; ctx.fillRect(lanes[player.lane]-25, player.y-20, 50, 40)
    ctx.fillStyle = '#7c4fff'; obs.forEach(o => ctx.fillRect(lanes[o.lane]-22, o.y-18, 44, 36))
    ctx.fillStyle = 'gold'; coins.forEach(c => ctx.beginPath(), ctx.arc(lanes[c.lane], c.y, 8, 0, Math.PI*2), ctx.fill())
    statusEl.textContent = 'Pontos: ' + score
  }
  function key(e) { if (e.key === 'ArrowLeft') player.lane = Math.max(0, player.lane - 1); else if (e.key === 'ArrowRight') player.lane = Math.min(2, player.lane + 1) }
  document.addEventListener('keydown', key)
  const timerSpawn = setInterval(spawn, 700)
  draw(); requestAnimationFrame(step)
  return function cleanup() { document.removeEventListener('keydown', key); clearInterval(timerSpawn) }
}

function startFarm(container, statusEl) {
  let coins = 100
  const grid = document.createElement('div')
  grid.className = 'farm'
  const ui = document.createElement('div')
  ui.className = 'farm-ui'
  container.appendChild(ui)
  container.appendChild(grid)
  const seeds = [
    { id:'corn', name:'Milho', icon:'🌽', buy:10, sell:25 },
    { id:'carrot', name:'Cenoura', icon:'🥕', buy:12, sell:28 },
    { id:'tomato', name:'Tomate', icon:'🍅', buy:14, sell:30 },
    { id:'potato', name:'Batata', icon:'🥔', buy:8, sell:20 },
    { id:'wheat', name:'Trigo', icon:'🌾', buy:9, sell:22 },
    { id:'sunflower', name:'Girassol', icon:'🌻', buy:15, sell:35 },
    { id:'eggplant', name:'Berinjela', icon:'🍆', buy:13, sell:30 },
    { id:'strawberry', name:'Morango', icon:'🍓', buy:16, sell:40 }
  ]
  let selectedSeed = seeds[0].id
  const inventory = {}
  const seedBag = {}
  const plots = Array.from({ length: 20 }, () => ({ stage: 0, timer: 0, seed: null }))
  function updateStatus() { statusEl.textContent = 'Moedas: ' + coins }
  updateStatus()
  const shop = document.createElement('div')
  shop.className = 'panel shop'
  const market = document.createElement('div')
  market.className = 'panel market'
  const shopTitle = document.createElement('h3')
  shopTitle.textContent = 'Loja de Sementes'
  const seedGrid = document.createElement('div')
  seedGrid.className = 'seed-grid'
  shop.appendChild(shopTitle)
  shop.appendChild(seedGrid)
  const marketTitle = document.createElement('h3')
  marketTitle.textContent = 'Mercado'
  const invList = document.createElement('div')
  invList.className = 'inv-list'
  market.appendChild(marketTitle)
  market.appendChild(invList)
  ui.appendChild(shop)
  ui.appendChild(market)
  function renderShop() {
    seedGrid.innerHTML = ''
    for (const s of seeds) {
      const b = document.createElement('div')
      b.className = 'seed' + (selectedSeed === s.id ? ' active' : '')
      const count = seedBag[s.id] || 0
      b.innerHTML = '<div class="icon">'+s.icon+'</div><div class="label">'+s.name+'</div><div class="price">R$ '+s.buy+' • x'+count+'</div><div class="actions"><button class="button small buy">Comprar</button><button class="button small sel">Selecionar</button></div>'
      b.querySelector('.buy').addEventListener('click', () => { if (coins >= s.buy) { coins -= s.buy; seedBag[s.id] = (seedBag[s.id]||0) + 1; updateStatus(); renderShop() } })
      b.querySelector('.sel').addEventListener('click', () => { selectedSeed = s.id; renderShop() })
      seedGrid.appendChild(b)
    }
  }
  function renderMarket() {
    invList.innerHTML = ''
    for (const s of seeds) {
      const count = inventory[s.id] || 0
      const row = document.createElement('div')
      row.className = 'inv-item'
      const left = document.createElement('div')
      left.innerHTML = s.icon + ' ' + s.name + ' <span class="chip">x'+count+'</span>'
      const right = document.createElement('div')
      const sellOne = document.createElement('button')
      sellOne.className = 'button small'
      sellOne.textContent = 'Vender 1'
      sellOne.disabled = count <= 0
      sellOne.addEventListener('click', () => { if ((inventory[s.id]||0) > 0) { inventory[s.id]--; coins += s.sell; updateStatus(); renderMarket() } })
      const sellAll = document.createElement('button')
      sellAll.className = 'button small'
      sellAll.textContent = 'Vender tudo'
      sellAll.disabled = count <= 0
      sellAll.addEventListener('click', () => { const qty = inventory[s.id]||0; if (qty > 0) { coins += qty * s.sell; inventory[s.id] = 0; updateStatus(); renderMarket() } })
      right.appendChild(sellOne)
      right.appendChild(sellAll)
      row.appendChild(left)
      row.appendChild(right)
      invList.appendChild(row)
    }
  }
  function render() {
    grid.innerHTML = ''
    plots.forEach((p, idx) => {
      const btn = document.createElement('button')
      const percent = p.stage === 0 ? 0 : p.stage === 1 ? p.timer/3*100 : p.stage === 2 ? 50 + p.timer/3*50 : 100
      let icon = ''
      if (p.stage === 0) { icon = '🪴' } else if (p.stage === 1) { icon = '🌱' } else if (p.stage === 2) { icon = '🌿' } else { const s = seeds.find(x => x.id === p.seed); icon = s ? s.icon : '🌽' }
      const cls = p.stage === 0 ? 'empty' : p.stage === 1 ? 'grow1' : p.stage === 2 ? 'grow2' : 'ready'
      btn.className = cls
      btn.innerHTML = '<div class="icon">'+icon+'</div><div class="progress"><div class="progress-bar" style="width:'+percent+'%"></div></div>'
      btn.addEventListener('click', () => {
        if (p.stage === 0) {
          const s = seeds.find(x => x.id === selectedSeed)
          if (!s) return
          if ((seedBag[s.id]||0) > 0) { seedBag[s.id]--; p.seed = s.id; p.stage = 1; p.timer = 0; renderShop() }
          else if (coins >= s.buy) { coins -= s.buy; p.seed = s.id; p.stage = 1; p.timer = 0; updateStatus(); renderShop() }
        } else if (p.stage === 3) {
          const sid = p.seed
          if (sid) { inventory[sid] = (inventory[sid]||0) + 1 }
          p.stage = 0; p.timer = 0; p.seed = null; renderMarket()
        }
        render()
      })
      grid.appendChild(btn)
    })
  }
  const grow = setInterval(() => { plots.forEach(p => { if (p.stage >=1 && p.stage < 3) { p.timer++; if (p.timer >= 3) { p.stage++; p.timer = 0 } } }); render() }, 1000)
  renderShop(); renderMarket(); render()
  return function cleanup() { clearInterval(grow); grid.innerHTML = '' }
}

function startSoccer(container, statusEl) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 400
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  let ball = null
  let score = 0
  let keeper = { x: canvas.width/2 - 30, y: 80, w: 60, h: 10, vx: 3 }
  let running = true
  function drawField() { ctx.fillStyle = '#1a1d31'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.strokeRect(60,40,canvas.width-120,100); ctx.beginPath(); ctx.arc(canvas.width/2, 90, 40, 0, Math.PI*2); ctx.stroke() }
  function draw() { drawField(); ctx.fillStyle = '#4fd1c5'; ctx.fillRect(keeper.x, keeper.y, keeper.w, keeper.h); if (ball) { ctx.fillStyle = '#7c4fff'; ctx.beginPath(); ctx.arc(ball.x, ball.y, 8, 0, Math.PI*2); ctx.fill() } statusEl.textContent = 'Gols: ' + score }
  let lastSent = 0
  function step() {
    if (!running) return
    keeper.x += keeper.vx
    if (keeper.x < 60 || keeper.x + keeper.w > canvas.width - 60) keeper.vx *= -1
    if (ball) {
      ball.x += ball.vx
      ball.y += ball.vy
      if (ball.y < 40) { score++; ball = null }
      if (ball.y - 8 <= keeper.y + keeper.h && ball.y + 8 >= keeper.y && ball.x >= keeper.x && ball.x <= keeper.x + keeper.w) { ball.vy *= -1 }
    }
    if (online.connected && Date.now() - lastSent > 1500) { online.submit('futebol', score); lastSent = Date.now() }
    draw(); requestAnimationFrame(step)
  }
  function shoot(e) { const ang = ((e && e.clientX) ? (e.clientX / canvas.width) : Math.random()) * Math.PI/2 + Math.PI/4; ball = { x: canvas.width/2, y: canvas.height - 30, vx: Math.cos(ang)*4, vy: -Math.sin(ang)*6 } }
  canvas.addEventListener('click', shoot)
  document.addEventListener('keydown', e => { if (e.code === 'Space') shoot() })
  draw(); requestAnimationFrame(step)
  return function cleanup() { canvas.removeEventListener('click', shoot) }
}

function start2048(container, statusEl) {
  const wrap = document.createElement('div')
  wrap.className = 'g2048'
  const gridEl = document.createElement('div')
  gridEl.className = 'g2048-grid'
  wrap.appendChild(gridEl)
  container.appendChild(wrap)
  let score = 0
  const grid = Array(16).fill(0)
  function spawn() { const empty = grid.map((v,i)=> v===0? i:null).filter(x=>x!==null); if (!empty.length) return; const idx = empty[Math.floor(Math.random()*empty.length)]; grid[idx] = Math.random() < 0.9 ? 2 : 4 }
  function render() { gridEl.innerHTML = ''; for (let i=0;i<16;i++) { const c = document.createElement('div'); c.className = 'g2048-cell'; c.dataset.v = grid[i]; c.textContent = grid[i] || ''; gridEl.appendChild(c) } statusEl.textContent = 'Pontos: ' + score }
  function move(dir) {
    let moved = false
    for (let r=0;r<4;r++) {
      let row = []
      for (let c=0;c<4;c++) { const idx = dir==='left'||dir==='right' ? r*4 + c : c*4 + r; row.push(grid[idx]) }
      if (dir==='right' || dir==='down') row.reverse()
      row = row.filter(v=>v!==0)
      for (let i=0;i<row.length-1;i++) { if (row[i]===row[i+1]) { row[i]*=2; score+=row[i]; row.splice(i+1,1) } }
      while (row.length<4) row.push(0)
      if (dir==='right' || dir==='down') row.reverse()
      for (let c=0;c<4;c++) { const idx = dir==='left'||dir==='right' ? r*4 + c : c*4 + r; if (grid[idx] !== row[c]) { grid[idx] = row[c]; moved = true } }
    }
    if (moved) spawn(); render(); if (online.connected) online.submit('g2048', score)
  }
  spawn(); spawn(); render()
  function key(e) { if (e.key==='ArrowLeft') move('left'); else if (e.key==='ArrowRight') move('right'); else if (e.key==='ArrowUp') move('up'); else if (e.key==='ArrowDown') move('down') }
  document.addEventListener('keydown', key)
  return function cleanup() { document.removeEventListener('keydown', key) }
}

function startBrainTest(container, statusEl) {
  const panel = document.createElement('div')
  panel.className = 'panel'
  container.appendChild(panel)
  let idx = 0
  const puzzles = [
    { q: 'Clique nos números em ordem: 1, 2, 3', setup(el, next){ const nums=[1,2,3].sort(()=>Math.random()-0.5); const clicked=[]; for(const n of nums){ const b=document.createElement('button'); b.className='button small'; b.textContent=n; b.addEventListener('click',()=>{ clicked.push(n); if(clicked.join(',')==='1,2,3') next() }); el.appendChild(b) } } },
    { q: 'Qual é maior?', setup(el, next){ const a=document.createElement('button'); a.className='button small'; a.textContent='2 + 2'; const b=document.createElement('button'); b.className='button small'; b.textContent='2 × 3'; a.addEventListener('click',()=>{}); b.addEventListener('click',next); el.appendChild(a); el.appendChild(b) } },
    { q: 'Toque no botão escondido', setup(el, next){ const area=document.createElement('div'); area.style.height='140px'; area.style.position='relative'; const hidden=document.createElement('button'); hidden.className='button small'; hidden.textContent='Aqui'; hidden.style.position='absolute'; hidden.style.left=Math.floor(Math.random()*200)+'px'; hidden.style.top=Math.floor(Math.random()*100)+'px'; area.appendChild(hidden); el.appendChild(area); hidden.addEventListener('click', next) } }
  ]
  function render(){ panel.innerHTML=''; const h=document.createElement('h3'); h.textContent=puzzles[idx].q; panel.appendChild(h); const body=document.createElement('div'); panel.appendChild(body); puzzles[idx].setup(body, ()=>{ idx++; if(idx>=puzzles.length){ statusEl.textContent='Concluído' } else { render() } }) }
  render()
  return function cleanup(){ panel.innerHTML='' }
}

function startCar(container, statusEl) {
  const canvas = document.createElement('canvas')
  canvas.width = 420
  canvas.height = 520
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  const lanes = [80, 210, 340]
  let car = { lane: 1, y: canvas.height - 60 }
  let obs = []
  let score = 0
  let running = true
  function spawn() { obs.push({ lane: Math.floor(Math.random()*3), y: -40 }) }
  let lastSent = 0
  function step() {
    if (!running) return
    score += 1
    obs.forEach(o => o.y += 5)
    obs = obs.filter(o => o.y < canvas.height + 50)
    for (const o of obs) { const dx = Math.abs(lanes[o.lane] - lanes[car.lane]); const dy = Math.abs(o.y - car.y); if (dx < 30 && dy < 20) { running = false; statusEl.textContent = 'Fim de jogo' } }
    if (online.connected && Date.now() - lastSent > 1500) { online.submit('carro', score); lastSent = Date.now() }
    draw(); requestAnimationFrame(step)
  }
  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle = '#1a1d31'; ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2
    for (const x of lanes) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,canvas.height); ctx.stroke() }
    ctx.fillStyle = '#4fd1c5'; ctx.fillRect(lanes[car.lane]-25, car.y-20, 50, 40)
    ctx.fillStyle = '#7c4fff'; obs.forEach(o => ctx.fillRect(lanes[o.lane]-22, o.y-18, 44, 36))
    statusEl.textContent = 'Pontos: ' + score
  }
  function key(e) { if (e.key === 'ArrowLeft') car.lane = Math.max(0, car.lane - 1); else if (e.key === 'ArrowRight') car.lane = Math.min(2, car.lane + 1) }
  document.addEventListener('keydown', key)
  const timerSpawn = setInterval(spawn, 800)
  draw(); requestAnimationFrame(step)
  return function cleanup() { document.removeEventListener('keydown', key); clearInterval(timerSpawn) }
}

// Online modos
function startSubwayOnline(container, statusEl) {
  const canvas = document.createElement('canvas')
  canvas.width = 420
  canvas.height = 520
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  const lanes = [80, 210, 340]
  let player = { lane: 1, y: canvas.height - 60 }
  let obs = []
  let coins = []
  let score = 0
  let running = true
  let lastSent = 0
  function spawn() { const o={ lane: Math.floor(Math.random()*3), y: -40 }; obs.push(o); if (Math.random() < 0.5) coins.push({ lane: Math.floor(Math.random()*3), y: -20 }); net.emit('game', { type:'subway_spawn', o }) }
  net.onGame = data => { if (!data) return; if (data.type === 'subway_spawn' && net.role !== 0) { const o=data.o; obs.push({ lane:o.lane, y:-40 }) } else if (data.type === 'subway_move') { player.lane = data.lane } }
  function step() {
    if (!running) return
    score += 1
    obs.forEach(o => o.y += 4)
    coins.forEach(c => c.y += 4)
    obs = obs.filter(o => o.y < canvas.height + 50)
    coins = coins.filter(c => c.y < canvas.height + 50)
    for (const o of obs) { const dx = Math.abs(lanes[o.lane] - lanes[player.lane]); const dy = Math.abs(o.y - player.y); if (dx < 30 && dy < 20) { running = false; statusEl.textContent = 'Fim de jogo' } }
    for (const c of coins) { const dx = Math.abs(lanes[c.lane] - lanes[player.lane]); const dy = Math.abs(c.y - player.y); if (dx < 30 && dy < 20) { score += 50; c.y = canvas.height + 100 } }
    if (online.connected && Date.now() - lastSent > 1500) { online.submit('subway_online', score); lastSent = Date.now() }
    draw(); requestAnimationFrame(step)
  }
  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle = '#1a1d31'; ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2
    for (const x of lanes) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,canvas.height); ctx.stroke() }
    ctx.fillStyle = '#4fd1c5'; ctx.fillRect(lanes[player.lane]-25, player.y-20, 50, 40)
    ctx.fillStyle = '#7c4fff'; obs.forEach(o => ctx.fillRect(lanes[o.lane]-22, o.y-18, 44, 36))
    ctx.fillStyle = 'gold'; coins.forEach(c => ctx.beginPath(), ctx.arc(lanes[c.lane], c.y, 8, 0, Math.PI*2), ctx.fill())
    statusEl.textContent = 'Pontos: ' + score
  }
  function key(e) { if (e.key === 'ArrowLeft') { player.lane = Math.max(0, player.lane - 1); net.emit('game', { type:'subway_move', lane: player.lane }) } else if (e.key === 'ArrowRight') { player.lane = Math.min(2, player.lane + 1); net.emit('game', { type:'subway_move', lane: player.lane }) } }
  document.addEventListener('keydown', key)
  const timerSpawn = net.role === 0 ? setInterval(spawn, 700) : null
  draw(); requestAnimationFrame(step)
  return function cleanup() { document.removeEventListener('keydown', key); if (timerSpawn) clearInterval(timerSpawn); net.onGame = null }
}

function startCarOnline(container, statusEl) {
  const canvas = document.createElement('canvas')
  canvas.width = 420
  canvas.height = 520
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  const lanes = [80, 210, 340]
  let car = { lane: 1, y: canvas.height - 60 }
  let obs = []
  let score = 0
  let running = true
  let lastSent = 0
  function spawn() { const o={ lane: Math.floor(Math.random()*3), y: -40 }; obs.push(o); net.emit('game', { type:'car_spawn', o }) }
  net.onGame = data => { if (!data) return; if (data.type === 'car_spawn' && net.role !== 0) { const o=data.o; obs.push({ lane:o.lane, y:-40 }) } else if (data.type === 'car_move') { car.lane = data.lane } }
  function step() {
    if (!running) return
    score += 1
    obs.forEach(o => o.y += 5)
    obs = obs.filter(o => o.y < canvas.height + 50)
    for (const o of obs) { const dx = Math.abs(lanes[o.lane] - lanes[car.lane]); const dy = Math.abs(o.y - car.y); if (dx < 30 && dy < 20) { running = false; statusEl.textContent = 'Fim de jogo' } }
    if (online.connected && Date.now() - lastSent > 1500) { online.submit('carro_online', score); lastSent = Date.now() }
    draw(); requestAnimationFrame(step)
  }
  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle = '#1a1d31'; ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2
    for (const x of lanes) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,canvas.height); ctx.stroke() }
    ctx.fillStyle = '#4fd1c5'; ctx.fillRect(lanes[car.lane]-25, car.y-20, 50, 40)
    ctx.fillStyle = '#7c4fff'; obs.forEach(o => ctx.fillRect(lanes[o.lane]-22, o.y-18, 44, 36))
    statusEl.textContent = 'Pontos: ' + score
  }
  function key(e) { if (e.key === 'ArrowLeft') { car.lane = Math.max(0, car.lane - 1); net.emit('game', { type:'car_move', lane: car.lane }) } else if (e.key === 'ArrowRight') { car.lane = Math.min(2, car.lane + 1); net.emit('game', { type:'car_move', lane: car.lane }) } }
  document.addEventListener('keydown', key)
  const timerSpawn = net.role === 0 ? setInterval(spawn, 800) : null
  draw(); requestAnimationFrame(step)
  return function cleanup() { document.removeEventListener('keydown', key); if (timerSpawn) clearInterval(timerSpawn); net.onGame = null }
}

function startSoccerOnline(container, statusEl) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 400
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  let ball = null
  let score = 0
  let keeper = { x: canvas.width/2 - 30, y: 80, w: 60, h: 10 }
  let running = true
  const isKeeper = net.role === 0
  function drawField() { ctx.fillStyle = '#1a1d31'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.strokeRect(60,40,canvas.width-120,100); ctx.beginPath(); ctx.arc(canvas.width/2, 90, 40, 0, Math.PI*2); ctx.stroke() }
  function draw() { drawField(); ctx.fillStyle = '#4fd1c5'; ctx.fillRect(keeper.x, keeper.y, keeper.w, keeper.h); if (ball) { ctx.fillStyle = '#7c4fff'; ctx.beginPath(); ctx.arc(ball.x, ball.y, 8, 0, Math.PI*2); ctx.fill() } statusEl.textContent = 'Gols: ' + score }
  net.onGame = data => { if (!data) return; if (data.type === 'soc_shoot' && !isKeeper) { ball = { x:data.x, y:data.y, vx:data.vx, vy:data.vy } } else if (data.type === 'soc_keeper' && !isKeeper) { keeper.x = data.x } }
  function step() {
    if (!running) return
    if (ball) {
      ball.x += ball.vx
      ball.y += ball.vy
      if (ball.y < 40) { score++; ball = null }
      if (ball.y - 8 <= keeper.y + keeper.h && ball.y + 8 >= keeper.y && ball.x >= keeper.x && ball.x <= keeper.x + keeper.w) { ball.vy *= -1 }
    }
    draw(); requestAnimationFrame(step)
  }
  function shoot(e) { if (isKeeper) return; const ang = ((e && e.clientX) ? (e.clientX / canvas.width) : Math.random()) * Math.PI/2 + Math.PI/4; const b = { x: canvas.width/2, y: canvas.height - 30, vx: Math.cos(ang)*4, vy: -Math.sin(ang)*6 }; ball = b; net.emit('game', { type:'soc_shoot', ...b }) }
  function key(e) { if (!isKeeper) return; if (e.key === 'ArrowLeft') { keeper.x -= 20; net.emit('game', { type:'soc_keeper', x: keeper.x }) } else if (e.key === 'ArrowRight') { keeper.x += 20; net.emit('game', { type:'soc_keeper', x: keeper.x }) } }
  canvas.addEventListener('click', shoot)
  document.addEventListener('keydown', key)
  draw(); requestAnimationFrame(step)
  return function cleanup() { canvas.removeEventListener('click', shoot); document.removeEventListener('keydown', key); net.onGame = null }
}

function start2048Online(container, statusEl) {
  const wrap = document.createElement('div')
  wrap.className = 'g2048'
  const gridEl = document.createElement('div')
  gridEl.className = 'g2048-grid'
  wrap.appendChild(gridEl)
  container.appendChild(wrap)
  let score = 0
  const grid = Array(16).fill(0)
  function spawn() { const empty = grid.map((v,i)=> v===0? i:null).filter(x=>x!==null); if (!empty.length) return; const idx = empty[Math.floor(Math.random()*empty.length)]; grid[idx] = Math.random() < 0.9 ? 2 : 4 }
  function render() { gridEl.innerHTML = ''; for (let i=0;i<16;i++) { const c = document.createElement('div'); c.className = 'g2048-cell'; c.dataset.v = grid[i]; c.textContent = grid[i] || ''; gridEl.appendChild(c) } statusEl.textContent = 'Pontos: ' + score }
  function move(dir) {
    let moved = false
    for (let r=0;r<4;r++) {
      let row = []
      for (let c=0;c<4;c++) { const idx = dir==='left'||dir==='right' ? r*4 + c : c*4 + r; row.push(grid[idx]) }
      if (dir==='right' || dir==='down') row.reverse()
      row = row.filter(v=>v!==0)
      for (let i=0;i<row.length-1;i++) { if (row[i]===row[i+1]) { row[i]*=2; score+=row[i]; row.splice(i+1,1) } }
      while (row.length<4) row.push(0)
      if (dir==='right' || dir==='down') row.reverse()
      for (let c=0;c<4;c++) { const idx = dir==='left'||dir==='right' ? r*4 + c : c*4 + r; if (grid[idx] !== row[c]) { grid[idx] = row[c]; moved = true } }
    }
    if (moved) spawn(); render(); net.emit('game', { type:'2048_score', score })
  }
  net.onGame = data => { if (!data) return; if (data.type === '2048_score') { statusEl.textContent = 'Pontos: ' + score + ' • Rival: ' + data.score } }
  spawn(); spawn(); render()
  function key(e) { if (e.key==='ArrowLeft') move('left'); else if (e.key==='ArrowRight') move('right'); else if (e.key==='ArrowUp') move('up'); else if (e.key==='ArrowDown') move('down') }
  document.addEventListener('keydown', key)
  return function cleanup() { document.removeEventListener('keydown', key); net.onGame = null }
}
