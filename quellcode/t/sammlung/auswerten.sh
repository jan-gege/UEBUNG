#!/bin/bash
# Aufruf: [HALF=0|1] [KINDS=…] ./auswerten.sh ORDNER NAME [anderer core2.js]   → Tabelle: wie oft „Gut/Fast/Nochmal“ und welche Meldungen je Art
for k in 0 1 2 3; do node "$(dirname "$0")/auswerten.js" $1 $k 4 $1/r_$2_$k.json $3 & done; wait
node -e '
const fs=require("fs");const [SP,n]=process.argv.slice(1);let R=[];for(let k=0;k<4;k++)R=R.concat(JSON.parse(fs.readFileSync(SP+"/r_"+n+"_"+k+".json")));fs.writeFileSync(SP+"/r_"+n+".json",JSON.stringify(R));
const K=[...new Set(R.map(r=>r.kind))];console.log("Art".padEnd(9),"  n   gut  fast nochmal | häufigste Meldungen");
for(const k of K){const r=R.filter(x=>x.kind===k),c=l=>(100*r.filter(x=>x.level===l).length/r.length).toFixed(0).padStart(4)+"%";const m={};r.forEach(x=>x.keys.forEach(q=>m[q]=(m[q]||0)+1));console.log(k.padEnd(9),String(r.length).padStart(3),c("gut"),c("fast"),c("nochmal"),"|",Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,7).map(([a,b])=>a+" "+(100*b/r.length).toFixed(0)+"%").join(", "));}' $1 $2
