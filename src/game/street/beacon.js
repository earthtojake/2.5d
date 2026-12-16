import { AdditiveBlending, CylinderGeometry, Mesh, ShaderMaterial, RingGeometry, Group, DoubleSide } from 'three'

// The street incident's mark in the world: a column of red light standing
// on the spot, seen across the city, with a ring on the road (the games put
// a beam over a crime as well as a map icon). It fades out over the last
// 30 m of the approach and is gone once the fight starts.

const HEIGHT = 140, NEAR = 30

const vertex = `varying float h; varying vec3 n; varying vec3 v;
void main(){ h=position.y/${HEIGHT.toFixed(1)}+.5; n=normalize(normalMatrix*normal);
  vec4 p=modelViewMatrix*vec4(position,1.); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }`
// Bright at the street, thinning upward; soft at the column's edges.
const fragment = `uniform float fade; uniform float time; varying float h; varying vec3 n; varying vec3 v;
void main(){ float rim=pow(abs(dot(n,v)),1.5);
  float pulse=.85+.15*sin(time*3.-h*18.);
  float a=fade*rim*pow(1.-h,1.6)*pulse*.75;
  gl_FragColor=vec4(vec3(1.,.36,.36)*a,a); }`

export function streetBeacon(scene) {
  const uniforms = { fade: { value: 0 }, time: { value: 0 } }
  const column = new Mesh(new CylinderGeometry(1.4, 1.4, HEIGHT, 20, 1, true), new ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment,
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  }))
  column.position.y = HEIGHT/2
  const ring = new Mesh(new RingGeometry(3.2, 3.8, 40), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float fade;uniform float time;void main(){float a=fade*(.55+.25*sin(time*4.));gl_FragColor=vec4(vec3(1.,.36,.36)*a,a);}',
  }))
  ring.rotation.x = -Math.PI/2
  ring.position.y = .08
  const mark = new Group()
  mark.add(column, ring)
  mark.visible = false
  mark.frustumCulled = false
  column.frustumCulled = ring.frustumCulled = false
  scene.add(mark)

  // `incident` from the street, `hero` the hero's position.
  function update(t, incident, hero) {
    const waiting = incident?.state === 'waiting'
    let target = 0
    if (waiting) {
      const d = Math.hypot(hero.x-incident.spot.x, hero.z-incident.spot.z)
      target = Math.min(1, Math.max(0, (d-8)/NEAR))
      mark.position.set(incident.spot.x, incident.spot.y, incident.spot.z)
    }
    uniforms.fade.value += (target-uniforms.fade.value)*.08
    uniforms.time.value = t
    mark.visible = uniforms.fade.value > .01
  }
  return { update, dispose() { scene.remove(mark) } }
}
