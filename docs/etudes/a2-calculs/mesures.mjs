// Mesures ERS 2025-2028 d'une grand-voile plane. Repère : u le long du guindant depuis l'amure, v perpendiculaire vers la chute.
// Une voile = { L, rake, drop, w(h), kink } : rangée h dessinée à l'horizontale, longueur w(h), abaissée de drop·s·(1-h), comme drape() sans creux.
export const L=9.14;
const tab=[[0,3.81],[.25,3.24],[.5,2.48],[.75,1.45],[.875,.79],[1,.16]];
const herm=(droit)=>(h)=>{let i=1;while(i<tab.length-1&&tab[i][0]<h)i++;const a=tab[i-1],b=tab[i],p=tab[i-2]??a,q=tab[i+1]??b,d=b[0]-a[0],t=(h-a[0])/d;
 let m1=((b[1]-p[1])/(b[0]-p[0]))*d,m2=((q[1]-a[1])/(q[0]-a[0]))*d;if(droit){const s=(tab[1][1]-tab[0][1])/tab[1][0];if(i===1)m1=m2=s*d;if(i===2)m1=s*d}
 return(2*t**3-3*t*t+1)*a[1]+(t**3-2*t*t+t)*m1+(3*t*t-2*t**3)*b[1]+(t**3-t*t)*m2};
export const chuteActuelle=herm(false),chuteDroite=herm(true);
export function voile({w,drop,rake=.061,feuille=false,G=L}){ // feuille : repère de peinture, angle droit
 const [cr,sr]=[Math.cos(rake),Math.sin(rake)];
 return(h,s)=>{const c=w(h)*s;if(feuille)return[h*G,c];const y=-drop*s*(1-h);return[h*G+y*cr+c*sr,c*cr-y*sr]}} // projection sur le guindant et sa perpendiculaire
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const root=(f,a,b)=>{let fa=f(a);for(let i=0;i<60;i++){const m=(a+b)/2,fm=f(m);if(fa*fm<=0)b=m;else{a=m;fa=fm}}return(a+b)/2};
export function mesure(P,lattes=[.2075,.38,.58,.785]){
 const H=P(1,0),K=P(0,1),T=P(0,0),A=P(1,1),c=h=>P(h,1);
 const milieu=(a,b,x,y)=>root(h=>D(c(h),a)-D(c(h),b),x,y);
 // point de drisse : intersection du guindant et de la perpendiculaire passant par le point le plus haut
 const haut=Math.max(H[0],A[0]);const HP=[haut,0];
 const h2=milieu(HP,K,.3,.7),h1=milieu(c(h2),K,.05,h2),h3=milieu(HP,c(h2),h2,.95),h7=milieu(HP,c(h3),h3,.99);
 const sail=(a,b)=>{const p=c(a),q=c(b),l=D(p,q);let m=-1,at=0;for(let i=1;i<400;i++){const h=a+(b-a)*i/400,r=c(h);const e=((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]))/l;if(e>m){m=e;at=h}}return[m*1000,at]};
 const e=.025/L;let S=0;const N=400;const bord=[];for(let i=0;i<=N;i++)bord.push(P(i/N,0));for(let i=N;i>=0;i--)bord.push(P(i/N,1));
 for(let i=0;i<bord.length;i++){const p=bord[i],q=bord[(i+1)%bord.length];S+=p[0]*q[1]-q[0]*p[1]}
 // rayon de courbure le plus petit et sens de courbure de la chute
 let kmax=0,creux=0;for(let i=2;i<N-1;i++){const[p,q,r]=[c((i-1)/N),c(i/N),c((i+1)/N)];const a=Math.atan2(q[1]-p[1],q[0]-p[0]),b=Math.atan2(r[1]-q[1],r[0]-q[0]);const k=(b-a)/((D(p,q)+D(q,r))/2);kmax=Math.max(kmax,-k);creux=Math.max(creux,k)}
 const ang=Math.acos((K[0]*1)/D(T,K))*180/Math.PI;
 return{angle:ang,guindant:D(T,HP),bordure:D(T,K),chute:D(HP,K),bordCourbe:(()=>{let d=0;for(let i=0;i<N;i++)d+=D(c(i/N),c((i+1)/N));return d})(),
  quart:c(h1)[1],mi:c(h2)[1],troisquarts:c(h3)[1],septhuit:c(h7)[1],tetiere:D(HP,A),surface:Math.abs(S/2),
  saillieBas:sail(0,lattes[0]-e),saillieHaut:sail(lattes[3]+e,1),lattes:lattes.map(h=>D(K,c(h))),latteHaut:D(HP,c(lattes[3])),courbureMax:kmax,creux,ecoute:K,hq:[h1,h2,h3,h7]}}
