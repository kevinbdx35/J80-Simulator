// A2 — grille de lecture des trois mesures. Calcul seulement, à partir du gabarit de mesures.mjs (étude précédente). node grille.mjs
import{voile,mesure,chuteDroite as d}from'./mesures.mjs';
const F=(x,n=3)=>x.toFixed(n);const cher=(f,x,y,c)=>{for(let i=0;i<60;i++){const m=(x+y)/2;f(m)>c?y=m:x=m}return(x+y)/2};
// 1. triangle pur : guindant réel G (entre point d'amure et point de drisse), bordure B, chute C → angle au point d'amure
const ang=(G,B,C)=>Math.acos((G*G+B*B-C*C)/(2*G*B))*180/Math.PI;
console.log('1. Triangle pur, bordure 3,810 m : angle guindant-bordure (°) selon la chute et l\'écart de têtière sous la marque (guindant = 9,144 − écart)');
console.log('   écart (cm)   '+[0,4,8,12,18].map(x=>String(x).padStart(6)).join(''));
for(const C of[9.78,9.76,9.74,9.72,9.70])console.log('   chute '+F(C,2)+'  '+[0,4,8,12,18].map(e=>F(ang(9.144-e/100,3.81,C),2).padStart(6)).join(''));
console.log('   sensibilités : 1 cm de chute ↔',F(ang(9.144,3.81,9.78)-ang(9.144,3.81,9.77),3),'° ; 1 cm de têtière ↔',F(ang(9.134,3.81,9.78)-ang(9.144,3.81,9.78),3),'° ; 1 cm de bordure ↔',F(ang(9.144,3.80,9.78)-ang(9.144,3.81,9.78),3),'° ; 1° ↔',F(3.81*Math.PI/180*100,1),'cm au bout de bôme');
// 2. gabarit du dessin : descente du bout de bôme (cm, bateau droit) qui donne la chute C, selon l'écart de têtière et la quête
for(const r of[.061,.072]){console.log(`2. Gabarit du dessin, quête ${r} rad : descente du bout de bôme sous le vit-de-mulet (cm) ; plan = 20`);
 console.log('   écart (cm)   '+[0,4,8,12,18].map(x=>String(x).padStart(6)).join(''));
 for(const C of[9.78,9.76,9.74,9.72,9.70])console.log('   chute '+F(C,2)+'  '+[0,4,8,12,18].map(e=>F(100*cher(p=>mesure(voile({w:d,drop:p,rake:r,G:9.14-e/100})).chute,-.4,.6,C),1).padStart(6)).join(''))}
// 3. chute que donnerait le dessin pour une bôme et une têtière mesurées
console.log('3. Chute du gabarit (m) selon la descente de bôme mesurée (cm, lignes) et l\'écart de têtière (cm, colonnes), quête 0,061');
console.log('   écart (cm)   '+[0,4,8,12,18].map(x=>String(x).padStart(7)).join(''));
for(const p of[5,10,15,20,25])console.log('   bôme '+String(p).padStart(3)+'     '+[0,4,8,12,18].map(e=>F(mesure(voile({w:d,drop:p/100,rake:.061,G:9.14-e/100})).chute,3).padStart(7)).join(''));
// 4. têtière : largeur 152 au lieu de 160, effet sur les autres cotes de V0
const tab=(k)=>(h)=>d(h)-(.16-k)*Math.max(0,(h-.875)/.125);for(const k of[.16,.152,.15]){const m=mesure(voile({w:tab(k),drop:.2}));console.log(`4. têtière ${k} : mesurée ${F(m.tetiere)} chute ${F(m.chute)} 7/8 ${F(m.septhuit)} surface ${F(m.surface)} saillie haut ${F(m.saillieHaut[0],1)} mm`)}
