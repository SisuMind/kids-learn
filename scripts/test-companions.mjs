// Joint release smoke test. Build Kids Learn first, with finnish-learn in
// the sibling workspace. Only serve public static assets on loopback. A
// temporary Chrome profile keeps test consent and wallets away from real data.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function chromeBinary() {
  if (process.env.CHROME) return process.env.CHROME
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ]
  return candidates.find(existsSync) ?? null
}

if (typeof WebSocket === 'undefined' || !chromeBinary()) {
  throw new Error('Release checks require Node 22 and Chrome or Chromium')
}

const userDataDir = mkdtempSync(join(tmpdir(), 'sisu-joint-'))
const proc = spawn(chromeBinary(), [
  '--headless=new', '--disable-gpu', '--disable-dev-shm-usage',
  '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`,
  '--window-size=390,844', 'about:blank',
], { stdio: ['ignore','ignore','pipe'] })

// A browser can exit before writing DevToolsActivePort. Keep a bounded
// diagnostic tail for failed launches without flooding successful CI logs.
let launchLog = ''
proc.stderr.on('data', chunk => { launchLog = (launchLog + chunk).slice(-3000) })
proc.once('error', error => { console.error(error.message); cleanup(1) })

function cleanup(code) {
  try { proc.kill() } catch { /* already gone */ }
  try { rmSync(userDataDir, { recursive: true, force: true }) } catch { /* temp dir */ }
  process.exit(code)
}

let port = null
for (let i = 0; i < 200; i++) {
  if (proc.exitCode !== null || proc.signalCode !== null) break
  const f = join(userDataDir, 'DevToolsActivePort')
  if (existsSync(f)) {
    // The file can briefly exist before Chrome flushes its port number.
    port = Number(readFileSync(f, 'utf8').split('\n')[0])
    if (port) break
  }
  await sleep(150)
}
if (!port) {
  console.error('FAIL mobile regression: Chrome DevTools did not start', proc.exitCode, proc.signalCode, launchLog)
  cleanup(1)
}

let ws
try {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const page = targets.find((t) => t.type === 'page')
  if (!page) throw new Error('no page target')
  ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true })
    ws.addEventListener('error', rej, { once: true })
  })
} catch (err) {
  console.error('FAIL mobile regression: ' + err.message)
  cleanup(1)
}

let id = 0
const pending = new Map()
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data)
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id) }
})
const send = (method, params = {}) => new Promise((res) => {
  const n = ++id
  pending.set(n, res)
  ws.send(JSON.stringify({ id: n, method, params }))
})
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r.result?.exceptionDetails) throw Error(r.result.exceptionDetails.exception?.description)
  return r.result?.result?.value
}

