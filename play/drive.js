'use strict';
(() => {
  window.afterglowRide = new URLSearchParams(location.search).get('ride') || '';
  const $ = id => document.getElementById(id);
  const canvas = $('game'), loading = $('load'), state = $('state'), meter = $('route');
  const steps = new Map(), pins = new Map();
  const isTouch = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
  window.afterglowTouch = isTouch;
  let showTouch = isTouch, ready = false, dismissed = false, failed = false;
  let manifest, target = 0, timer, previous = '', lastLabel = '';
  const say = message => { if (!failed) state.textContent = message; };
  const focus = () => canvas.focus({preventScroll:true});
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
  const sleepBar = () => {
    $('tools').classList.remove('peek');
    clearTimeout(timer);
    timer = setTimeout(() => { if (window.afterglowScene === 'drive') $('tools').classList.add('peek'); },3200);
  };
  function progress(name, value) {
    steps.set(name,value);
    let n = 0;
    steps.forEach(bytes => n += bytes);
    meter.value = Math.min(99, n / target * 99);
    $('amount').textContent = Math.min(100,Math.floor(n / target * 100)) + '%';
    if (n >= target) say('Starting the engine…');
  }
  async function getPart([name,size,digest]) {
    for (let attempt = 0; attempt < 3; ++attempt) {
      const ac = new AbortController();
      let watchdog;
      const reset = () => {
        clearTimeout(watchdog);
        watchdog = setTimeout(() => ac.abort(),40000);
      };
      try {
        reset();
        const r = await fetch(name,{cache: attempt ? 'reload' : 'default',signal:ac.signal});
        if (!r.ok) throw Error('HTTP '+ r.status);
        const input = r.body.getReader(), data = new Uint8Array(size);
        let at = 0;
        for (;;) {
          const {done,value} = await input.read();
          if (done) break;
          data.set(value,at);
          at += value.byteLength;
          progress(name,at);
          reset();
        }
        if (at!==size) throw Error('Incomplete game file');
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',data));
        if (Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==digest) throw Error('Damaged game file');
        return data;
      } catch(error) {
        if(attempt === 2) throw error;
        say('Retrying a download…');
        await wait(650*(attempt+1));
        say('Loading Mumbai…');
      } finally { clearTimeout(watchdog); }
    }
  }
  // Only Godot’s preloader uses this function. Up to three parts per file are
  // in flight at once. Part offsets preserve the original compressed stream.
  window.afterglowFile = async name => {
    if (!['engine.wasm','engine.pck'].includes(name)) throw Error('Unexpected file');
    const ext = name.split('.').pop(), pack = manifest[ext];
    const input = new Uint8Array(pack.compressed);
    const jobs = [];
    let cursor = 0, off = 0;
    for (const part of pack.parts) {
      jobs.push([part,off]);
      off += part[1];
    }
    async function pump() {
      while (cursor < jobs.length) {
        const [part,offset] = jobs[cursor++];
        input.set(await getPart(part),offset);
      }
    }
    await Promise.all([pump(),pump(),pump()]);
    const stream = new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip'));
    const type = ext === 'wasm' ? 'application/wasm' : 'application/octet-stream';
    return new Response(stream,{headers:{'Content-Type':type,'Content-Length':String(pack.bytes)}});
  };
  function stop(message) {
    if (failed) return;
    failed = true;
    $('tools').hidden = $('pad').hidden = $('rotate').hidden = true;
    loading.hidden = false;
    state.textContent = 'Couldn’t start the drive';
    $('hint').textContent = message || 'Reload this page in a current browser with WebGL 2. The downloadable game also runs offline.';
    $('fallback').hidden = false;
    $('amount').textContent = '';
    meter.hidden = true;
  }
  function key(code,down) {
    let value = code.startsWith('Key') ? code[3].toLowerCase() : code;
    const keyCode = ({ArrowLeft:37,ArrowRight:39,ArrowUp:38,ArrowDown:40,Escape:27})[code] || code.charCodeAt(3);
    canvas.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key:value,code,keyCode,which:keyCode,bubbles:true,cancelable:true}));
  }
  function release(id) {
    const node = pins.get(id);
    if (!node) return;
    pins.delete(id);
    if (![...pins.values()].includes(node)) {
      key(node.dataset.code,false);
      node.classList.remove('on');
    }
  }
  const releaseAll = () => [...pins.keys()].forEach(release);
  for (const button of document.querySelectorAll('[data-code]')) {
    button.addEventListener('pointerdown',e => {
      e.preventDefault();
      focus();
      button.setPointerCapture(e.pointerId);
      pins.set(e.pointerId,button);
      button.classList.add('on');
      key(button.dataset.code,true);
    });
    for (const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event,e=>release(e.pointerId));
    button.addEventListener('contextmenu',e=>e.preventDefault());
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('webglcontextlost',() => stop('Graphics were interrupted. Reload the game or use the desktop download.'));
  window.addEventListener('blur',releaseAll);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) {
      releaseAll();
      if(window.afterglowScene==='drive'){key('Escape',true);key('Escape',false);}
    }
  });
  function refresh() {
    if (!ready || failed) return;
    const scene = window.afterglowScene || 'title';
    if (scene!==previous) {
      previous=scene;
      releaseAll();
      sleepBar();
      document.body.dataset.scene=scene;
      $('tools').hidden = !['drive','title','pause'].includes(scene);
    }
    $('pad').hidden = !showTouch || scene!=='drive' || $('keys').open;
    $('rotate').hidden = dismissed || !isTouch || innerWidth>=innerHeight;
    if (!$('rotate').hidden) releaseAll();
    const label = scene==='drive' ? (window.afterglowModel || 'Vehicle') + ', ' + (window.afterglowSpeed || 0) + ' km/h' : 'Afterglow · ' + scene;
    if (lastLabel!==label) { canvas.setAttribute('aria-label',label);lastLabel=label; }
    requestAnimationFrame(refresh);
  }
  $('retry').onclick = () => location.reload();
  $('portrait').onclick = () => { dismissed=true; focus(); };
  $('touch').onclick = () => { showTouch=!showTouch; window.afterglowTouch=showTouch; $('keys').close(); };
  $('help').onclick = () => {
    releaseAll();
    if(window.afterglowScene==='drive'){key('Escape',true);key('Escape',false);}
    $('touch').textContent = (showTouch ? 'Hide' : 'Show')+' touch controls';
    $('keys').showModal();
  };
  $('keys').addEventListener('close',focus);
  $('close').onclick=()=>$('keys').close();
  if (!document.fullscreenEnabled) $('full').hidden = true;
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await $('app').requestFullscreen();
    } catch(e) { console.warn('Fullscreen unavailable'); }
    focus();
  };
  document.addEventListener('pointermove',sleepBar,{passive:true});
  document.addEventListener('pointerdown',sleepBar,{passive:true});
  if (isTouch) $('hint').textContent='Turn your phone sideways. Use Go and Brake on the right, and steer on the left.';
  async function start() {
    if (!window.Engine || !window.DecompressionStream || !window.crypto?.subtle || Engine.getMissingFeatures({threads:false}).length) {
      return stop('Use a recent browser with WebGL 2 and hardware acceleration. In the X app, choose “Open in browser” or try the desktop download.');
    }
    const list = await fetch('pack.json',{cache:'no-cache'});
    if(!list.ok) throw Error('Manifest not available');
    manifest = await list.json();
    target = manifest.wasm.compressed + manifest.pck.compressed;
    say('Loading Mumbai…');
    const engine = new Engine({
      executable:'engine',canvas,canvasResizePolicy:0,focusCanvas:true,
      fileSizes:{'engine.pck':manifest.pck.bytes,'engine.wasm':manifest.wasm.bytes},
      onPrint:line => {
        console.log(line);
        if (String(line).includes('AFTERGLOW_V1_READY')) {
          meter.value=100;
          requestAnimationFrame(()=>requestAnimationFrame(()=>{
            if(failed)return;
            loading.hidden=true;
            $('tools').hidden=false;
            ready=true;
            focus();
            refresh();
          }));
        }
      },
      onPrintError:line => console.warn(line),
      onExit:code => { if(code!==0)stop();else location.replace('../'); }
    });
    await engine.startGame();
    setTimeout(()=>{ if (!ready) stop('Mumbai took too long to load. Close other tabs or try the desktop download.'); },90000);
  }
  start().catch(e=>{console.error(e);stop();});
})();
