const http = require('http')
const url = require('url')
const leaderboards = {}
const rooms = {}
function cors(res) { res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type') }
function send(res, code, data) { cors(res); res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)) }
function parseBody(req) { return new Promise(resolve => { let body=''; req.on('data', c=> body+=c); req.on('end', ()=> { try { resolve(JSON.parse(body||'{}')) } catch { resolve({}) } }) }) }
function code() { return Math.random().toString(36).slice(2,8).toUpperCase() }
const server = http.createServer(async (req, res) => {
  const u = url.parse(req.url, true)
  if (req.method === 'OPTIONS') return send(res, 200, {})
  if (u.pathname === '/leaderboard' && req.method === 'GET') {
    const game = u.query.game || 'default'
    const list = leaderboards[game] || []
    const top = list.sort((a,b)=> b.score - a.score).slice(0,10)
    return send(res, 200, { top })
  }
  if (u.pathname === '/score' && req.method === 'POST') {
    const body = await parseBody(req)
    const game = String(body.game||'default')
    const name = String(body.name||'Jogador')
    const score = Number(body.score||0)
    if (!leaderboards[game]) leaderboards[game] = []
    const existing = leaderboards[game].find(r=> r.name === name)
    if (existing) { if (score > existing.score) existing.score = score }
    else leaderboards[game].push({ name, score })
    const top = leaderboards[game].sort((a,b)=> b.score - a.score).slice(0,10)
    return send(res, 200, { ok:true, top })
  }
  if (u.pathname === '/room' && req.method === 'POST') {
    const c = code()
    rooms[c] = { clients: [] }
    return send(res, 200, { code: c })
  }
  if (u.pathname === '/health' && req.method === 'GET') return send(res, 200, { ok:true })
  send(res, 404, { error:'not_found' })
})
// SSE rooms
function sseSend(res, event, data) { cors(res); res.write(`event: ${event}\n`); res.write('data: ' + JSON.stringify(data) + '\n\n') }
server.on('request', async (req, res) => {
  const u = url.parse(req.url, true)
  if (u.pathname === '/events' && req.method === 'GET') {
    const c = String(u.query.room||'')
    const name = String(u.query.name||'Jogador')
    if (!rooms[c]) { rooms[c] = { clients: [] } }
    const room = rooms[c]
    res.writeHead(200, { 'Content-Type':'text/event-stream', 'Cache-Control':'no-cache', 'Connection':'keep-alive' })
    const client = { res, name }
    room.clients.push(client)
    const role = room.clients.length - 1
    const broadcast = (ev, payload) => room.clients.forEach(cl => { try { sseSend(cl.res, ev, payload) } catch {} })
    broadcast('room_state', { code: c, members: room.clients.map(cl=> cl.name), role })
    req.on('close', () => {
      room.clients = room.clients.filter(cl => cl !== client)
      broadcast('room_state', { code: c, members: room.clients.map(cl=> cl.name), role: -1 })
      if (room.clients.length === 0) delete rooms[c]
    })
    return
  }
  if (u.pathname === '/emit' && req.method === 'POST') {
    const body = await parseBody(req)
    const c = String(body.room||'')
    const type = String(body.type||'')
    const data = body.data || {}
    const name = String(body.name||'Jogador')
    const room = rooms[c]
    if (!room) return send(res, 404, { error:'room_not_found' })
    room.clients.forEach(cl => { try { sseSend(cl.res, type, { ...data, name }) } catch {} })
    return send(res, 200, { ok:true })
  }
})
const port = process.env.PORT ? Number(process.env.PORT) : 8080
server.listen(port, () => { console.log('Online server on http://localhost:'+port) })
