const $ = (id) => document.getElementById(id)
$('app').innerHTML = `<style>
#work{padding:0;overflow:auto}svg{display:block;min-width:760px;background:#11141b;touch-action:none;user-select:none}
.node,.wire,.pin{cursor:pointer}.node:hover rect,.wire:hover{stroke:white}
.pin:hover{stroke:white;stroke-width:4}
#speed{width:110px}#note{font-size:14px}
</style><div class="stack"><div class="tools" id="parts"></div>
<section class="stack"><div class="row"><div class="tools"><button class="primary" id="play">▶ Play</button><button id="step">Step</button><label id="rate" for="speed"></label><input type="range" min="1" max="20" id="speed" value="4"></div>
<div class="tools"><button id="undo">Undo</button><button id="redo">Redo</button><button id="remove">Delete</button><button id="clear">Clear</button></div></div>
<div id="work" class="inset"><svg id="board" viewBox="0 0 1080 420" width="100%" aria-label="Circuit board"></svg></div>
<div class="row"><p id="note" role="status">Click a component above to add it. Click a toggle to switch its value.</p><small><span style="color:#69efb4">● HIGH</span> &nbsp; ○ LOW</small></div>
<div class="row"><div class="tools"><button id="adder">Half adder</button><button id="latch">SR latch</button><button id="osc">Oscillator</button></div>
<div class="tools"><button id="save">Export JSON ↓</button><button id="load">Import JSON ↑</button><input hidden type="file" accept=".json" id="file"></div></div></section>
<section class="stack"><h3>Timing diagram · last 64 ticks</h3><canvas width="1080" height="100" id="waves"></canvas></section></div>`
const types = {
  Toggle: 0,
  Clock: 0,
  AND: 2,
  OR: 2,
  NOT: 1,
  XOR: 2,
  NOR: 2,
  LED: 1,
}
let nodes = [],
  wires = [],
  tick = 0,
  selected = null,
  pending = null,
  drag = null,
  interval = null,
  traces = []
const undo = [],
  redo = [],
  svg = $('board'),
  high = '#69efb4',
  low = '#78869d'
