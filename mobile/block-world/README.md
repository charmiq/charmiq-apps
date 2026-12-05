# Block World

<p style="display: flex; justify-content: center;">
  <iframe-app height="874px" width="402px">
    <app-source>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>Block World</title>
<style>
:root {
  color-scheme: light; --paper: #f6eddb; --ink: #203f3d; --rule: #cbbda4;
  --button: #254b45; --on-button: #fff6df; --red: #a6422f; --field: #ecd9b3;
  font: 16px/1.4 "Avenir Next", Avenir, system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) {
  :root { color-scheme: dark; --paper: #243d37; --ink: #f6ecd4; --rule: #698076; --button: #f1dfb4; --on-button: #203f3d; --red: #ffa28b; --field: #3e5144; }
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: var(--paper); color: var(--ink); }
body { -webkit-tap-highlight-color: transparent; overscroll-behavior: none; }
button { min-height: 46px; min-width: 46px; padding: 9px 18px; border: 1px solid var(--rule); border-radius: 8px; color: var(--ink); background: var(--paper); font: inherit; font-weight: 700; cursor: pointer; touch-action: manipulation; }
button:active { transform: translateY(1px); }
button:focus-visible, input:focus-visible { outline: 3px solid #e3823f; outline-offset: 2px; }
.primary { border-color: transparent; background: var(--button); color: var(--on-button); }
#cover { height: 100%; overflow-y: auto; padding: max(18px,env(safe-area-inset-top)) max(20px,env(safe-area-inset-right)) max(18px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left)); }
#box { min-height: 100%; max-width: 540px; margin: auto; display: flex; flex-direction: column; justify-content: center; }
.lid { border-block: 2px solid var(--ink); margin: 3px 0 14px; padding: clamp(13px,3vh,26px) 0 9px; }
h1, h2, p { margin: 0; }
h1, h2, .wordmark { font-family: Rockwell, "Iowan Old Style", Georgia, serif; }
h1 { font-size: clamp(53px,15vw,84px); letter-spacing: -.075em; line-height: .95; }
h1 span { color: var(--red); }
.lid p { margin-top: 7px; font-size: 14px; }
#art { display: block; width: 100%; height: clamp(145px,33vh,295px); }
#intro { font-size: clamp(16px,4.1vw,19px); max-width: 32em; }
#message { margin: 10px 0 0; color: var(--red); font-weight: 600; overflow-wrap: anywhere; }
#actions { display: grid; gap: 9px; margin: 17px 0 0; }
#actions button { min-height: 49px; }
#game { height: 100%; display: grid; grid-template-rows: auto minmax(0,1fr) auto; }
header, footer { background: var(--paper); padding-inline: max(14px,env(safe-area-inset-left)) max(14px,env(safe-area-inset-right)); }
header { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding-top: max(5px,env(safe-area-inset-top)); padding-bottom: 5px; border-bottom: 1px solid var(--rule); }
.wordmark { font-weight: 800; letter-spacing: -.06em; font-size: 25px; }
#stage { position: relative; overflow: hidden; isolation: isolate; background: var(--field); touch-action: none; }
#stage video, #view { position: absolute; width: 100%; height: 100%; inset: 0; display: block; }
#stage video { object-fit: cover; }
#cursor { position: absolute; top: 0; left: 0; margin: -9px; width: 18px; height: 18px; border: 2px solid white; border-radius: 100%; box-shadow: 0 0 0 2px #23403c; pointer-events: none; }
#cursor.closed { background: #edb54d; }
footer { position: relative; border-top: 1px solid var(--rule); padding-top: 9px; padding-bottom: max(10px,env(safe-area-inset-bottom)); }
#mode { color: var(--red); font-size: 12px; letter-spacing: .09em; text-transform: uppercase; font-weight: 800; }
#hint { min-height: 4.2em; margin: 2px 0 6px; font-size: 15px; }
#tiltRow { position: absolute; bottom: calc(100% + 8px); left: 12px; right: 12px; max-width: 380px; margin: auto; padding-inline: 12px; display: flex; align-items: center; gap: 10px; font-weight: 600; border-radius: 8px; border: 1px solid var(--rule); background: var(--paper); }
#tilt { flex: 1; min-width: 0; min-height: 44px; accent-color: var(--button); }
.tools { display: flex; gap: 8px; }
.tools button { flex: 1; }
@media (orientation: landscape) and (max-height: 520px) {
  #box { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; max-width: 880px; align-content: center; align-items: center; }
  .lid { grid-row: span 3; margin: 0; } h1 { font-size: 46px; } #art { height: 120px; }
  #game { grid-template: auto minmax(0,1fr) / minmax(0,1fr) minmax(205px,32%); }
  header { grid-column: 1 / -1; } footer { overflow-y: auto; border-left: 1px solid var(--rule); }
  #tiltRow { position: static; padding: 0; border: 0; }
}
</style>
</head>
<body>
<main id="cover"><div id="box">
  <div class="lid"><h1>Block <span>World</span></h1><p>A wooden building set for your tabletop</p><canvas id="art" width="720" height="410" aria-hidden="true"></canvas></div>
  <p id="intro">Mount your phone above a table. Pinch a block, carry it, and open your fingers to stack it.</p>
  <p id="message" role="status" hidden></p>
  <div id="actions"><button id="start" class="primary">Build with my hands</button><button id="touch">Play by touch</button><button id="cancel" hidden>Cancel</button></div>
</div></main>
<main id="game" hidden>
  <header><span class="wordmark">Block World</span><button id="end">Close set</button></header>
  <div id="stage"><video id="feed" autoplay muted playsinline hidden></video><canvas id="view" aria-label="Building table"></canvas><div id="cursor" hidden></div></div>
  <footer>
    <p id="mode"></p><p id="hint" role="status"></p>
    <label id="tiltRow">Table angle <input id="tilt" type="range" min="20" max="89" value="52"></label>
    <div class="tools"><button id="playVideo" class="primary" hidden>Start video</button><button class="primary" id="lock">Lock surface</button><button id="align" hidden>Align table</button></div>
  </footer>
</main>
<script>
(() => {
'use strict';
const el = id => document.getElementById(id);
const video = el('feed'), stage = el('stage'), cursor = el('cursor');
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const say = (id, text) => { if(el(id).textContent !== text) el(id).textContent = text; };
window.charmiq?.page?.setTopColor({ light: '#f6eddb', dark: '#243d37' });

// draw the box illustration before either browser library is needed
function paintLid() {
  const ctx = el('art').getContext('2d');
  ctx.clearRect(0, 0, 720, 410);
  ctx.save();
  ctx.translate(8, 12);
  const sun = ctx.createRadialGradient(392, 200, 16, 392, 200, 224);
  sun.addColorStop(0, 'rgba(228,181,102,.22)'); sun.addColorStop(1, 'rgba(228,181,102,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, 720, 380);
  ctx.fillStyle = 'rgba(65,55,29,.14)';
  ctx.beginPath(); ctx.ellipse(359, 314, 254, 32, -.06, 0, 2*Math.PI); ctx.fill();
  const paints = {
    brick: ['#b54e35','#d37355','#8b3929'], pine: ['#dfab6d','#f0c38b','#b78450'],
    green: ['#51877b','#75a498','#38665d'], ochre: ['#dfae4d','#edc66d','#b88736'],
    blue: ['#577d91','#83a3ad','#3f6274']
  };
  function block(x, y, w, h, kind, color, depth=22) {
    ctx.save(); ctx.translate(x, y);
    const [front, top, side] = paints[color], dx = depth, dy = -depth*.60;
    const polygon = (points, fill) => {
      ctx.beginPath(); ctx.moveTo(...points[0]); points.slice(1).forEach(p => ctx.lineTo(...p)); ctx.closePath(); ctx.fillStyle=fill; ctx.fill();
    };
    const crest = kind === 'roof' ? [[0,h],[w*.5,0],[w,h]] : [[0,0],[w,0],[w,h],[0,h]];
    if(kind === 'roof') {
      polygon([[0,h],[w*.5,0],[w*.5+dx,dy],[dx,h+dy]],top);
      polygon([[w*.5,0],[w*.5+dx,dy],[w+dx,h+dy],[w,h]],side);
    } else {
      polygon([[0,0],[dx,dy],[w+dx,dy],[w,0]],top);
      polygon([[w,0],[w+dx,dy],[w+dx,h+dy],[w,h]],side);
    }
    ctx.beginPath(); ctx.moveTo(...crest[0]); (kind === 'arch' ? crest.slice(1,-1) : crest.slice(1)).forEach(p=>ctx.lineTo(...p));
    if(kind === 'arch') {
      ctx.lineTo(w*.74,h); ctx.lineTo(w*.74,h*.68); ctx.arc(w*.5,h*.68,w*.24,0,Math.PI,true); ctx.lineTo(w*.26,h);
    } /* else -- the face is solid */
    ctx.closePath(); ctx.fillStyle=front; ctx.fill(); ctx.clip();
    for(let i=0; i<17; i++) {
      const yy = h*(i+.2)/17;
      ctx.beginPath(); ctx.moveTo(-2,yy); ctx.bezierCurveTo(w*.28, yy+6*Math.sin(i), w*.72, yy-5, w+2, yy+1);
      ctx.strokeStyle = i%3 ? 'rgba(69,43,25,.095)' : 'rgba(255,239,194,.23)'; ctx.lineWidth=1.2; ctx.stroke();
    }
    ctx.restore();
  }
  block(118,230,71,76,'box','ochre'); block(118,163,71,67,'box','green'); block(111,112,85,51,'roof','brick');
  block(209,223,155,94,'arch','green',30); block(201,196,171,27,'box','pine',30);
  block(229,144,49,52,'box','blue'); block(292,144,49,52,'box','ochre');
  block(215,83,141,61,'roof','brick',26);
  block(388,227,71,76,'box','brick'); block(388,155,71,72,'box','pine'); block(379,105,89,50,'roof','blue');
  block(482,277,70,49,'roof','ochre',24); block(151,305,48,44,'box','blue',20);
  ctx.restore();
}
paintLid();

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
const VISION = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const BOARD = 8;
let generation = 0, phase = 'cover', input = 'touch', world, stream, tracker, frame = 0;
let lastVideo = -1, lastInference = -Infinity, interval = 50, seen = -Infinity, wasPinched = false, armed = false, lastAim;
const fingers = new Map();
let touchOwner, push, playback;
const pose = { x: 0, y: 0, zoom: 1, yaw: -.08, tilt: 52 };

function message(text) {
  say('message', text); el('message').hidden = !text;
}
function idleButtons(loading) {
  el('start').hidden = loading; el('touch').hidden = loading; el('cancel').hidden = !loading;
}
function clearHand() {
  cursor.hidden = true; wasPinched = false; armed = false; lastAim = undefined; push = undefined;
}
function closeSet(text = '') {
  generation++; cancelAnimationFrame(frame); phase = 'cover';
  playback?.reject(new Error('Set closed.')); playback=undefined; el('playVideo').hidden=true;
  if(stream) stream.getTracks().forEach(track => track.stop());
  stream = undefined; video.pause(); video.srcObject = null; video.hidden = true;
  tracker?.close(); tracker = undefined;
  world?.dispose(); world = undefined;
  fingers.clear(); touchOwner = undefined; clearHand();
  el('game').hidden = true; el('cover').hidden = false; idleButtons(false); message(text);
}
function cameraFailure(error) {
  if((error.name === 'SecurityError') || ((self.origin === 'null') && (window.parent !== window))) return 'This frame cannot open the camera. Play by touch here. For hands, use the Safari phone preview described below the app in its document.';
  if((error.name === 'NotAllowedError') || (error.name === 'PermissionDeniedError')) return 'Camera access was declined. Allow the camera in the site settings and try again, or play by touch.';
  if(error.name === 'NotFoundError') return 'No camera was found. Connect a camera and try again, or play by touch.';
  return 'The camera could not start. ' + error.message + ' Try again or play by touch.';
}
async function start(kind) {
  closeSet(); const ticket = generation; input = kind; phase = 'loading'; idleButtons(true);
  let step = 'table';
  try {
    if(input === 'hand') {
      step = 'camera'; message('Opening the rear camera…');
      if(!navigator.mediaDevices?.getUserMedia) throw new Error('Camera capture needs a secure HTTPS page.');
      const media = await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:{ideal:'environment'}, width:{ideal:1280}, height:{ideal:720}}});
      if(ticket !== generation) { media.getTracks().forEach(track => track.stop()); return; }
      stream = media; video.muted = true; video.playsInline = true; video.srcObject = media; video.hidden = false;
      media.getVideoTracks()[0].addEventListener('ended', () => { if(ticket === generation) closeSet('Camera disconnected. Reconnect it and open the set again.'); });
      media.getVideoTracks()[0].addEventListener('mute', () => { if(ticket === generation) closeSet('Camera paused. Return to the table and open the set again.'); });
      // keep the inline video visible while Safari starts playback
      el('cover').hidden = true; el('game').hidden = false;
      el('tiltRow').hidden = true; el('lock').hidden = true; el('align').hidden = true;
      say('mode','Camera on'); say('hint','Loading the blocks and hand tracker…');
      step = 'video';
      try { await video.play(); }
      catch(error) {
        if(ticket !== generation) return;
        if(error.name !== 'NotAllowedError') throw error;
        say('hint','Tap Start video to see the camera picture.'); el('playVideo').hidden=false;
        await new Promise((resolve,reject)=>{ playback={resolve,reject}; });
      }
      if(ticket !== generation) return;
    } else { message('Opening the block set…'); }
    step = 'table';
    const T = await import(THREE_URL);
    if(ticket !== generation) return;
    if(input === 'hand') {
      step = 'hands';
      const {FilesetResolver, HandLandmarker} = await import(VISION + '/vision_bundle.mjs');
      if(ticket !== generation) return;
      const files = await FilesetResolver.forVisionTasks(VISION + '/wasm');
      if(ticket !== generation) return;
      const open = delegate => HandLandmarker.createFromOptions(files, {baseOptions:{modelAssetPath:MODEL, delegate}, runningMode:'VIDEO', numHands:1});
      let detector;
      try { detector = await open('GPU'); }
      catch(error) { if(ticket !== generation) return; detector = await open('CPU'); }
      if(ticket !== generation) { detector.close(); return; }
      tracker = detector;
    } /* else -- touch uses the same table without loading the camera model */
    step = 'table'; el('cover').hidden = true; el('game').hidden = false;
    Object.assign(pose, {x:0,y:0,zoom:1,yaw:-.08,tilt:52}); el('tilt').value = pose.tilt;
    world = makeWorld(T);
    lastVideo = -1; lastInference = -Infinity; seen = -Infinity; interval = 50;
    setPhase(input === 'touch' ? 'play' : 'align'); frame = requestAnimationFrame(tick);
  } catch(error) {
    if(ticket !== generation) return;
    const failure = step === 'video' ? 'Camera permission was granted, but video playback stopped. '+error.message+' Open the set to try again.' :
      'Could not load ' + (step === 'hands' ? 'hand tracking' : 'the block set') + '. ' + error.message + ' Check the connection and try again.';
    closeSet(step === 'camera' ? cameraFailure(error) : failure);
  }
}

function makeWorld(T) {
  const canvas = el('view');
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(46,1,.1,120);
  const ray = new T.Raycaster(), pointer = new T.Vector2(), table = new T.Plane(new T.Vector3(0,1,0), 0);
  const pieces = [], owned = new Set();
  const own = resource => { owned.add(resource); return resource; };
  scene.add(new T.HemisphereLight(0xfff3d5,0xb39d87,2.25));
  const lamp = new T.DirectionalLight(0xffecc8,2.4);
  lamp.position.set(-5,10,5); lamp.castShadow = true; lamp.shadow.mapSize.set(512,512);
  Object.assign(lamp.shadow.camera,{left:-7,right:7,top:7,bottom:-7,far:30});
  lamp.shadow.normalBias=.018; scene.add(lamp);
  const ground = new T.Mesh(own(new T.PlaneGeometry(180,180)), own(input === 'hand'
    ? new T.ShadowMaterial({opacity:.24}) : new T.MeshStandardMaterial({color:0xbda98d,roughness:1})));
  ground.rotation.x = -Math.PI/2; ground.position.y = input==='touch' ? -.24 : 0; ground.receiveShadow = true; scene.add(ground);
  const grid = new T.GridHelper(BOARD,16,0x366258,0x657b68);
  own(grid.geometry); own(grid.material); grid.position.y = .012; grid.material.transparent = true; scene.add(grid);

  // vary the grain along a turned or sawn piece using one small shared texture
  const grain = document.createElement('canvas'); grain.width = 128; grain.height = 128;
  const g = grain.getContext('2d'); g.fillStyle='#fff8eb'; g.fillRect(0,0,128,128);
  for(let i=0;i<52;i++) {
    const y = (i*47)%128;
    g.beginPath(); g.moveTo(-2,y); g.bezierCurveTo(29,y+4*Math.sin(i),90,y-4*Math.cos(i*2),130,y);
    g.strokeStyle = i%4 ? 'rgba(107,66,25,.09)' : 'rgba(107,66,25,.17)'; g.lineWidth = .7; g.stroke();
  }
  const wood = own(new T.CanvasTexture(grain)); wood.colorSpace = T.SRGBColorSpace;
  wood.wrapS = wood.wrapT = T.RepeatWrapping;
  if(input==='touch') {
    const rim=new T.Mesh(own(new T.BoxGeometry(BOARD+.22,.21,BOARD+.22)),own(new T.MeshStandardMaterial({color:0x9d754c,map:wood})));
    rim.position.y=-.12; rim.receiveShadow=true; rim.castShadow=true; scene.add(rim);
    const mat=new T.Mesh(own(new T.PlaneGeometry(BOARD,BOARD)),own(new T.MeshStandardMaterial({color:0x53786e,roughness:1})));
    mat.rotation.x=-Math.PI/2; mat.receiveShadow=true; scene.add(mat);
    grid.material.vertexColors=false; grid.material.color.setHex(0xe1debc);
  } /* else -- only shadows and the alignment grid go over the real table */
  const paint = {red:0xcb6349, green:0x659b86, blue:0x658bab, gold:0xf0bc57, birch:0xe6b97f};
  const group = new T.Group(); scene.add(group);

  function add(name, shape, color, x, z, w, h, d) {
    let geometry;
    if(shape === 'round') {
      geometry = new T.CylinderGeometry(w/2,w/2,h,24); geometry.translate(0,h/2,0);
    } else {
      const face = new T.Shape();
      face.moveTo(-w/2,0);
      if(shape === 'roof') { face.lineTo(0,h); face.lineTo(w/2,0); }
      else {
        face.lineTo(-w/2,h); face.lineTo(w/2,h); face.lineTo(w/2,0);
        if(shape === 'arch') {
          const radius = .30*w, spring = h*.38;
          face.lineTo(radius,0); face.lineTo(radius,spring);
          face.absarc(0,spring,radius,0,Math.PI,false); face.lineTo(-radius,0);
        } /* else -- the timber has a solid rectangular face */
      }
      face.closePath();
      geometry = new T.ExtrudeGeometry(face,{depth:d-.05, bevelEnabled:true, bevelThickness:.025, bevelSize:.025, bevelSegments:1, curveSegments:12});
      geometry.translate(0,.025,-(d-.05)/2);
      geometry.computeBoundingBox();
      // the bevel belongs inside the dimensions used to meet the next piece
      const box = geometry.boundingBox;
      geometry.scale(w/(box.max.x-box.min.x),h/(box.max.y-box.min.y),1);
    }
    const material = own(new T.MeshStandardMaterial({color:paint[color], map:wood, roughness:.77}));
    const mesh = new T.Mesh(own(geometry),material);
    mesh.position.set(x,0,z); mesh.castShadow = true; mesh.receiveShadow = true;
    const piece = {name,shape,mesh,w,h,d,x,y:0,z};
    mesh.userData.piece = piece; group.add(mesh); pieces.push(piece);
  }
  add('Birch arch','arch','birch',-1.7,-2,1.9,1.25,.85);
  add('Red roof','roof','red',1.15,-2,1.8,1,.85);
  add('Blue cube','box','blue',-2.15,0,.95,.95,.95);
  add('Honey column','round','gold',0,-.5,.9,1.2,.9);
  add('Fern cube','box','green',2.15,0,.95,.95,.95);
  add('Red cube','box','red',-2.15,2,.95,.95,.95);
  add('Birch beam','box','birch',0,2,1.95,.48,.85);
  add('Blue column','round','blue',2.15,2,.9,1.2,.9);

  // mark the exact resting footprint while the piece hovers over it
  const outline = new T.LineLoop(own(new T.BufferGeometry().setFromPoints([
    new T.Vector3(-.5,0,-.5),new T.Vector3(.5,0,-.5),new T.Vector3(.5,0,.5),new T.Vector3(-.5,0,.5)
  ])),own(new T.LineBasicMaterial({color:0x174f42, depthTest:false})));
  outline.visible=false; outline.renderOrder=2; scene.add(outline);
  let held, target, lit, width=0, height=0, videoRatio=0;
  function project() {
    width=stage.clientWidth; height=stage.clientHeight;
    if(!width || !height) return;
    videoRatio = video.videoWidth && video.videoHeight ? video.videoWidth/video.videoHeight : 0;
    renderer.setSize(width,height,false);
    const aspect=width/height, tilt=pose.tilt*Math.PI/180, yaw=pose.yaw;
    // browsers expose frame dimensions but not the calibrated lens FOV. The
    // person sets the tabletop scale and pitch against the camera picture
    const source = input === 'hand' && videoRatio ? videoRatio : aspect;
    const tangent = Math.tan(46*Math.PI/360)/Math.min(1,source) * Math.min(1,source/aspect);
    camera.fov = Math.atan(tangent)*360/Math.PI; camera.aspect = aspect;
    const distance = Math.max(5.6/tangent,5.2/(tangent*aspect))/pose.zoom;
    camera.position.set(distance*Math.cos(tilt)*Math.sin(yaw),distance*Math.sin(tilt),distance*Math.cos(tilt)*Math.cos(yaw));
    camera.lookAt(0,0,0);
    camera.setViewOffset(width,height,-pose.x*width,-pose.y*height,width,height);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  function cast(x,y) {
    pointer.set(x*2-1,1-y*2); ray.setFromCamera(pointer,camera);
    scene.updateMatrixWorld(true);
  }
  function hit() {
    return ray.intersectObjects(group.children,false).find(result => result.object.userData.piece !== held);
  }
  function onTable() { return ray.ray.intersectPlane(table,new T.Vector3()); }
  function light(piece) {
    if(lit === piece) return;
    if(lit) lit.mesh.material.emissive.setHex(0);
    lit=piece;
    if(lit) lit.mesh.material.emissive.setHex(0x483821);
  }
  const overlap = (a,x,z,b) => Math.abs(x-b.x) < (a.w+b.w)/2-.025 && Math.abs(z-b.z) < (a.d+b.d)/2-.025;
  const loaded = piece => pieces.some(p => p !== piece && Math.abs(p.y-piece.y-piece.h)<.02 && overlap(piece,piece.x,piece.z,p));
  function begin(x,y) {
    cast(x,y); const piece=hit()?.object.userData.piece;
    if(!piece) return false;
    if(loaded(piece)) { say('hint','Lift the block on top first.'); return false; }
    held=piece; light(held); target={x:held.x,y:held.y,z:held.z};
    say('hint','Carry the '+piece.name.toLowerCase()+' to its new place.'); return true;
  }
  function destination(piece, x, y, z) {
    if((Math.abs(x)+piece.w/2 > BOARD/2+.001) || (Math.abs(z)+piece.d/2 > BOARD/2+.001)) return;
    if(pieces.some(p => p!==piece && y<p.y+p.h-.025 && y+piece.h>p.y+.025 && overlap(piece,x,z,p))) return;
    return {x,y,z};
  }
  function move(x,y) {
    if(!held) return;
    cast(x,y); const result=hit(), support=result?.object.userData.piece, spot=onTable();
    let next;
    if(support) {
      // centering a piece on a flat top makes a stack possible with a single hand
      if(support.shape !== 'roof') next=destination(held,support.x,support.y+support.h,support.z);
    } else if(spot) {
      next=destination(held,Math.round(spot.x*4)/4,0,Math.round(spot.z*4)/4);
    }
    target=next; outline.visible=!!next;
    if(next) {
      outline.position.set(next.x,next.y+.025,next.z); outline.scale.set(held.w,1,held.d);
      say('hint', (input==='hand' ? 'Open your fingers' : 'Lift your finger') + (support ? ' to stack on the '+support.name.toLowerCase()+'.' : ' to place the '+held.name.toLowerCase()+'.'));
    } else {
      say('hint','Aim at open table space or a flat block top.');
    }
  }
  function release(commit) {
    if(!held) return;
    const piece=held, placed=commit && target;
    if(placed) Object.assign(piece,target);
    piece.mesh.position.set(piece.x,piece.y,piece.z); held=target=undefined; outline.visible=false; light(undefined);
    say('hint',placed ? piece.name+' set down. Pick another block.' : piece.name+' returned to its place.');
  }
  function hover(x,y,pointing) {
    cast(x,y); const piece=hit()?.object.userData.piece;
    light(piece);
    const point = onTable();
    if(pointing && point && push && Math.hypot(point.x-push.x,point.z-push.z)>.55) {
      const p=push.piece, dx=point.x-push.x, dz=point.z-push.z;
      const next=destination(p,p.x+Math.round(dx*2)/2,0,p.z+Math.round(dz*2)/2);
      if(next) { Object.assign(p,next); p.mesh.position.set(p.x,0,p.z); }
      push=undefined;
    } else if(!pointing) { push=undefined; }
    else if(!push && piece && point && piece.y===0 && !loaded(piece)) { push={piece,x:point.x,z:point.z}; }
    say('hint',piece ? (loaded(piece) ? 'Lift the block on top first.' : piece.name+' · Pinch to pick up.') : 'Point at a block and pinch to pick it up.');
  }
  function showPhase() {
    const align=phase==='align'; group.visible=!align; grid.visible=align || input==='touch';
    grid.material.opacity=align ? .82 : .17; project();
  }
  function draw(dt) {
    const ratio=video.videoHeight ? video.videoWidth/video.videoHeight : 0;
    if(width!==stage.clientWidth || height!==stage.clientHeight || ratio!==videoRatio) project();
    if(held && target) {
      const p=held.mesh.position, t=1-Math.exp(-20*dt);
      p.x+=(target.x-p.x)*t; p.y+=(target.y+.38-p.y)*t; p.z+=(target.z-p.z)*t;
    } /* else -- resting pieces keep their exact stack positions */
    renderer.render(scene,camera);
  }
  function lost(event) { event.preventDefault(); closeSet('The graphics session was interrupted. Open the set again.'); }
  canvas.addEventListener('webglcontextlost',lost);
  project();
  return {begin,move,release,hover,light,project,showPhase,draw, holding:()=>!!held, dispose() {
    canvas.removeEventListener('webglcontextlost',lost);
    owned.forEach(resource => resource.dispose()); lamp.shadow.dispose(); renderer.dispose(); renderer.forceContextLoss();
    canvas.replaceWith(canvas.cloneNode(false));
  }};
}

function setPhase(next) {
  world.release(false); clearHand(); fingers.clear(); touchOwner=undefined; phase=next;
  const align=next==='align';
  el('tiltRow').hidden=!align; el('lock').hidden=!align; el('align').hidden=align;
  say('mode',align ? 'Align your table' : input==='hand' ? 'Hand building' : 'Touch building');
  say('hint',align ? 'Drag the grid onto the table. Pinch to size it, twist to turn it, then match the table angle.' :
    input==='hand' ? 'Show one open hand over the table, then pinch a block.' : 'Drag a block onto the table or another block. Lift your finger to place it.');
  world.showPhase();
}
function handFrame(marks,now) {
  if(!marks) {
    if(now-seen>320) {
      world.release(false); world.light(undefined); clearHand();
      say('hint','Show one open hand over the table to pick up a block.');
    } /* else -- keep the grip through a brief gap in detection */
    return;
  } /* else -- one visible hand drives the table */
  seen=now;
  const vw=video.videoWidth, vh=video.videoHeight, sw=stage.clientWidth, sh=stage.clientHeight;
  if(!vw || !vh || !sw || !sh) return;
  const scale=Math.max(sw/vw,sh/vh);
  const tip=marks[8];
  const x=(tip.x*vw*scale-(vw*scale-sw)/2)/sw, y=(tip.y*vh*scale-(vh*scale-sh)/2)/sh;
  const distance = (a,b) => Math.hypot((marks[a].x-marks[b].x)*vw,(marks[a].y-marks[b].y)*vh);
  const ratio=distance(4,8)/Math.max(1,distance(5,17));
  const closed=wasPinched ? ratio<.53 : ratio<.32;
  if(!closed) armed=true;
  const aim=lastAim ? {x:lastAim.x+.7*(x-lastAim.x), y:lastAim.y+.7*(y-lastAim.y)} : {x,y};
  lastAim=aim; cursor.hidden=false; cursor.classList.toggle('closed',closed);
  cursor.style.transform='translate('+aim.x*sw+'px,'+aim.y*sh+'px)';
  if(aim.x<0 || aim.x>1 || aim.y<0 || aim.y>1) {
    world.release(false); world.light(undefined); clearHand(); return;
  } /* else -- the fingertip is inside the displayed crop */
  if(closed && !wasPinched && armed) { push=undefined; world.begin(aim.x,aim.y); }
  if(wasPinched && !closed && world.holding()) {
    world.release(true);
  } else if(world.holding()) {
    world.move(aim.x,aim.y);
  } else if(!closed) {
    const pointing=distance(8,0)>distance(6,0)*1.16 && distance(12,0)<distance(10,0) && distance(16,0)<distance(14,0);
    world.hover(aim.x,aim.y,pointing);
  }
  wasPinched=closed;
}
let lastPaint=0;
function tick(now) {
  if(!world) return;
  if((phase==='play') && tracker && (now-lastInference>=interval) && video.readyState>=2 && video.currentTime!==lastVideo) {
    lastInference=now; lastVideo=video.currentTime;
    try {
      const result=tracker.detectForVideo(video,now);
      // leave rendering time between synchronous inferences on a warm phone
      interval=clamp((performance.now()-now)*2.4,1000/30,150);
      handFrame(result.landmarks[0],now);
    } catch(error) { closeSet('Hand tracking stopped. '+error.message+' Try again or play by touch.'); return; }
  } /* else -- render between decoded camera frames */
  world.draw(clamp((now-lastPaint)/1000,0,.08)); lastPaint=now; frame=requestAnimationFrame(tick);
}
function at(event) {
  const r=stage.getBoundingClientRect();
  return {x:(event.clientX-r.left)/r.width, y:(event.clientY-r.top)/r.height};
}
function pair() {
  const [a,b]=fingers.values();
  if(!b) return {x:a.x,y:a.y};
  const dx=(b.x-a.x)*stage.clientWidth, dy=(b.y-a.y)*stage.clientHeight;
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(dx,dy),angle:Math.atan2(dy,dx)};
}
stage.addEventListener('pointerdown',event => {
  if(!world || event.button!==0 || fingers.size>=2) return;
  const p=at(event);
  if(phase==='play') {
    if(input!=='touch' || touchOwner!==undefined || !world.begin(p.x,p.y)) return;
    touchOwner=event.pointerId;
  } /* else -- alignment accepts one or two fingers */
  stage.setPointerCapture(event.pointerId); fingers.set(event.pointerId,p);
});
stage.addEventListener('pointermove',event => {
  if(!fingers.has(event.pointerId)) return;
  const before=pair(), p=at(event); fingers.set(event.pointerId,p);
  if(phase==='align') {
    const after=pair(); pose.x=clamp(pose.x+after.x-before.x,-.45,.45); pose.y=clamp(pose.y+after.y-before.y,-.45,.45);
    if(before.d>2 && after.d>2) {
      pose.zoom=clamp(pose.zoom*after.d/before.d,.45,2.5);
      pose.yaw+=after.angle-before.angle;
    } /* else -- one finger pans the grid */
    world.project();
  } else if(touchOwner===event.pointerId) { world.move(p.x,p.y); }
});
function finishPointer(event) {
  if(!fingers.delete(event.pointerId)) return;
  if(touchOwner===event.pointerId) {
    const p=at(event);
    const inside=p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1;
    if(event.type==='pointerup' && inside) world.move(p.x,p.y);
    world.release(event.type==='pointerup' && inside); touchOwner=undefined;
  } /* else -- the pointer adjusted the grid */
}
stage.addEventListener('pointerup',finishPointer);
stage.addEventListener('pointercancel',finishPointer);
stage.addEventListener('lostpointercapture',finishPointer);
el('start').onclick=()=>start('hand'); el('touch').onclick=()=>start('touch');
el('end').onclick=el('cancel').onclick=()=>closeSet();
el('playVideo').onclick=()=>{
  const pending=playback;
  if(!pending) return;
  playback=undefined; el('playVideo').hidden=true; say('hint','Loading the blocks and hand tracker…');
  video.play().then(pending.resolve,pending.reject);
};
el('align').onclick=()=>setPhase('align'); el('lock').onclick=()=>setPhase('play');
el('tilt').oninput=()=>{ pose.tilt=Number(el('tilt').value); world?.project(); };
function leave() { if(phase!=='cover') closeSet('Set closed. Open it again when you are ready.'); }
document.addEventListener('visibilitychange',()=>{ if(document.hidden) leave(); });
window.addEventListener('pagehide',leave);
window.matchMedia('(orientation: portrait)').addEventListener('change',()=>{ if(input==='hand' && phase==='play') setPhase('align'); });
})();
</script>
</body>
</html>
    </app-source>
  </iframe-app>
