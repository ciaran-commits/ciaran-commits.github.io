
export function makeEdge(K){
const{cv,hero}=K,el=document.createElement("canvas"),g=el.getContext("2d");el.setAttribute("aria-hidden","true");
el.style.cssText="position:absolute;left:0;top:calc(100% - 5px);pointer-events:none;z-index:3;transition:opacity .16s linear";hero.append(el);hero.classList.add("fringed");if(getComputedStyle(hero).overflow!=="visible") hero.style.overflow="visible";
const H=40;cv.addEventListener("webglcontextlost",()=>{el.style.visibility="hidden";});cv.addEventListener("webglcontextrestored",()=>{el.style.visibility="";n=0;});let M=null,S=null,W=0,k=1,n=0,on=true;
const mk=()=>{const c=document.createElement("canvas");c.width=W*k;c.height=H*k;return c;};
function build(){W=cv.clientWidth;k=Math.min(2,devicePixelRatio||1);el.width=W*k;el.height=H*k;el.style.width=W+"px";el.style.height=H+"px";M=mk();S=mk();const m=M.getContext("2d"),s=S.getContext("2d");m.scale(k,k);s.scale(k,k);m.lineCap=s.lineCap="round";
let r=7;const rnd=()=>(r=(r*16807)%2147483647)/2147483647,T=[];const len=K.phone()?9:12;
for(let x=-2,i=0;x<W+4;x+=1.9+rnd()*1.1,i++){const slow=Math.sin(x*.021+1)*.5+Math.sin(x*.057)*.35+Math.sin(x*.0083+4)*.4;if(rnd()<.05) continue;const L=len*(.78+.22*slow+.5*(rnd()-.5))+(rnd()<.035?5+rnd()*8:0),lean=slow*2.6+(rnd()-.5)*3.4,bow=(rnd()-.5)*3.2;T.push([x,L,lean,bow,.95+rnd()*.55,rnd(),2.2+slow*1.6+rnd()*2.2]);}
const path=(c,t,dx,dy)=>{c.beginPath();c.moveTo(t[0]+dx*.2,t[6]);c.bezierCurveTo(t[0]+dx*.4,5+t[1]*.35,t[0]+t[3]+t[2]*.4+dx,5+t[1]*.65+dy*.7,t[0]+t[2]+dx,5+t[1]+dy);};
s.strokeStyle="rgba(58,44,28,.34)";s.filter= `blur(${.9*k}px)`;for(const t of T){s.lineWidth=t[4]+.5;path(s,t,3.2,2.6);s.stroke();} s.filter="none";
for(const t of T){const v=Math.round(204+t[5]*51);m.strokeStyle= `rgb(${v*.74|0},${v*.71|0},${v*.67|0})`;m.lineWidth=t[4]+.5;path(m,t,.35,.2);m.stroke();m.strokeStyle= `rgb(${v},${v},${v})`;m.lineWidth=t[4]*.72;path(m,t,-.12,0);m.stroke();}
for(const[y,a,b] of[[4.4,-5,W*.34],[5.4,W*.29,W*.71],[4.6,W*.66,W+5],[7,W*.08,W*.21],[7.2,W*.52,W*.63]]){m.beginPath();for(let x=a;x<b;x+=7){const yy=y+Math.sin(x*.0083+4)*.8+Math.sin(x*.031)*.7+Math.sin(x*.11)*.35;x===a?m.moveTo(x,yy):m.lineTo(x,yy);} m.strokeStyle="rgb(196,190,180)";m.lineWidth=1.5;m.stroke();m.strokeStyle="rgb(250,250,250)";m.lineWidth=.9;m.stroke();}}
return{el,fit(){M=null;},now(){n=0;},
after(){const show=!K.rip||K.rip.ph===0;if(show!==on){on=show;el.style.opacity=on?1:0;n=0;} if(!on) return;if(!M||W!==cv.clientWidth){build();n=0;} if(n++%5&&!K.last()) return;
g.globalCompositeOperation="source-over";g.clearRect(0,0,el.width,el.height);const q=cv.height/cv.clientHeight;g.drawImage(cv,0,cv.height-7*q,cv.width,5*q,0,0,el.width,el.height);g.globalCompositeOperation="multiply";g.drawImage(M,0,0);g.globalCompositeOperation="destination-in";g.drawImage(M,0,0);g.globalCompositeOperation="destination-over";g.drawImage(S,0,0);}};
}