const get = (id) => nodes.find((n) => n.id === id)
const snapshot = () => JSON.stringify({ nodes, wires, tick })
const persist = () => localStorage.setItem('circuit1', snapshot())
function remember(state = snapshot()) {
  undo.push(state)
  if (undo.length > 100) undo.shift()
  redo.length = 0
}
function restore(state) {
  const data = JSON.parse(state)
  nodes = data.nodes
  wires = data.wires
  tick = data.tick
  selected = pending = drag = null
  traces = []
  pause()
  draw()
}
function travel(from, to) {
  if (!from.length) return
  to.push(snapshot())
  restore(from.pop())
}
$('undo').onclick = () => travel(undo, redo)
$('redo').onclick = () => travel(redo, undo)
function add(type, x, y, v = 0) {
  const id = crypto.randomUUID()
  nodes.push({ id, type, x, y, v })
  return id
}
function connect(from, to, pin) {
  wires = wires.filter((w) => w.to !== to || w.pin !== pin)
  wires.push({ from, to, pin })
}
function preset(kind) {
  pause()
  nodes = []
  wires = []
  tick = 0
  selected = pending = null
  traces = []
  if (kind === 'osc') {
    const a = add('Clock', 180, 180),
      b = add('NOT', 480, 180),
      c = add('LED', 780, 180)
    connect(a, b, 0)
    connect(b, c, 0)
  } else {
    const latch = kind === 'latch',
      a = add('Toggle', 80, 80, 1),
      b = add('Toggle', 80, 280)
    const c = add(latch ? 'NOR' : 'XOR', 460, 80),
      d = add(latch ? 'NOR' : 'AND', 460, 280)
    connect(a, c, 0)
    connect(latch ? d : b, c, 1)
    connect(latch ? c : a, d, 0)
    connect(b, d, 1)
    connect(c, add('LED', 860, 80), 0)
    connect(d, add('LED', 860, 280), 0)
  }
  for (let i = 0; i < 4; i++) stepSimulation()
}
for (const type of Object.keys(types)) {
  const b = document.createElement('button')
  b.textContent = '+ ' + type
  b.onclick = () => {
    for (let y = 20; y <= 340; y += 80)
      for (let x = 20; x <= 940; x += 140) {
        if (
          nodes.some((n) => Math.abs(n.x - x) < 120 && Math.abs(n.y - y) < 80)
        )
          continue
        remember()
        selected = add(type, x, y)
        pending = null
        draw()
        return
      }
    $('note').textContent = 'Make space for another gate.'
  }
  $('parts').append(b)
}
function stepSimulation() {
  const prev = new Map(nodes.map((n) => [n.id, n.v])),
    inputs = new Map()
  for (const w of wires) inputs.set(w.to + ':' + w.pin, prev.get(w.from))
  const next = new Map()
  for (const n of nodes) {
    const a = inputs.get(n.id + ':0') || 0,
      b = inputs.get(n.id + ':1') || 0
    next.set(
      n.id,
      {
        Toggle: n.v,
        Clock: 1 - n.v,
        AND: a & b,
        OR: a | b,
        XOR: a ^ b,
        NOT: 1 - a,
        NOR: 1 - (a | b),
        LED: a,
      }[n.type],
    )
  }
  for (const n of nodes) n.v = next.get(n.id)
  tick++
  traces.push(next)
  if (traces.length > 64) traces.shift()
  draw()
}
function pause() {
  clearInterval(interval)
  interval = null
  $('play').textContent = '▶ Play'
}
function play() {
  pause()
  interval = setInterval(stepSimulation, 1000 / $('speed').value)
  $('play').textContent = 'Ⅱ Pause'
}
$('play').onclick = () => (interval ? pause() : play())
$('step').onclick = () => {
  pause()
  stepSimulation()
}
$('speed').oninput = () => {
  $('rate').textContent = $('speed').value + ' Hz'
  if (interval) play()
}
$('speed').oninput()
function waves() {
  const c = $('waves').getContext('2d')
  c.clearRect(0, 0, 1080, 100)
  c.font = '14px monospace'
  const shown = nodes
    .filter((n) => ['LED', 'Clock', 'Toggle'].includes(n.type))
    .slice(0, 4)
  shown.forEach((n, i) => {
    c.fillStyle = '#c4ccda'
    c.fillText(n.type + ' ' + (nodes.indexOf(n) + 1), 0, 18 + i * 25)
    c.strokeStyle = high
    c.lineWidth = 2
    c.beginPath()
    traces.forEach((t, j) => {
      const y = 21 + i * 25 - 15 * (t.get(n.id) || 0)
      c.lineTo(105 + j * 15, y)
      c.lineTo(120 + j * 15, y)
    })
    c.stroke()
  })
}
const offset = (n, k) => (types[n.type] === 2 ? 16 + 28 * k : 30)
function draw() {
  const paths = wires
    .map((w, i) => {
      const a = get(w.from),
        b = get(w.to),
        x = a.x + 100,
        y = a.y + 30,
        u = b.x,
        v = b.y + offset(b, w.pin)
      const d =
        u > x
          ? 'M' +
            x +
            ' ' +
            y +
            ' C' +
            (x + u) / 2 +
            ' ' +
            y +
            ' ' +
            (x + u) / 2 +
            ' ' +
            v +
            ' ' +
            u +
            ' ' +
            v
          : 'M' +
            x +
            ' ' +
            y +
            ' h24 V' +
            (a.y + (v > y ? 76 : -16)) +
            ' H' +
            (u - 24) +
            ' V' +
            v +
            ' H' +
            u
      return `<path d="${d}" class="wire" data-wire="${i}" stroke="${a.v ? high : low}" stroke-width="4" fill="none"><title>Click to disconnect</title></path>`
    })
    .join('')
  svg.innerHTML =
    `<defs><pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1.2" fill="#37404d"/></pattern></defs><rect width="100%" height="100%" fill="url(#dots)"/>` +
    paths +
    nodes
      .map((n, i) => {
        function pin(k, value) {
          return `<circle class="pin" data-pin="${k}" cx="${k < 0 ? 100 : 0}" cy="${k < 0 ? 30 : offset(n, k)}" r="7" fill="${value ? high : low}" stroke="${k < 0 && pending === n.id ? 'white' : '#121720'}" stroke-width="2"/>`
        }
        return `<g class="node" transform="translate(${n.x},${n.y})" data-id="${n.id}"><rect width="100" height="60" rx="10" fill="${n.v ? '#173733' : '#222935'}" stroke="${selected === n.id ? '#ccafff' : '#515b70'}" stroke-width="2"/>
 <text x="50" y="25" text-anchor="middle" fill="white" font-weight="bold">${n.type}</text>
 <text x="50" y="46" font-size="12" text-anchor="middle" fill="${n.v ? high : '#a7b6cb'}">#${i + 1} · ${n.v ? '1 HIGH' : '0 LOW'}</text>
 ${Array.from({ length: types[n.type] }, (_, k) => pin(k, get(wires.find((w) => w.to === n.id && w.pin === k)?.from)?.v)).join('')}${n.type === 'LED' ? '' : pin(-1, n.v)}</g>`
      })
      .join('')
  $('status').textContent =
    'Tick ' +
    tick +
    ' · ' +
    nodes.length +
    ' components · ' +
    wires.length +
    ' wires'
  $('undo').disabled = !undo.length
  $('redo').disabled = !redo.length
  $('remove').disabled = !selected
  waves()
  if (!drag) persist()
}
function point(e) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    svg.getScreenCTM().inverse(),
  )
  return [p.x, p.y]
}
svg.onpointerdown = (e) => {
  if (drag) return
  const g = e.target.closest('.node'),
    wire = e.target.dataset.wire
  if (wire !== undefined) {
    remember()
    wires.splice(+wire, 1)
    draw()
    return
  }
  if (!g) {
    pending = selected = null
    $('note').textContent =
      'Click an output, then an input. Click a wire to delete it.'
    draw()
    return
  }
  const n = get(g.dataset.id),
    k = e.target.dataset.pin
  selected = n.id
  if (k !== undefined) {
    if (k === '-1') {
      pending = n.id
      $('note').textContent = 'Choose a destination input.'
    } else if (pending) {
      remember()
      connect(pending, n.id, +k)
      pending = null
      $('note').textContent = 'Connected. Press Step or Play to simulate.'
    } else $('note').textContent = 'Choose an output first.'
  } else {
    const [x, y] = point(e)
    svg.setPointerCapture(e.pointerId)
    drag = { id: n.id, x: x - n.x, y: y - n.y, old: snapshot(), moved: false }
  }
  draw()
}
svg.onpointermove = (e) => {
  if (!drag) return
  const n = get(drag.id),
    [x, y] = point(e)
  const a = Math.min(980, Math.max(0, Math.round((x - drag.x) / 20) * 20)),
    b = Math.min(360, Math.max(0, Math.round((y - drag.y) / 20) * 20))
  if (a !== n.x || b !== n.y) {
    drag.moved = true
    n.x = a
    n.y = b
    draw()
  }
}
svg.onpointerup = svg.onpointercancel = () => {
  if (!drag) return
  const n = get(drag.id)
  if (drag.moved) remember(drag.old)
  else if (n.type === 'Toggle') {
    remember()
    n.v = 1 - n.v
  }
  drag = null
  draw()
}
function deleteGate() {
  if (!selected) return
  remember()
  wires = wires.filter((w) => w.to !== selected && w.from !== selected)
  nodes = nodes.filter((n) => n.id !== selected)
  pending = selected = drag = null
  traces = []
  draw()
}
$('remove').onclick = deleteGate
document.onkeydown = (e) => {
  if (e.key === 'Delete') deleteGate()
}
$('clear').onclick = () => {
  remember()
  restore('{"nodes":[],"wires":[],"tick":0}')
}
for (const name of ['adder', 'latch', 'osc'])
  $(name).onclick = () => {
    remember()
    preset(name)
  }
