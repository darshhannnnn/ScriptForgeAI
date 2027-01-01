"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

const MESH_BIN_URL = "/models/scriptforge-hero-mesh.bin?v=2";

// Ported verbatim from scriptforge-hero-chapters-preview.html
const FL = `uniform float mood;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*nz(p);p*=2.03;a*=.5;}return v;}
vec4 flame(vec2 p){
vec2 q=mat2(.74,-.67,.67,.74)*p;
float tip=smoothstep(-.15,.4,q.x);
vec2 w=vec2(nz(q*5.+vec2(-t*1.3,0.)),nz(q*5.+vec2(4.1-t*1.1,2.7)))-.5;
vec2 s=q+w*(.05+.1*tip);
float lobes=nz(s*7.5+vec2(-t*2.1,0.))*.75+nz(s*15.+vec2(-t*3.2,1.3))*.25+nz(s*31.+vec2(-t*4.5,2.))*.14-.57;
float f=.27-length((s-vec2(.06,0.))*vec2(.80,1.12))+lobes*(.07+.17*tip);
float a1=nz(vec2(s.x*6.-t*2.4,s.y*20.+w.x*4.))*.65+.35*nz(vec2(s.x*13.-t*3.4,s.y*48.+w.y*5.));
float a2=nz(vec2(s.x*8.-t*3.1,s.y*40.+w.y*4.));
f=mix(max(f,.095-length(p-vec2(-.13,.065))+lobes*.03),f,turn);
float front=dot(p-vec2(-.233,0.),vec2(-.91,.42));
front+=smoothstep(.06,-.025,p.y)*.1;
float keep=1.-smoothstep(-.012,.026,front)*(1.-turn);
vec3 bgc=vec3(.918,.925,.941);
vec3 col=mix(bgc,vec3(.62,.68,1.),smoothstep(-.09,0.,f)*.45*keep);
vec3 fl=mix(vec3(.02,.12,.72),vec3(.02,.48,1.),smoothstep(0.,.035,f));
vec3 mid=mix(vec3(.45,.16,.95),vec3(1.,.08,.62),smoothstep(.35,.65,a1));
mid=mix(mid,vec3(1.,.5,.36),smoothstep(.62,.85,a2)*.75);
fl=mix(fl,mid,smoothstep(.025,.065,f+(a1-.5)*.05));
fl=mix(fl,vec3(1.,.97,.98),smoothstep(.075,.15,f+(a1-.5)*.13+(a2-.5)*.05));
vec3 am=mix(vec3(.65,.06,.02),vec3(1.,.45,.01),smoothstep(0.,.05,f));
am=mix(am,vec3(1.,.96,.88),smoothstep(.07,.15,f+(a1-.5)*.13));
fl=mix(fl,am,mood);
col=mix(col,fl,smoothstep(-.012,.016,f)*keep);
return vec4(col,f);}
`;

