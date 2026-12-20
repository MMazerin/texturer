import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { parse } from "./mesh.js";
export function viewer(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(36, 1, 0.01, 100);
  const room = new RoomEnvironment(),
    env = new T.PMREMGenerator(renderer);
  scene.environment = env.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.48;
  room.dispose();
  env.dispose();
  const lamp = new T.DirectionalLight(0xffeddb, 2.4),
    fill = new T.DirectionalLight(0xc0daff, 1.1);
  fill.position.set(1, 1, -2);
  const material = new T.MeshStandardMaterial(),
    obj = new T.Mesh(new T.BoxGeometry(), material);
  scene.add(obj, lamp, fill);
  const controls = new OrbitControls(cam, canvas);
  controls.enablePan = false;
  controls.minDistance = 1.3;
  controls.maxDistance = 10;
  const draw = () => renderer.render(scene, cam);
  let shape = 0;
  function home() {
    cam.position.set(...(shape === 0 ? [2, 1.55, 3.2] : [0, 0, 3.8]));
    cam.position.multiplyScalar(1.16 * Math.max(1, 0.95 / cam.aspect));
    controls.update();
    draw();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    draw();
  }
  new ResizeObserver(resize).observe(canvas);
  controls.addEventListener("change", draw);
  resize();
  function geometry(index, low) {
    shape = index;
    obj.geometry.dispose();
    const g =
      index === 0
        ? new RoundedBoxGeometry(1.65, 1.65, 1.65, 8, 0.15)
        : index === 1
          ? new T.SphereGeometry(1, 128, 96)
          : index === 2
            ? new T.PlaneGeometry(1.95, 1.95)
            : parse(low);
    if (index === 3) {
      g.center();
      g.computeBoundingSphere();
      const k = 1 / g.boundingSphere.radius;
      g.scale(k, k, k);
    }
    obj.geometry = g;
    home();
  }
  function maps(images, dx, repeat) {
    for (const [slot, name] of Object.entries({
      map: "BaseColor",
      normalMap: "Normal",
      roughnessMap: "Roughness",
      metalnessMap: "Metallic",
      aoMap: "AO",
    })) {
      material[slot]?.dispose();
      const tex = (material[slot] = new T.CanvasTexture(images[name]));
      if (slot === "map") tex.colorSpace = T.SRGBColorSpace;
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
      tex.anisotropy = 4;
    }
    material.normalScale.set(1, dx ? -1 : 1);
    material.metalness = 1;
    material.needsUpdate = true;
    draw();
  }
  function light(angle) {
    const a = (angle * Math.PI) / 180;
    lamp.position.set(Math.sin(a), 0.6, Math.cos(a));
    draw();
  }
  return { geometry, maps, home, light, resize };
}