$('save').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([snapshot()], { type: 'application/json' }),
  )
  a.download = 'circuit.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
$('load').onclick = () => $('file').click()
function importBoard(raw) {
  const { nodes: ns, wires: ws, tick: t } = JSON.parse(raw)
  const ids = new Map(),
    used = new Set()
  if (
    !Array.isArray(ns) ||
    !Array.isArray(ws) ||
    !Number.isSafeInteger(t) ||
    t < 0
  )
    throw Error()
  for (const n of ns) {
    if (
      typeof n.id !== 'string' ||
      ids.has(n.id) ||
      !Object.hasOwn(types, n.type) ||
      typeof n.type !== 'string' ||
      ![0, 1].includes(n.v) ||
      !Number.isInteger(n.x) ||
      !Number.isInteger(n.y) ||
      n.x < 0 ||
      n.x > 980 ||
      n.y < 0 ||
      n.y > 360
    )
      throw Error()
    ids.set(n.id, { id: crypto.randomUUID(), type: n.type })
  }
  for (const w of ws) {
    const key = w.to + ':' + w.pin
    if (
      !ids.has(w.from) ||
      ids.get(w.from).type === 'LED' ||
      !ids.has(w.to) ||
      !Number.isInteger(w.pin) ||
      w.pin < 0 ||
      w.pin >= types[ids.get(w.to).type] ||
      used.has(key)
    )
      throw Error()
    used.add(key)
    w.from = ids.get(w.from).id
    w.to = ids.get(w.to).id
  }
  for (const n of ns) n.id = ids.get(n.id).id
  remember()
  restore(JSON.stringify({ nodes: ns, wires: ws, tick: t }))
}
$('file').onchange = async (e) => {
  try {
    importBoard(await e.target.files[0].text())
    $('note').textContent = 'Circuit loaded.'
  } catch {
    $('note').textContent = 'Invalid circuit file.'
  }
  e.target.value = ''
}
if (localStorage.getItem('circuit1')) restore(localStorage.getItem('circuit1'))
else preset('adder')
