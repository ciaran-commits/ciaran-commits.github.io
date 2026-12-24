/* The linen's threads, drawn from numbers instead of a photo. It is a lot of arithmetic (4 million pixels), so it is cut into bands that run on
   separate processor cores (workers) while the rest of the page gets ready. The same numbers always come out, whatever the number of bands.
   This one file is both the page's side (weave) and the workers' side (the last line). If workers aren't allowed, the page does the bands itself. */
const rndFrom=s=>()=>(s=(s*16807)%2147483647)/2147483647;
function plan(S,N){const rnd=rndFrom(23),PI=Math.PI;
const wave=(oct,amp)=>{const t=new Float32Array(S);for(const[f,a] of oct){const p=rnd()*6.283;for(let x=0;x<S;x++) t[x]+=Math.sin(x*6.283/S*f+p)*a*amp;} return t;};
const axis=()=>{const w=[];let sum=0,drift=0;for(let i=0;i<N;i++){drift=drift*.7+(rnd()-.5)*.35;const x=Math.max(.45,.8+drift+rnd()*.4+(rnd()<.06?.4+rnd()*.5:0));w.push(x);sum+=x;}
const idx=new Uint16Array(S),prof=new Float32Array(S),hump=new Float32Array(S),sh=new Float32Array(N),tr=new Float32Array(N),tb=new Float32Array(N),ph=new Uint16Array(N);let p=0;
for(let i=0;i<N;i++){const e=p+w[i]/sum*S,k=rnd();sh[i]=.94+rnd()*.1-(k<.07?.06:0)+(k>.95?.04:0);tr[i]=1+(rnd()-.5)*.03;tb[i]=1+(rnd()-.5)*.07;ph[i]=rnd()*S;for(let x=Math.round(p);x<Math.round(e)&&x<S;x++){const sn=Math.sin(PI*(x+.5-p)/(e-p));idx[x]=i;prof[x]=Math.pow(sn,.4);hump[x]=sn;} p=e;}
return{idx,prof,hump,sh,tr,tb,ph,bend:wave([[2,1],[5,.6],[13,.35],[31,.2]],S/N*.34),hea:wave([[3,1],[7,.8],[17,.7],[41,.5],[97,.4]],.024)};};
const X=axis(),Y=axis(),slubs=[],ns=Math.round(520*(S/2048)*(S/2048)),c0=S/N,ys=Array.from({length:36},()=>rnd()*S),yn=k=>{const u=rnd();return u<.55?ys[k+(18*Math.pow(u/.55,1.7)|0)]+(rnd()-.5)*c0*.5:rnd()*S;};
for(let i=0;i<ns;i++){const vert=rnd()<.55,lr=rnd(),L2=c0*(1.7+Math.pow(lr,5)*19+lr*3),T2=c0*(.55+rnd()*.5),cx=vert?yn(0):rnd()*S,cy=vert?rnd()*S:yn(18),amp=.14+Math.pow(rnd(),1.6)*.66;slubs.push([vert,L2,T2,cx,cy,amp]);}
return{X,Y,slubs,rnd};}
/* the grain is a running sequence, one step per pixel: this jumps straight to step n of it */
const jump=n=>{let h=9,a=1664525,c=1013904223;for(;n;n=Math.floor(n/2)){if(n&1) h=(Math.imul(h,a)+c)>>>0;c=Math.imul(c,a+1)>>>0;a=Math.imul(a,a)>>>0;} return h;};
/* rows y0 to y1: their colors, and which way each pixel faces (that needs the heights one row further on both sides) */
function band(S,N,base,y0,y1){const{X,Y,slubs}=plan(S,N),M=S-1,hex=parseInt(base.slice(1),16),B=[hex>>16&255,hex>>8&255,hex&255],R=y1-y0+2,hgt=new Float32Array(S*R),d=new Uint8ClampedArray(S*R*4);
for(let r=0,k=0;r<R;r++){const y=(y0-1+r)&M;let h32=jump(y*S);for(let x=0;x<S;x++,k++){const xs=(x+X.bend[y]+X.bend[(y*2+x*3+511)&M]*.6+S)&M,ys=(y+Y.bend[x]+Y.bend[(x*2+y*3+255)&M]*.6+S)&M,i=X.idx[xs],j=Y.idx[ys],px=X.prof[xs],py=Y.prof[ys],top=(i+j)&1,a=px*(top?.6+.4*Y.hump[ys]:.6-.4*Y.hump[ys]),b=py*(top?.6-.4*X.hump[xs]:.6+.4*X.hump[xs]),warp=a>=b,h=warp?a:b;
h32=(Math.imul(h32,1664525)+1013904223)>>>0;const grain=(h32>>>8)/16777216-.5;let m=warp?Math.imul(i,374761393)+Math.imul(ys>>2,668265263):Math.imul(j,374761393)+Math.imul(xs>>2,668265263)+12345;m=Math.imul(m^(m>>>13),1274126177);const fib=((m^(m>>>16))>>>8)/16777216-.5,hea=warp?X.hea[(ys+X.ph[i])&M]:Y.hea[(xs+Y.ph[j])&M],v=(warp?X.sh[i]:Y.sh[j]*.985)*(.9+.1*h)*(1+hea+fib*.075+grain*.05)*(1-.32*(1-px)*(1-py)),o=k*4;hgt[k]=h+fib*.14+grain*.1;
d[o]=Math.min(255,B[0]*v*(warp?X.tr[i]:Y.tr[j]));d[o+1]=Math.min(255,B[1]*v);d[o+2]=Math.min(255,B[2]*v*(warp?X.tb[i]:Y.tb[j]));d[o+3]=255;}}
for(const[vert,L2,T2,cx,cy,amp] of slubs){const x0s=Math.floor(-(vert?T2:L2)),x1s=-x0s,y0s=Math.floor(-(vert?L2:T2)),y1s=-y0s;for(let yy=y0s;yy<=y1s;yy++){const r=(((cy+yy)|0)-y0+1+S)&M;if(r>=R) continue;for(let xx=x0s;xx<=x1s;xx++){const a=(vert?yy:xx)/L2,b=(vert?xx:yy)/T2,e=1-a*a-b*b;if(e<=0) continue;const w=e*e*amp,k=r*S+(((cx+xx)|0)&M),o=k*4,lift=1+.24*w-(b>.35?.14*w:0);hgt[k]+=1.3*w;d[o]=Math.min(255,d[o]*lift);d[o+1]=Math.min(255,d[o+1]*lift);d[o+2]=Math.min(255,d[o+2]*lift);}}}
const e=new Uint8ClampedArray(S*(R-2)*4),K=1.7;for(let r=1,o=0;r<R-1;r++) for(let x=0;x<S;x++,o+=4){const q=r*S,dx=(hgt[q+((x+1)&M)]-hgt[q+((x-1)&M)])*K,dy=(hgt[q+S+x]-hgt[q-S+x])*K,l=1/Math.sqrt(dx*dx+dy*dy+1);e[o]=(-dx*l*.5+.5)*255;e[o+1]=(dy*l*.5+.5)*255;e[o+2]=(l*.5+.5)*255;e[o+3]=255;}
return[d.slice(S*4,S*(R-1)*4),e];}
/* → the color canvas and the facing canvas straight away (still empty), and a promise for when they are filled */
export function weave(S,N,base){const mk=()=>{const c=document.createElement("canvas");c.width=c.height=S;return c;},c=mk(),n=mk(),g=c.getContext("2d"),gn=n.getContext("2d"),
done=(async()=>{const put=(y0,[a,b])=>{const h=a.length/S/4;g.putImageData(new ImageData(a,S,h),0,y0);gn.putImageData(new ImageData(b,S,h),0,y0);},
W=Math.max(1,Math.min(S>1024?4:2,(navigator.hardwareConcurrency||2)-1)),H=S/W|0;
await Promise.all(Array.from({length:W},(_,i)=>{const y0=i*H,y1=i===W-1?S:y0+H;return new Promise((ok,no)=>{const w=new Worker(import.meta.url,{type:"module"}),t=setTimeout(no,6000);w.onmessage=e=>{clearTimeout(t);w.terminate();put(y0,e.data);ok();};w.onerror=()=>{clearTimeout(t);w.terminate();no();};w.postMessage([S,N,base,y0,y1]);}).catch(async()=>{for(let y=y0;y<y1;y+=64){put(y,band(S,N,base,y,Math.min(y1,y+64)));await new Promise(r=>setTimeout(r,0));}});}));
const{rnd}=plan(S,N),fl=(S/2048)*(S/2048),c8=S/N;g.lineWidth=1;g.lineCap="round";for(let i=0;i<2600*fl;i++){const x=rnd()*S,y=rnd()*S,a=rnd()*6.283,l=c8*(.4+rnd()*1.1),k=(rnd()-.5)*l;g.strokeStyle=`rgba(255,252,244,${(.1+rnd()*.16).toFixed(2)})`;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(a)*l*.5-Math.sin(a)*k,y+Math.sin(a)*l*.5+Math.cos(a)*k,x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();}
for(let q=0;q<1700*fl;q++){const k=rnd(),vert=rnd()<.5,len=k<.25?1+rnd()*2:4+rnd()*rnd()*c8*9,th=k<.25?1+rnd()*2:1+rnd()*c8*.45,x=rnd()*S,y=rnd()*S;g.fillStyle=rnd()<.55?`rgba(72,56,36,${(.1+rnd()*rnd()*.4).toFixed(2)})`:`rgba(255,252,242,${(.12+rnd()*.3).toFixed(2)})`;vert?g.fillRect(x,y,th,len):g.fillRect(x,y,len,th);}
})();return{S,base,c,n,done};}
if(typeof document==="undefined") onmessage=e=>{const r=band(...e.data);postMessage(r,r.map(a=>a.buffer));};
