import * as T from './vendor/model-three.js';
import {
  faces,
  edges,
  atlasWidth,
  atlasHeight,
  tile,
  cube,
  meshData,
  texel,
} from './model-mesh.js';
import { DEFAULT, paletteMenu } from './kit/palette.js';
import { fingerDraws } from './kit/settings.js';

const allCorners = [0, 1, 2, 3, 4, 5, 6, 7];
const sessions = new WeakMap();
export function modelDesk(main, doc, notice) {
  let palette = doc.palette || DEFAULT;
  main.innerHTML =
    '<div class="mm-tools"><button class="mm-add">+ Cube</button><label>Select <select class="mm-mode"><option>Object</option><option>Vertex</option><option>Edge</option><option>Face</option><option>Paint</option></select></label><label>Tool <select class="mm-tool"><option value="translate">Move</option><option value="rotate">Rotate</option><option value="scale">Scale</option></select></label><label>View <select class="mm-view"><option>Orbit</option><option>Top</option><option>Front</option><option>Side</option></select></label><button class="mm-pan" aria-pressed="false">Pan</button><button class="mm-minus" aria-label="Zoom out">−</button><button class="mm-plus" aria-label="Zoom in">+</button><button class="mm-fit">Frame model</button></div><div class="mm-layout"><div class="mm-stage"></div><section class="mm-side"><h3>Grid</h3><label>Subdivisions per metre<select class="mm-div"><option>1</option><option>10</option><option>16</option></select></label><label><input class="mm-snap" type="checkbox" checked> Snap movement</label><label>Rotation increment<select class="mm-angle"><option>5</option><option selected>15</option><option>45</option><option>90</option></select></label><p class="mm-count"></p><p class="mm-selection"></p><button class="mm-clear">Deselect</button><button class="mm-delete">Delete cube</button><h3>UV layout</h3><canvas class="mm-uv" width="96" height="64" aria-label="Selected cube texture atlas"></canvas><div class="mm-swatches swatches"></div></section></div>';
  const q = s => main.querySelector(s),
    stage = q('.mm-stage'),
    mode = q('.mm-mode'),
    tool = q('.mm-tool'),
    view = q('.mm-view'),
    div = q('.mm-div'),
    snap = q('.mm-snap'),
    angle = q('.mm-angle');
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  stage.append(canvas);
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '3D modelling viewport');
  const scene = new T.Scene(),
    model = new T.Group(),
    overlay = new T.Group(),
    pivot = new T.Object3D();
  const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.01, 10000);
  camera.position.set(3, 2.5, 4);
  const gizmo = new T.TransformControls(camera, canvas),
    orbit = new T.OrbitControls(camera, canvas);
  scene.add(model, overlay, pivot, gizmo.getHelper());
  orbit.target.set(0, 0.5, 0);
  orbit.update();
  gizmo.setSize(0.68);
  scene.add(new T.HemisphereLight(0xffffff, 0xb4aec2, 2.2));
  const sun = new T.DirectionalLight(0xffffff, 2);
  sun.position.set(3, 6, 4);
  scene.add(sun);
  let selected = doc.parts.length ? 0 : -1,
    component = [],
    faceIndex = -1,
    colour = 0,
    pan = false,
    drag = null,
    stroke = null,
    down = null,
    gizmoUsed = false,
    grid,
    minor;
  const history = sessions.get(doc) || { undo: [], redo: [] };
  sessions.set(doc, history);
  function dirty() {
    doc.dirty = true;
  }
  function remember(before) {
    history.undo.push(before);
    if (history.undo.length > 32) history.undo.shift();
    history.redo.length = 0;
    dirty();
    buttons();
  }
  function buttons() {} // the app bar reads canUndo and canRedo
  function draw() {
    renderer.render(scene, camera);
  }
  function release(obj) {
    obj.geometry?.dispose();
    obj.material?.map?.dispose();
    obj.material?.dispose();
  }
  function clear(group) {
    for (const obj of [...group.children]) {
      group.remove(obj);
      release(obj);
    }
  }
  function geometry(part) {
    const g = new T.BufferGeometry(),
      data = meshData(part);
    g.setAttribute('position', new T.Float32BufferAttribute(data.positions, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(data.uvs, 2));
    g.computeVertexNormals();
    return g;
  }
  function build() {
    clear(model);
    for (const part of doc.parts) {
      const img = document.createElement('canvas');
      img.width = atlasWidth;
      img.height = atlasHeight;
      const ctx = img.getContext('2d');
      ctx.fillStyle = '#c0cbdc';
      ctx.fillRect(0, 0, img.width, img.height);
      for (const [id, c] of Object.entries(part.pixels)) {
        ctx.fillStyle = palette[c];
        ctx.fillRect(id % atlasWidth, Math.floor(id / atlasWidth), 1, 1);
      }
      const tex = new T.CanvasTexture(img);
      tex.magFilter = tex.minFilter = T.NearestFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = T.SRGBColorSpace;
      model.add(
        new T.Mesh(
          geometry(part),
          new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide, roughness: 1 }),
        ),
      );
    }
  }
  function uv() {
    const cv = q('.mm-uv'),
      ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (selected < 0) return;
    ctx.drawImage(model.children[selected].material.map.image, 0, 0);
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = i === faceIndex ? '#ffcc44' : '#687788';
      ctx.lineWidth = 1;
      ctx.strokeRect((i % 3) * tile + 0.5, Math.floor(i / 3) * tile + 0.5, tile - 1, tile - 1);
    }
  }
  function line(points, color) {
    const g = new T.BufferGeometry().setFromPoints(points);
    const o = new T.LineSegments(g, new T.LineBasicMaterial({ color, depthTest: false }));
    o.renderOrder = 2;
    overlay.add(o);
  }
  function highlight() {
    clear(overlay);
    if (selected < 0) return;
    const vertices = doc.parts[selected].vertices.map(p => new T.Vector3(...p));
    line(
      edges.flatMap(edge => edge.map(i => vertices[i])),
      0x688c9c,
    );
    if (mode.value === 'Vertex') {
      const points = new T.Points(
        new T.BufferGeometry().setFromPoints(vertices),
        new T.PointsMaterial({
          color: 0xc8f4fc,
          size: 7,
          sizeAttenuation: false,
          depthTest: false,
        }),
      );
      points.renderOrder = 3;
      overlay.add(points);
    }
    if (component.length === 1) {
      const dot = new T.Points(
        new T.BufferGeometry().setFromPoints([vertices[component[0]]]),
        new T.PointsMaterial({
          color: 0xffbe49,
          size: 11,
          sizeAttenuation: false,
          depthTest: false,
        }),
      );
      dot.renderOrder = 4;
      overlay.add(dot);
    } else if (component.length > 1 && component.length < 8) {
      const pairs = edges.filter(e => e.every(i => component.includes(i)));
      line(
        pairs.flatMap(e => e.map(i => vertices[i])),
        0xffc447,
      );
    }
  }
  function selection() {
    gizmo.detach();
    highlight();
    uv();
    tool.disabled = mode.value === 'Paint' || mode.value === 'Vertex';
    if (mode.value === 'Vertex') tool.value = 'translate';
    if (selected >= 0 && component.length && mode.value !== 'Paint' && !pan) {
      pivot.position.set(0, 0, 0);
      for (const i of component)
        pivot.position.add(new T.Vector3(...doc.parts[selected].vertices[i]));
      pivot.position.divideScalar(component.length);
      pivot.quaternion.identity();
      pivot.scale.setScalar(1);
      pivot.updateMatrixWorld();
      gizmo.setMode(tool.value);
      gizmo.attach(pivot);
    }
    q('.mm-count').textContent = doc.parts.length + ' cubes · ' + doc.parts.length * 6 + ' quads';
    q('.mm-selection').textContent =
      selected < 0
        ? 'No selection'
        : 'Cube ' +
          (selected + 1) +
          ' · ' +
          (component.length || mode.value === 'Paint'
            ? mode.value
            : 'select a ' + mode.value.toLowerCase());
    q('.mm-delete').disabled = selected < 0;
    q('.mm-clear').disabled = selected < 0;
    draw();
  }
  function grids() {
    for (const g of [grid, minor])
      if (g) {
        scene.remove(g);
        release(g);
      }
    grid = new T.GridHelper(16, 16, 0x71909c, 0x586773);
    minor = new T.GridHelper(16, 16 * Number(div.value), 0x495660, 0x38434b);
    minor.position.y = -0.002;
    scene.add(minor, grid);
    gizmo.setTranslationSnap(snap.checked ? 1 / Number(div.value) : null);
    gizmo.setRotationSnap((Number(angle.value) * Math.PI) / 180);
    draw();
  }
  div.value = String(doc.divisions);
  div.onchange = () => {
    doc.divisions = Number(div.value);
    dirty();
    grids();
  };
  snap.onchange = angle.onchange = grids;
  gizmo.addEventListener('change', draw);
  gizmo.addEventListener('mouseDown', () => {
    gizmoUsed = true;
    orbit.enabled = false;
    drag = {
      before: JSON.stringify(doc.parts),
      verts: doc.parts[selected].vertices.map(p => new T.Vector3(...p)),
      inverse: pivot.matrixWorld.clone().invert(),
    };
  });
  gizmo.addEventListener('objectChange', () => {
    if (!drag) return;
    pivot.updateMatrixWorld();
    const matrix = new T.Matrix4().multiplyMatrices(pivot.matrixWorld, drag.inverse);
    for (const i of component)
      doc.parts[selected].vertices[i] = drag.verts[i]
        .clone()
        .applyMatrix4(matrix)
        .toArray()
        .map(n => Math.round(n * 1e6) / 1e6);
    const mesh = model.children[selected];
    mesh.geometry.dispose();
    mesh.geometry = geometry(doc.parts[selected]);
    highlight();
    draw();
  });
  function finishDrag() {
    if (!drag) return;
    if (drag.before !== JSON.stringify(doc.parts)) remember(drag.before);
    drag = null;
    orbit.enabled = true;
    selection();
  }
  gizmo.addEventListener('mouseUp', finishDrag);
  orbit.addEventListener('change', draw);
  function resize() {
    const w = stage.clientWidth,
      h = stage.clientHeight;
    if (!w || !h) return;
    camera.left = (-2 * w) / h;
    camera.right = (2 * w) / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  function orient() {
    const dirs = { Orbit: [3, 2.5, 4], Top: [0, 1, 0.000001], Front: [0, 0, 1], Side: [1, 0, 0] };
    camera.up.set(0, 1, 0);
    camera.position
      .copy(orbit.target)
      .add(new T.Vector3(...dirs[view.value]).normalize().multiplyScalar(80));
    orbit.enableRotate = view.value === 'Orbit';
    orbit.update();
    draw();
  }
  function zoom(f) {
    camera.zoom = T.MathUtils.clamp(camera.zoom * f, 0.02, 60);
    camera.updateProjectionMatrix();
    draw();
  }
  view.onchange = orient;
  q('.mm-minus').onclick = () => zoom(0.8);
  q('.mm-plus').onclick = () => zoom(1.25);
  q('.mm-fit').onclick = () => {
    const box = new T.Box3().setFromObject(model),
      sphere = box.getBoundingSphere(new T.Sphere());
    orbit.target.copy(sphere.center);
    camera.zoom = Math.min(2, Math.min(2, camera.right) / (Math.max(0.5, sphere.radius) * 1.15));
    camera.updateProjectionMatrix();
    orient();
  };
  function nav() {
    orbit.mouseButtons.LEFT = pan || view.value !== 'Orbit' ? T.MOUSE.PAN : T.MOUSE.ROTATE;
    orbit.touches.ONE = pan || view.value !== 'Orbit' ? T.TOUCH.PAN : T.TOUCH.ROTATE;
    q('.mm-pan').setAttribute('aria-pressed', String(pan));
  }
  view.onchange = () => {
    orient();
    nav();
  };
  q('.mm-pan').onclick = () => {
    pan = !pan;
    nav();
    selection();
  };
  function resetSelection() {
    faceIndex = -1;
    component = mode.value === 'Object' && selected >= 0 ? allCorners : [];
    selection();
  }
  mode.onchange = resetSelection;
  tool.onchange = selection;
  q('.mm-clear').onclick = () => {
    selected = -1;
    resetSelection();
  };
  q('.mm-add').onclick = () => {
    const before = JSON.stringify(doc.parts);
    const right = doc.parts.reduce(
      (max, part) => Math.max(max, ...part.vertices.map(p => p[0])),
      -0.5,
    );
    const x = Math.ceil(right + 0.5);
    doc.parts.push(cube(x));
    selected = doc.parts.length - 1;
    mode.value = 'Object';
    remember(before);
    build();
    resetSelection();
    q('.mm-fit').click();
  };
  q('.mm-delete').onclick = () => {
    if (selected < 0) return;
    const before = JSON.stringify(doc.parts);
    doc.parts.splice(selected, 1);
    selected = -1;
    remember(before);
    build();
    resetSelection();
  };
  function restore(from, to) {
    if (!from.length) return;
    to.push(JSON.stringify(doc.parts));
    doc.parts = JSON.parse(from.pop());
    selected = -1;
    dirty();
    buttons();
    build();
    resetSelection();
  }
  function hit(e) {
    const r = canvas.getBoundingClientRect(),
      mouse = new T.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        1 - ((e.clientY - r.top) / r.height) * 2,
      );
    const ray = new T.Raycaster();
    ray.setFromCamera(mouse, camera);
    return ray.intersectObjects(model.children, false)[0];
  }
  function pick(e) {
    const h = hit(e);
    if (!h) {
      selected = -1;
      resetSelection();
      return;
    }
    selected = model.children.indexOf(h.object);
    faceIndex = Math.floor(h.faceIndex / 2);
    const verts = doc.parts[selected].vertices,
      ids = faces[faceIndex];
    if (mode.value === 'Vertex')
      component = [
        ids.reduce((a, b) =>
          new T.Vector3(...verts[a]).distanceToSquared(h.point) <
          new T.Vector3(...verts[b]).distanceToSquared(h.point)
            ? a
            : b,
        ),
      ];
    else if (mode.value === 'Edge') {
      let best = Infinity;
      ids.forEach((a, i) => {
        const b = ids[(i + 1) % 4],
          edge = new T.Line3(new T.Vector3(...verts[a]), new T.Vector3(...verts[b]));
        const dist = edge
          .closestPointToPoint(h.point, true, new T.Vector3())
          .distanceToSquared(h.point);
        if (dist < best) {
          best = dist;
          component = [a, b];
        }
      });
    } else component = mode.value === 'Face' ? ids : allCorners;
    selection();
  }
  function dab(e) {
    const h = hit(e);
    if (!h) return;
    selected = model.children.indexOf(h.object);
    faceIndex = Math.floor(h.faceIndex / 2);
    const id = texel(faceIndex, h.uv.x, h.uv.y),
      pixels = doc.parts[selected].pixels;
    pixels[id] = colour;
    const map = h.object.material.map,
      c = map.image.getContext('2d');
    c.fillStyle = palette[colour];
    c.fillRect(id % atlasWidth, Math.floor(id / atlasWidth), 1, 1);
    map.needsUpdate = true;
    uv();
    draw();
  }
  function swatches() {
    q('.mm-swatches').replaceChildren();
    for (const [i, c] of palette.entries()) {
      const b = document.createElement('button');
      b.style.background = c;
      b.ariaLabel = 'Paint ' + c;
      b.classList.toggle('picked', i === colour);
      b.onclick = () => {
        colour = i;
        for (const [j, item] of [...q('.mm-swatches').children].entries())
          item.classList.toggle('picked', i === j);
        mode.value = 'Paint';
        pan = false;
        nav();
        resetSelection();
      };
      q('.mm-swatches').append(b);
    }
  }
  function choosePalette(next, indices) {
    for (const part of doc.parts)
      for (const id of Object.keys(part.pixels)) part.pixels[id] = indices[part.pixels[id]] ?? 0;
    doc.palette = next;
    palette = next;
    colour = indices[colour] ?? 0;
    // Earlier undo steps refer to the old colours.
    history.undo.length = history.redo.length = 0;
    dirty();
    q('.mm-palette').replaceWith(menuFor(palette));
    swatches();
    build();
    draw();
  }
  function menuFor(colours) {
    const menu = paletteMenu(colours, choosePalette, { max: 32 });
    menu.classList.add('mm-palette');
    return menu;
  }
  q('.mm-swatches').before(menuFor(palette));
  swatches();
  canvas.addEventListener(
    'pointerdown',
    e => {
      if (e.pointerType === 'touch' && !fingerDraws() && !pan) {
        e.stopImmediatePropagation();
        return;
      }
      if (down || e.button !== 0) return;
      gizmoUsed = false;
      down = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (mode.value === 'Paint' && !pan) {
        e.stopImmediatePropagation();
        canvas.setPointerCapture(e.pointerId);
        stroke = JSON.stringify(doc.parts);
        dab(e);
      }
    },
    true,
  );
  canvas.addEventListener(
    'pointermove',
    e => {
      if (e.pointerType === 'touch' && !fingerDraws() && !pan) {
        e.stopImmediatePropagation();
        return;
      }
      if (stroke && down?.id === e.pointerId) {
        e.stopImmediatePropagation();
        for (const point of e.getCoalescedEvents?.() || []) dab(point);
        dab(e);
      }
    },
    true,
  );
  function finish(e) {
    if (down?.id !== e.pointerId) return;
    if (stroke) {
      if (stroke !== JSON.stringify(doc.parts)) remember(stroke);
      stroke = null;
      selection();
    } else if (
      e.type === 'pointerup' &&
      !pan &&
      !gizmoUsed &&
      Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5
    )
      pick(e);
    down = null;
  }
  for (const event of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(
      event,
      e => {
        if (e.pointerType === 'touch' && !fingerDraws() && !pan) e.stopImmediatePropagation();
      },
      true,
    );
  }
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', e => {
    finish(e);
    if (gizmo.dragging) gizmo.pointerUp(null);
  });
  grids();
  build();
  nav();
  orient();
  resize();
  resetSelection();
  buttons();
  if (doc.parts.length) q('.mm-fit').click();
  return {
    undo: () => restore(history.undo, history.redo),
    redo: () => restore(history.redo, history.undo),
    canUndo: () => history.undo.length > 0,
    canRedo: () => history.redo.length > 0,
    close() {
      observer.disconnect();
      gizmo.detach();
      gizmo.dispose();
      orbit.dispose();
      clear(model);
      clear(overlay);
      release(grid);
      release(minor);
      renderer.dispose();
      renderer.forceContextLoss();
    },
    async exportFile() {
      if (!doc.parts.length) {
        notice('Add a cube before exporting.');
        return;
      }
      try {
        const bytes = await new T.GLTFExporter().parseAsync(model, { binary: true });
        const a = document.createElement('a');
        a.download = doc.name + '.glb';
        a.href = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }));
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } catch (err) {
        notice('Could not export GLB: ' + err.message);
      }
    },
  };
}
