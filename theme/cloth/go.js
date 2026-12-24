
const DUR=.36,GROW=1.42;
export function makeGo(K){
const{THREE,cam,cv,hero,list,balls}=K,p=new THREE.Vector3(),q=new THREE.Quaternion(),m=new THREE.Matrix4(),up=new THREE.Vector3(0,1,0),v=new THREE.Vector3();
let cur=null,box=null,late=0;
const leave=()=>{clearTimeout(late);const c=cur;location.href=c.url;late=setTimeout(()=>{if(cur===c) S.back();},6000);};
const ease=u=>1-Math.pow(1-Math.pow(u,1.4),3),mark=i=>[...list.children].forEach((a,n)=>a.classList.toggle("going",n===i));
const S={get on(){return!!cur;},
open(b,url){if(cur) return;cur={b,url,t0:K.now(),p0:b.mesh.position.clone(),q0:b.mesh.quaternion.clone(),s0:b.gs,shot:false};
const d=cam.position.distanceTo(cur.p0),k=Math.min(GROW,.44*Math.min(cv.clientWidth,cv.clientHeight)/this.px(cur.p0,b.r*b.gs));
cur.p1=cur.p0.clone().lerp(cam.position,1-1/Math.max(1,k));{const w=cv.clientWidth,h=cv.clientHeight,r=this.px(cur.p1,b.r*b.gs)+6,s=p.copy(cur.p1).project(cam),x=(s.x+1)/2*w,y=(1-s.y)/2*h,cx=Math.min(Math.max(x,r),w-r),cy=Math.min(Math.max(y,r),h-r);if(cx!==x||cy!==y){v.set(cx/w*2-1,1-cy/h*2,s.z).unproject(cam);cur.p1.copy(v);}} cur.b.on=false;b.go={p:cur.p0.clone()};K.lift?.(b);mark(balls.indexOf(b));K.wake(2);
const l=document.createElement("link");l.rel="prefetch";l.href=url;document.head.append(l);late=setTimeout(()=>{if(cur&&!cur.shot&&!S.stay){cur.shot=true;leave();}},900);},
px(c,r){const d=v.copy(c).sub(cam.position).length();return cv.clientHeight/2/Math.tan(cam.fov*Math.PI/360)*r/Math.sqrt(Math.max(.01,d*d-r*r));},
upd(){if(!cur) return;const u=Math.min(1,(K.now()-cur.t0)/DUR),e=ease(u),b=cur.b;b.go.p.lerpVectors(cur.p0,cur.p1,e);m.lookAt(cam.position,b.go.p,up);q.setFromRotationMatrix(m);b.mesh.quaternion.copy(cur.q0).slerp(q,Math.min(1,e*1.15));b.gs=cur.s0;if(u<1) K.wake(.5);else cur.done=true;},
after(){if(!cur?.done||cur.shot) return;cur.shot=true;const b=cur.b,r=this.px(b.go.p,b.r*b.gs),w=cv.clientWidth,h=cv.clientHeight,k=cv.width/w;p.copy(b.go.p).project(cam);const x=(p.x+1)/2*w,y=(1-p.y)/2*h;
const s=Math.ceil(r*2*k),c=document.createElement("canvas"),g=c.getContext("2d");c.width=c.height=s;g.beginPath();g.arc(s/2,s/2,s/2-1,0,7);g.clip();g.drawImage(cv,x*k-s/2,y*k-s/2,s,s,0,0,s,s);
box=document.createElement("div");const cr=cv.getBoundingClientRect(),hr=hero.getBoundingClientRect();box.setAttribute("aria-hidden","true");box.style.cssText= `position:absolute;left:${cr.left-hr.left+x-r}px;top:${cr.top-hr.top+y-r}px;width:${2*r}px;height:${2*r}px;pointer-events:none;z-index:5`;c.style.cssText="display:block;width:100%;height:100%";box.append(c);hero.append(box);
const u=new URL(cur.url,location.href),slug=u.pathname.split("/").filter(Boolean).pop();box.style.viewTransitionName="cover-"+slug;b.go.hide=true;b.mesh.visible=false;
const note="ball "+u.pathname+" "+Date.now();try{sessionStorage.setItem("vtFrom",note);localStorage.setItem("vtFrom",note);} catch{}
K.redraw();if(!S.stay) leave();},
back(asWas){clearTimeout(late);box?.remove();box=null;if(!cur) return;mark(-1);const b=cur.b,c=cur;cur=null;b.go=null;b.on=true;if(asWas&&K.again?.()){b.mesh.visible=true;K.wake(4);return;} b.p.set(c.p0.x,c.p0.y+5.5,c.p0.z);b.v.set(0,-7,0);b.w.set(0,0,0);K.wake(4);}};
list.addEventListener("click",e=>{const a=e.target.closest("a");if(!a||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented) return;if(S.on){e.preventDefault();return;} const b=balls[[...list.children].indexOf(a)];if(!b?.on||K.busy()) return;e.preventDefault();S.open(b,a.href);});
addEventListener("pageshow",e=>{try{sessionStorage.removeItem("vtFrom");localStorage.removeItem("vtFrom");} catch{} if(e.persisted) S.back(true);});
return S;
}