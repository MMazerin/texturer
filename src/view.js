import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { EXRLoader } from "three/addons/loaders/EXRLoader.js";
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
  const offset = { value: 0 },
    relief = { value: null };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.mmOffset = offset;
    shader.uniforms.mmHeight = relief;
    shader.fragmentShader =
      "uniform float mmOffset;\nuniform sampler2D mmHeight;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
#if defined(USE_MAP) && defined(USE_NORMALMAP_TANGENTSPACE) && !defined(USE_TANGENT)
  vec2 mmUV=vMapUv;
  if(mmOffset>0.0){
    mat3 mmFrame=getTangentFrame(-vViewPosition, normalize(vNormal), vMapUv);
    vec3 mmView=normalize(vViewPosition)*mmFrame;
    vec2 mmRay=mmView.xy/max(.35,mmView.z)*mmOffset;
    vec2 mmStart=vMapUv+.5*mmRay;
    vec2 mmDx=dFdx(vMapUv),mmDy=dFdy(vMapUv);
    float mmLast=1.;
    for(int mmStep=0;mmStep<=16;mmStep++){
      float mmDepth=float(mmStep)/16.;
      vec2 mmPoint=mmStart-mmRay*mmDepth;
      float mmDiff=1.-textureGrad(mmHeight,mmPoint,mmDx,mmDy).r-mmDepth;
      if(mmDiff<=0.){
        mmUV=mmPoint+mmRay*(mmStep==0?0.:clamp(-mmDiff/max(.00001,mmLast-mmDiff),0.,1.)/16.);
        break;
      }
      mmLast=mmDiff;
    }
  }
  #define vMapUv mmUV
  #define vNormalMapUv mmUV
  #define vAoMapUv mmUV
  #define vMetalnessMapUv mmUV
  #define vRoughnessMapUv mmUV
#endif
#include <map_fragment>`,
      );
  };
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
    marker();
    obj.geometry.dispose();
    const g =
      index === 0
        ? new RoundedBoxGeometry(1.65, 1.65, 1.65, 28, 0.15)
        : index === 1
          ? new T.SphereGeometry(1, 128, 96)
          : index === 2
            ? new T.PlaneGeometry(1.95, 1.95, 256, 256)
            : parse(low, false, false);
    if (index === 3 && !g.attributes.uv) {
      g.computeBoundingBox();
      const min = g.boundingBox.min,
        span = g.boundingBox.getSize(new T.Vector3()),
        pos = g.attributes.position;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uv[2 * i] = (pos.getX(i) - min.x) / (span.x || 1);
        uv[2 * i + 1] = (pos.getY(i) - min.y) / (span.y || 1);
      }
      g.setAttribute("uv", new T.BufferAttribute(uv, 2));
    }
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
      displacementMap: "Height",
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
      tex.repeat.set(...repeat);
      tex.anisotropy = 4;
    }
    relief.value = material.displacementMap;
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
  const initial = scene.environment;
  let custom, ghost;
  const dot = new T.Mesh(
    new T.SphereGeometry(0.023, 12, 8),
    new T.MeshBasicMaterial({ color: 0xff853c, depthTest: false }),
  );
  dot.visible = false;
  dot.renderOrder = 10;
  scene.add(dot);
  function marker(i, d) {
    dot.visible =
      Number.isInteger(i) && i < obj.geometry.attributes.position.count;
    if (dot.visible) {
      const g = obj.geometry;
      g.computeBoundingBox();
      dot.position
        .fromBufferAttribute(g.attributes.position, i)
        .addScaledVector(
          new T.Vector3().fromBufferAttribute(g.attributes.normal, i),
          (d * g.boundingBox.getSize(new T.Vector3()).length()) / 100,
        );
    }
    draw();
  }
  function pick(e, vertices = true) {
    const rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      ),
      cam,
    );
    const hit = ray.intersectObject(obj, false)[0];
    if (!hit) return;
    if (!vertices) return { uv: hit.uv };
    const pos = obj.geometry.attributes.position,
      tmp = new T.Vector3();
    let closest = Infinity,
      vertex;
    for (const i of [hit.face.a, hit.face.b, hit.face.c]) {
      const d = tmp.fromBufferAttribute(pos, i).distanceToSquared(hit.point);
      if (d < closest) {
        closest = d;
        vertex = i;
      }
    }
    const ids = [],
      point = tmp.fromBufferAttribute(pos, vertex).clone();
    if (shape === 3)
      for (let i = 0; i < pos.count; i++)
        if (tmp.fromBufferAttribute(pos, i).distanceToSquared(point) < 1e-12)
          ids.push(i);
    return { uv: hit.uv, ids };
  }
  function overlay(mask, tint, k) {
    if (!mask) {
      if (ghost) {
        scene.remove(ghost);
        ghost.material.alphaMap.dispose();
        ghost.material.dispose();
        ghost = null;
      }
      draw();
      return;
    }
    if (!ghost) {
      const tex = new T.CanvasTexture(mask);
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.repeat.set(...k);
      ghost = new T.Mesh(
        obj.geometry,
        new T.MeshBasicMaterial({
          color: tint,
          alphaMap: tex,
          transparent: true,
          opacity: 0.8,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      );
      scene.add(ghost);
    }
    ghost.material.alphaMap.needsUpdate = true;
    draw();
  }
  material.displacementScale = 0;
  async function hdr(file) {
    if (!file) {
      scene.environment = initial;
      custom?.dispose();
      custom = null;
      draw();
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const loader = /\.exr$/i.test(file.name)
        ? new EXRLoader()
        : new HDRLoader();
      const texture = await loader.loadAsync(url);
      const pm = new T.PMREMGenerator(renderer);
      const target = pm.fromEquirectangular(texture);
      pm.dispose();
      texture.dispose();
      custom?.dispose();
      custom = target;
      scene.environment = custom.texture;
      draw();
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  function shot() {
    const ratio = renderer.getPixelRatio(),
      aspect = cam.aspect;
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(2048, 2048, false);
      cam.aspect = 1;
      cam.updateProjectionMatrix();
      renderer.setClearColor(0x23262c, 1);
      draw();
      return new Promise((ok) => canvas.toBlob(ok));
    } finally {
      renderer.setClearColor(0, 0);
      renderer.setPixelRatio(ratio);
      cam.aspect = aspect;
      resize();
    }
  }
  return {
    geometry,
    maps,
    home,
    light,
    resize,
    pick,
    marker,
    overlay,
    hdr,
    shot,
    lighting: ({ ambient, keyLight, envAngle, parallax }) => {
      lamp.intensity = keyLight;
      scene.environmentIntensity = ambient;
      scene.environmentRotation.y = (envAngle * Math.PI) / 180;
      offset.value = parallax;
      draw();
    },
    rotate: (flag) => (controls.enabled = flag),
    depth: (v) => {
      material.displacementScale = v;
      material.displacementBias = -v * 0.5;
      draw();
    },
  };
}
