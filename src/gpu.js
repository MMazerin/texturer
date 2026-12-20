// Optional WebGL 2 pass for tangent normals. Height and exports stay on CPU.
export function gpuNormal(h, out, o) {
  let gl;
  try {
    const n = o.size;
    gl = new OffscreenCanvas(n, n).getContext("webgl2", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
    });
    if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < n) return false;
    const program = gl.createProgram();
    function shader(type, source) {
      const s = gl.createShader(type);
      gl.shaderSource(s, "#version 300 es\n" + source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    }
    shader(
      gl.VERTEX_SHADER,
      "void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}",
    );
    shader(
      gl.FRAGMENT_SHADER,
      `precision highp float;
uniform highp sampler2D src;
uniform vec2 strength;
out vec4 frag;
float sampleH(ivec2 d){
ivec2 n=textureSize(src,0);
return texelFetch(src,(ivec2(gl_FragCoord.xy)+n+d)%n,0).r;}
void main(){
vec2 d=vec2(sampleH(ivec2(-1,0))-sampleH(ivec2(1,0)),sampleH(ivec2(0,1))-sampleH(ivec2(0,-1)));
frag=vec4(.5+.5*normalize(vec3(d*strength,1.)),1.);
}`,
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.disable(gl.DITHER);
    gl.uniform2f(
      gl.getUniformLocation(program, "strength"),
      o.strength,
      o.dx ? -o.strength : o.strength,
    );
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, n, n, 0, gl.RED, gl.FLOAT, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(
      0,
      0,
      n,
      n,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array(out.buffer),
    );
    return gl.getError() === gl.NO_ERROR && !gl.isContextLost();
  } catch {
    return false;
  } finally {
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