await send('Page.enable')
await send('Runtime.enable')
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json'}
const server=createServer(async(req,res)=>{
  const [,site,...parts]=new URL(req.url,'http://localhost').pathname.split('/')
  const file=parts.join('/') || 'index.html'
  if (!['kids-learn','finnish-learn'].includes(site) || file.includes('..') ||
      !/^(app\/|assets\/|pals\/|index\.html$|manifest\.webmanifest$|star[-.])/.test(file)) {
    res.writeHead(404).end()
    return
  }
  try {
    const data=await readFile(join(ROOT,site==='kids-learn'?'dist':'../finnish-learn',file))
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(data)
  } catch {res.writeHead(404).end()}
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const url='http://127.0.0.1:'+server.address().port
const wait=async expr=>{
  for (let i=0;i<120;i++) {
    if (await evaluate(expr)) return
    await sleep(100)
  }
  throw Error('Timeout: '+expr+' '+await evaluate('document.body?.innerText.slice(-180)'))
}
const go=async site=>{
  await evaluate('window.leaving=true')
  await send('Page.navigate',{url:url+'/'+site+'/'})
  await wait("!window.leaving && document.readyState==='complete' && "+(site==='kids-learn'?
    "document.querySelector('.profile-chip')!==null":"!!window.FI?.Pals"))
}
const click=async selector=>{
  const query='document.querySelector('+JSON.stringify(selector)+')'
  await wait('!!'+query)
  await evaluate(query+'.click()')
  await sleep(100)
}
const state="JSON.parse(localStorage.getItem('kids-learn:v1'))"
const center=selector=>evaluate(`(()=>{
  const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect()
  return {x:r.x+r.width/2,y:r.y+r.height/2}
})()`)
async function drag(from,to) {
  for (const [type,point] of [['touchStart',from],['touchMove',to],['touchEnd',null]]) {
    await send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]})
  }
  await sleep(350)
}
const width=async (width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true})
try {
  await width(390,844)
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.FI_SKIP_INTRO=true'})
  await go('kids-learn')
  await wait("!!localStorage.getItem('kids-learn:v1')")
  await evaluate(`(()=>{
    const s=${state}, child=s.profiles[0], date=child.createdAt
    child.sharePal=true
    child.mutePal=true
    child.days[date]={date,watchedVideoIds:[],quizVideoIds:[],starsEarned:8}
    s.profiles.push({...structuredClone(child),name:'Sibling',id:'sibling',sharePal:false,blockPalDock:true})
    localStorage.setItem('kids-learn:v1',JSON.stringify(s))
  })()`)
  await go('kids-learn')
  await wait("!!document.querySelector('.pal-dock')")
  await sleep(360)
  await drag(await center('.pal-dock'),{x:3,y:390})
  // A tucked companion shows only its live face. Check the real touch
  // target, both directions and the static reduced-motion alternative.
  for (const edge of ['left','right']) {
    if (edge==='right') await drag(await center('.pal-dock'),{x:387,y:390})
    assert.equal(await evaluate("document.querySelector('.pal-dock').dataset.edge"),edge)
    assert.ok(await evaluate(`(()=>{
      const el=document.querySelector('.pal-dock .pal-figure[peek]')
      const root=el.shadowRoot
      return el.parentElement.offsetWidth>=44 && document.documentElement.scrollWidth<=innerWidth &&
        getComputedStyle(root.querySelector('.fur > g')).display==='none' &&
        getComputedStyle(root.querySelector('.head')).display!=='none'
    })()`),'head-only pose on '+edge)
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.pal-dock .pal-figure')).animationName"),'none')
    await send('Emulation.setEmulatedMedia',{features:[]})
    const point=await center('.pal-dock')
    await drag(point,point)
    assert.equal(await evaluate("document.querySelector('.pal-dock .pal-figure').hasAttribute('peek')"),false)
  }
  assert.equal(await evaluate("!!document.querySelector('.pal-sheet[open]')"),false)
  await click('.pal-dock')
  await wait("!!document.querySelector('.pal-sheet[open] .pal-sound:disabled')")
  assert.equal(await evaluate("document.querySelectorAll('.pal-dock').length"),1)
  for (const [w,h] of [[320,640],[820,1024],[1280,800],[390,844]]) {
    await width(w,h)
    await sleep(180)
    assert.ok(await evaluate(`(()=>{const s=document.querySelector('.pal-sheet[open]')
      const r=s.getBoundingClientRect()
      return r.left>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1 &&
        s.scrollWidth<=s.clientWidth+1 && s.querySelector('.pal-figure').shadowRoot.querySelector('.blink')!==null
    })()`),'sheet fits '+w)
  }
  if (process.env.PAL_PREVIEW) {
    const shot=await send('Page.captureScreenshot',{format:'png'})
    writeFileSync(process.env.PAL_PREVIEW,Buffer.from(shot.result.data,'base64'))
  }
  const water=await center('[data-food=water]')
  await drag(water,{x:water.x+50,y:water.y})
  assert.equal(await evaluate(state+'.profiles[0].purchases.length'),0)
  await drag(water,await center('.pal-target'))
  await wait(state+'.profiles[0].pet.careCount===1')
  assert.deepEqual(await evaluate(state+'.profiles.map(p=>p.purchases.length)'),[1,0])
  assert.equal(await evaluate("document.querySelector('.pal-credit').textContent"),'★ 7')
  await click('.pal-home-action')
  await wait("!!document.querySelector('.forest-actor .pal-figure')")
  await click('.forest-actor')
  // Parent Center moved from the bottom navigation into the profile menu.
  await click('.profile-chip')
  await wait("document.querySelector('.profile-menu button:last-child')?.textContent.includes('家长中心')")
  await click('.profile-menu button:last-child')
  assert.equal(await evaluate("!!document.querySelector('.pal-dock')"),false)
  await click('.profile-chip')
  await click('.profile-menu button:nth-child(2)')
  assert.equal(await evaluate("!!document.querySelector('.pal-dock')"),false)
  await click('.profile-chip')
  await click('.profile-menu button:first-child')
  await wait("!!document.querySelector('.pal-dock')")
  console.log('PASS sizes, single spend, forest, mute and profile isolation')
  for (let visit=0;visit<2;visit++) {
    await go('finnish-learn')
    assert.equal(await evaluate('FI.Pals.companions().length'),1)
    assert.ok(await evaluate(`FI.Pals.choose(FI.Pals.companions()[0].id,true)`))
    await evaluate('FI.PalDock.refresh();FI.PalDock.open()')
    await wait("!!document.querySelector('.pal-sheet[open] .pal-info p')")
    assert.equal(await evaluate("!!document.querySelector('[data-food]')"),false)
    assert.ok(await evaluate("FI.Pals.complete('A1-W-01',FI.Streak.localDay())"))
    await go('kids-learn')
    await wait(state+".profiles[0].finnishGroups?.includes('A1-W-01')")
    await wait("!Object.keys(localStorage).some(k=>k.startsWith('sisumind:pals:v1:fi:'))")
    assert.deepEqual(await evaluate(state+'.profiles.map(p=>p.days[p.createdAt].starsEarned)'),[10,8])
    assert.deepEqual(await evaluate(state+'.profiles.map(p=>p.pet.careCount)'),[1,0])
  }
  // Revoke only the test profile's grant, re-open the host to publish the
  // new snapshot and ensure a remembered selection no longer resolves.
  await evaluate(`(()=>{
    const s=${state}
    s.profiles[0].sharePal=false
    localStorage.setItem('kids-learn:v1',JSON.stringify(s))
  })()`)
  await go('kids-learn')
  await wait("JSON.parse(localStorage.getItem('sisumind:pals:v1') || '[]').length===0")
  await go('finnish-learn')
  assert.ok(await evaluate("!FI.Pals.current() && !FI.Pals.complete('A1-W-02', FI.Streak.localDay())"))
  console.log('PASS shared companion, read-only linked care, reload, duplicate credit and revocation')
  ws.close()
  cleanup(0)
} catch (error) {
  console.error(error)
  cleanup(1)
}