</p>

## Build with your hands

1. Fix the phone in a holder above a flat, well-lit table. Leave room to reach in from the side. Tap **Build with my hands** and allow the rear camera.
2. Drag the grid into place. Use two fingers to resize and turn it, and **Table angle** to match the perspective. Tap **Lock surface**. If the mount moves, tap **Align table** again.
3. Show one open hand. Aim your index fingertip at a block, pinch thumb and finger together, and move over an open spot or a flat block top. The outline shows where the block will land. Open your fingers to set it down. To nudge a loose block across the table, point with your other fingers curled and slide sideways.
4. Build from the bottom up. Arches, columns, beams and cubes can support another piece. Roofs cap a stack. Lift the top piece first to take a stack apart.

**Play by touch** opens the same wooden set. Drag and release to build. The set starts fresh when you close or leave it. Camera images and hand positions are processed on the device. The first session downloads the 3D library and hand mode also downloads the tracker and model.

### Camera on a phone

CharmIQ's current inline frame can refuse live camera capture. **Play by touch** works in that frame. To try real hand tracking, open this same document through the local HTTPS phone preview. From the Platform's `packages/cloud-functions` directory:

```sh
npm run serve-app:lan-https -- ../../../charmiq-apps/mobile/block-world/README.md
```

Open the printed HTTPS address in Safari on the same network, with the local development certificate trusted on the phone.
