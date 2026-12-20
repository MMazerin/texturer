import * as T from "three";
import {
  MeshBVHUniformStruct,
  shaderIntersectFunction,
  shaderStructs,
} from "three-mesh-bvh";
// Rasterise the target in UV space. Each fragment traverses the actual source BVH.
export function gpuRays(tree, dst, n, front, back, tile = 0) {
  let renderer, target, mat, bvh;
  try {
    if (
      typeof OffscreenCanvas === "undefined" ||
      n > 4096 ||
      tree.geometry.index.count > 3 * 16777215
    )
      return null;
    const canvas = new OffscreenCanvas(2, 2);
    renderer = new T.WebGLRenderer({ canvas, alpha: true });
    const gl = renderer.getContext();
    if (!gl.getExtension("EXT_color_buffer_float")) return null;
    bvh = new MeshBVHUniformStruct();
    bvh.updateFrom(tree);
    target = new T.WebGLRenderTarget(n, n, {
      type: T.FloatType,
      depthBuffer: false,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
    mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      depthTest: false,
      uniforms: {
        bvh: { value: bvh },
        tileOrigin: { value: new T.Vector2(tile % 10, Math.floor(tile / 10)) },
        forwardDist: { value: front },
        span: { value: front + back },
      },
      vertexShader: `uniform vec2 tileOrigin; varying vec3 pos; varying vec3 norm;
void main(){pos=position;norm=normal;vec2 st=uv-tileOrigin;gl_Position=vec4(st.x*2.-1.,1.-st.y*2.,0.,1.);}`,
      fragmentShader: `precision highp usampler2D;precision highp isampler2D;
${shaderStructs}
${shaderIntersectFunction}
uniform BVH bvh;uniform float forwardDist;uniform float span;
varying vec3 pos;varying vec3 norm;
void main(){
vec3 dir=normalize(norm); uvec4 face=uvec4(0);vec3 normalHit=vec3(0.),bary=vec3(0.);float side=0.,dist=0.;
bool hit=bvhIntersectFirstHit(bvh,pos+dir*forwardDist,-dir,face,normalHit,bary,side,dist);
gl_FragColor=hit&&dist<=span?vec4(float(face.w)+1.,bary.yz,dist):vec4(-1.,0.,0.,0.);
}`,
    });
    const mesh = new T.Mesh(dst, mat);
    mesh.frustumCulled = false;
    const scene = new T.Scene();
    scene.add(mesh);
    renderer.setRenderTarget(target);
    renderer.render(scene, new T.Camera());
    const result = new Float32Array(n * n * 4);
    renderer.readRenderTargetPixels(target, 0, 0, n, n, result);
    if (
      gl.getError() !== gl.NO_ERROR ||
      gl.isContextLost() ||
      !result.some((v) => v !== 0)
    )
      return null;
    const g = tree.geometry,
      tmp = new T.Vector3(),
      hit = {
        normal: new T.Vector3(),
        point: new T.Vector3(),
        uv: new T.Vector2(),
        face: { a: 0 },
      };
    return (i, ray) => {
      const p = i * 4,
        idx = result[p] - 1;
      if (idx === -1) return undefined;
      if (idx < 0) return null;
      const b = result[p + 1],
        c = result[p + 2],
        a = 1 - b - c;
      const j = g.index.getX(idx * 3),
        k = g.index.getX(idx * 3 + 1),
        l = g.index.getX(idx * 3 + 2);
      hit.face.a = j;
      hit.distance = result[p + 3];
      ray.at(hit.distance, hit.point);
      const { normal, uv } = g.attributes;
      hit.normal
        .fromBufferAttribute(normal, j)
        .multiplyScalar(a)
        .addScaledVector(tmp.fromBufferAttribute(normal, k), b)
        .addScaledVector(tmp.fromBufferAttribute(normal, l), c);
      if (hit.normal.dot(ray.direction) > 0) hit.normal.negate();
      if (uv)
        hit.uv.set(
          a * uv.getX(j) + b * uv.getX(k) + c * uv.getX(l),
          a * uv.getY(j) + b * uv.getY(k) + c * uv.getY(l),
        );
      return hit;
    };
  } catch (e) {
    console.warn("BVH WebGL", e.message);
    return null;
  } finally {
    bvh?.dispose();
    mat?.dispose();
    target?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
}
