export const geometry = /* wgsl */ `
struct Draw {
  transform: mat4x4f, normal: mat4x4f,
  light: vec4f, tone: vec4f, object: vec4f, terrain: vec4f,
}
@group(0) @binding(0) var<uniform> d: Draw;
struct Vertex {
  @builtin(position) position: vec4f,
  @location(0) normal: vec3f,
  @location(1) elevation: f32,
}
@vertex fn project(@location(0) p: vec3f, @location(1) n: vec3f) -> Vertex {
  return Vertex(d.transform * vec4f(p,1), (d.normal * vec4f(n,0)).xyz,
    (p.y - d.object.z) * d.object.w);
}
@fragment fn shade(v: Vertex, @builtin(front_facing) front: bool) -> @location(0) vec2u {
  let n = select(-v.normal,v.normal,front);
  let cosine = dot(n,d.light.xyz) / max(length(n)*length(d.light.xyz),1e-20);
  let diffuse = min(1., d.light.w + d.tone.x * max(0.,cosine));
  let light = mix(diffuse,v.elevation,d.terrain.x);
  let value = clamp((light - .5)*d.tone.y + .5,0.,1.);
  let tone = pow(value,1./d.tone.z);
  let index = u32(select(tone,1.-tone,d.tone.w > 0.) * (d.object.x - 1.));
  return vec2u(index,u32(d.object.y));
}`;

export const composition = /* wgsl */ `
struct Style { ink: vec4f, paper: vec4f, viewport: vec4f }
@group(0) @binding(0) var cells: texture_2d<u32>;
@group(0) @binding(1) var atlas: texture_2d<f32>;
@group(0) @binding(2) var filtering: sampler;
@group(0) @binding(3) var<uniform> s: Style;
@vertex fn screen(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i&1u)*4.-1.,f32(i&2u)*2.-1.,0.,1.);
}
@fragment fn compose(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let size = s.viewport.xy / vec2f(textureDimensions(cells));
  let cell = p.xy / size;
  let data = textureLoad(cells,vec2i(cell),0).rg;
  if (data.y == 0u) { return s.paper; }
  let scale = min(size.x/24.,size.y/40.);
  let uv = (fract(cell)-.5)*size/scale + vec2f(12,20);
  if (any(uv < vec2f(0)) || any(uv >= vec2f(24,40))) { return s.paper; }
  let offset = vec2f(f32(data.x%16u)*24.,f32(data.x/16u)*40.);
  let alpha = textureSampleLevel(atlas,filtering,(offset+clamp(uv,vec2f(.5),vec2f(23.5,39.5)))/vec2f(384,320),0.).a;
  let weight = select(.55+.45*f32(data.x)/max(1.,s.viewport.z-1.),1.,s.viewport.z==1.);
  return mix(s.paper,s.ink,weight*alpha);
}`;