export default function ScrollHeadHero({
  wrapRef,
  pinRef,
  darkRef,
  copyRef,
  logoRef,
  storyRefs,
  chapterRefs,
  onFatalError,
}) {
  const hostRef = useRef(null);
  const errorCbRef = useRef(onFatalError);

  useEffect(() => {
    errorCbRef.current = onFatalError;
  }, [onFatalError]);

  useEffect(() => {
    const host = hostRef.current;
    const pin = pinRef?.current;
    const wrap = wrapRef?.current;
    if (!host || !pin || !wrap) return;

    let disposed = false;
    let rafId = null;
    let renderer = null;
    let bgGeo = null;
    let bgMat = null;
    let headGeo = null;
    let collarGeo = null;
    let skinMat = null;

    const U = {
      mood: { value: 0 },
      turn: { value: 0 },
      t: { value: 0 },
      res: { value: new THREE.Vector2() },
      c: { value: new THREE.Vector2() },
    };

    const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100);

    const onResize = () => {
      if (!renderer || !pin) return;
      const W = Math.max(1, pin.clientWidth);
      const H = Math.max(1, pin.clientHeight);
      renderer.setSize(W, H);
      cam.aspect = W / H;
      const far = Math.max(1, 1.15 / cam.aspect);
      cam.position.set(0, -0.15, 11.2 * far);
      cam.lookAt(0, -0.15, 0);
      cam.updateProjectionMatrix();
      renderer.getDrawingBufferSize(U.res.value);
    };

    const init = async () => {
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true });
      } catch {
        errorCbRef.current?.();
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.autoClear = false;
      renderer.domElement.style.display = "block";
      host.appendChild(renderer.domElement);

      const handleContextLost = (e) => {
        e.preventDefault();
        if (rafId) cancelAnimationFrame(rafId);
        errorCbRef.current?.();
      };
      renderer.domElement.addEventListener("webglcontextlost", handleContextLost, false);

      let buf;
      try {
        const meshRes = await fetch(MESH_BIN_URL);
        if (!meshRes.ok) throw new Error(`HTTP ${meshRes.status}`);
        buf = await meshRes.arrayBuffer();
      } catch {
        errorCbRef.current?.();
        return;
      }

      if (disposed) return;

      const header = new Uint32Array(buf, 0, 3);
      const numP = header[0];
      const numT = header[1];
      const numR = header[2];

      const pByteOffset = 12;
      const tByteOffset = pByteOffset + numP * 4;
      const rByteOffset = tByteOffset + numT * 4;

      const positions = new Float32Array(buf, pByteOffset, numP);
      const indices = new Uint32Array(buf, tByteOffset, numT);
      const ringData = new Float32Array(buf, rByteOffset, numR * 4);

      const rings = [];
      for (let i = 0; i < numR; i++) {
        rings.push([
          ringData[i * 4],
          ringData[i * 4 + 1],
          ringData[i * 4 + 2],
          ringData[i * 4 + 3],
        ]);
      }

      const bg = new THREE.Scene();
      const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      bgGeo = new THREE.PlaneGeometry(2, 2);
      bgMat = new THREE.ShaderMaterial({
        uniforms: U,
        depthWrite: false,
        vertexShader: "void main(){gl_Position=vec4(position,1.);}",
        fragmentShader: `uniform float t,turn;uniform vec2 res,c;
${FL}
void main(){
vec2 p=(gl_FragCoord.xy-c*res)/res.y/1.04;
gl_FragColor=vec4(flame(p).rgb,1.);}`,
      });
      bg.add(new THREE.Mesh(bgGeo, bgMat));

      const sc = new THREE.Scene();
      skinMat = new THREE.ShaderMaterial({
        uniforms: U,
        side: THREE.DoubleSide,
        vertexShader:
          "varying vec3 N,E,O;void main(){vec4 m=modelViewMatrix*vec4(position,1.);N=normalize(normalMatrix*normal);E=-m.xyz;O=position;gl_Position=projectionMatrix*m;}",
        fragmentShader: `uniform float t,turn;uniform vec2 res,c;varying vec3 N,E,O;
${FL}
void main(){vec3 n=normalize(N),e=normalize(E);if(!gl_FrontFacing)n=-n;
float r=pow(max(0.,1.-abs(dot(n,e))),2.6);
vec3 col=vec3(.012,.006,.05);
float face=(1.-smoothstep(.5,.82,abs(O.x)))*smoothstep(-1.15,-.8,O.y)*smoothstep(-.1,.35,O.z);
r*=1.-face*smoothstep(.35,.85,turn);
col+=mix(vec3(.07,.09,.9),vec3(.45,.08,.7),smoothstep(-.4,.7,n.x))*r*1.1;
col+=vec3(.6,.7,1.)*pow(max(dot(reflect(-e,n),normalize(vec3(.5,.7,.5))),0.),90.)*step(O.y,-1.5)*.7;
vec2 p=(gl_FragCoord.xy-c*res)/res.y/1.04;
vec2 hq=mat2(.74,-.67,.67,.74)*p;
float k=nz(vec2(hq.x*9.-t*2.6,hq.y*19.))*.7+nz(vec2(hq.x*17.-t*3.6,hq.y*33.))*.3;
float d=O.y-.36-max(O.z,0.)*.82-min(O.z,0.)*.62+(k-.5)*.42;
vec4 fl=flame(p);
vec3 hair=mix(vec3(.02,.4,1.),fl.rgb,smoothstep(-.005,.055,fl.a));
col=mix(col,vec3(.03,.07,.7),smoothstep(-.75,-.28,d));
col=mix(col,vec3(0.,.62,1.),smoothstep(-.34,.08,d));
col=mix(col,hair,smoothstep(-.08,.46,d));
col=mix(col,fl.rgb,smoothstep(.34,.9,O.y+(k-.5)*.28)*(1.-smoothstep(.6,.95,turn)));
col=mix(col,vec3(col.b,col.b*.34+col.g*.15,col.r*.25),mood*smoothstep(.1,.6,col.b));
vec3 flat_=mix(vec3(.012,.006,.05),vec3(.08,.16,.9),smoothstep(-.035,.1,p.y));
flat_=mix(flat_,hair,smoothstep(.07,.15,p.y));
col=mix(col,flat_,face*smoothstep(.6,.95,turn));
gl_FragColor=vec4(col,1.);}`,
      });

      const man = new THREE.Group();
      sc.add(man);

      headGeo = new THREE.BufferGeometry();
      headGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      headGeo.setIndex(new THREE.BufferAttribute(indices, 1));
      headGeo.computeVertexNormals();
      man.add(new THREE.Mesh(headGeo, skinMat));

      const N = 64;
      const cv = [];
      const ci = [];
      rings.forEach(([y, rx, rz, zc]) => {
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * Math.PI * 2;
          cv.push(Math.sin(a) * rx, y, zc + Math.cos(a) * rz);
        }
      });
      for (let j = 0; j < rings.length - 1; j++) {
        for (let i = 0; i < N; i++) {
          const a = j * (N + 1) + i;
          const b = a + N + 1;
          ci.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
      collarGeo = new THREE.BufferGeometry();
      collarGeo.setAttribute("position", new THREE.Float32BufferAttribute(cv, 3));
      collarGeo.setIndex(ci);
      collarGeo.computeVertexNormals();
      man.add(new THREE.Mesh(collarGeo, skinMat));

      let cur = 0;
      let last = 0;
      let clock = 0;
      const stillMq = window.matchMedia("(prefers-reduced-motion: reduce)");

      window.addEventListener("resize", onResize);
      onResize();

      const frame = (ms) => {
        if (disposed) return;
        const still = stillMq.matches;
        const dt = Math.min((ms - last) / 1000, 0.05);
        last = ms;
        if (!still) clock += dt * (1 + U.mood.value * 1.6);
        U.t.value = clock;

        const max = Math.max(1, wrap.offsetHeight - window.innerHeight);
        const flat = still || window.innerWidth < 700;
        const q = flat ? 1 : Math.min(1, Math.max(0, window.scrollY / max));
        cur += (q - cur) * 0.08;

        const ss = (a, b) => {
          const x = Math.min(1, Math.max(0, (cur - a) / (b - a)));
          return x * x * (3 - 2 * x);
        };

        const e = flat ? 1 : ss(0.04, 0.58);
        const z = flat ? 0 : ss(0.63, 0.79);
        const far = Math.max(1, 1.15 / cam.aspect);
        const y = -0.15 - 0.2 * z;
        const x = cam.aspect > 1.2 ? -0.65 * (1 - z) : 0;

        cam.position.set(x, y, 11.2 * far + (1.75 - 11.2 * far) * z);
        cam.lookAt(x, y, 0);

        if (darkRef?.current) {
          darkRef.current.style.opacity = flat ? "0" : String(ss(0.74, 0.8));
        }
        if (copyRef?.current) {
          copyRef.current.style.opacity = flat ? "1" : String(1 - ss(0.04, 0.08));
          copyRef.current.style.visibility = !flat && cur > 0.08 ? "hidden" : "visible";
        }
        const act =
          flat || cur < 0.09 || cur > 0.63
            ? -1
            : Math.min(2, Math.floor((cur - 0.09) / 0.18));
        if (chapterRefs?.current) {
          chapterRefs.current.forEach((el, i) => {
            if (!el) return;
            const on = i === act;
            el.style.opacity = on ? "1" : "0";
            el.style.transform = on ? "translateY(-50%)" : "translateY(-30%)";
            el.style.filter = on ? "blur(0px)" : "blur(10px)";
          });
        }
        U.mood.value += ((act === 1 ? 1 : 0) - U.mood.value) * 0.05;
        if (logoRef?.current) {
          logoRef.current.style.color = cur > 0.77 && !flat ? "#fff" : "";
        }
        if (storyRefs?.current) {
          storyRefs.current.forEach((el, i) => {
            if (!el) return;
            const on = !flat && cur > 0.81 + i * 0.035;
            el.style.opacity = on ? "1" : "0";
            el.style.transform = on ? "none" : "translateY(24px)";
          });
        }

        man.rotation.y = (-Math.PI / 2) * (1 - e);
        U.turn.value = e;
        cam.updateMatrixWorld();
        man.updateMatrixWorld();
        const a = new THREE.Vector3(0, 0.35, -0.55)
          .applyMatrix4(man.matrixWorld)
          .project(cam);
        U.c.value.set(a.x * 0.5 + 0.5, a.y * 0.5 + 0.5);

        renderer.clear();
        renderer.render(bg, oc);
        renderer.clearDepth();
        renderer.render(sc, cam);

        rafId = requestAnimationFrame(frame);
      };

      rafId = requestAnimationFrame(frame);
    };

    init();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      bgGeo?.dispose();
      bgMat?.dispose();
      headGeo?.dispose();
      collarGeo?.dispose();
      skinMat?.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.domElement?.remove();
      }
    };
  }, [wrapRef, pinRef, darkRef, copyRef, logoRef, storyRefs, chapterRefs]);

  return <div ref={hostRef} className="absolute inset-0" aria-hidden="true" />;
}
