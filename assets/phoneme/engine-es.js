/* Sonoro ES phoneme engine (Spanish fork of the Sonoro EN engine).
   Spanish sounds are mapped onto the model's phoneme inventory
   (a e i o u, ñ=/nj/, rr=/rr/, j=/x/, ll=/ʝ/, seseo c/z=/s/ with
   Spain /θ/ as an accepted variant). Model chunks load lazily from
   the Sonoro EN site so the model is not duplicated in this repo.
   Acoustic model: OpenGOP DistilHuBERT selective-int8 encoder + Mini-GOPT
   scorer (Apache-2.0), with convolution/scorer weights stored in FP16 and
   cast back to FP32 inside the ONNX graphs. Pronunciations: CMUdict subset
   (BSD-2-Clause) plus morphology and letter-to-sound fallback. Alignment,
   GOP-AF and feature construction follow the OpenGOP browser reference.
   Everything runs on this device; no audio or model request leaves it. */
(function(){
"use strict";
var PHONES=["AA","AE","AH","AO","AW","AY","B","CH","D","DH","EH","ER","EY","F","G","HH","IH","IY","JH","K","L","M","N","NG","OW","OY","P","R","S","SH","T","TH","UH","UW","V","W","Y","Z","ZH"];
var BLANK=0,SIL=1,UNK=2,PHONE_OFFSET=3,VOCAB=42,NEG=-1e30;
var PHONE_ID={"<blk>":0,"<sil>":1,"<unk>":2};
PHONES.forEach(function(p,i){PHONE_ID[p]=PHONE_OFFSET+i});
var VOWELS={AA:1,AE:1,AH:1,AO:1,AW:1,AY:1,EH:1,ER:1,EY:1,IH:1,IY:1,OW:1,OY:1,UH:1,UW:1};
var IPA={AA:"a",AE:"a",AH:"a",AO:"o",AW:"au",AY:"ai",B:"b",CH:"tʃ",D:"d",DH:"ð",EH:"e",ER:"e",EY:"ei",F:"f",G:"ɡ",HH:"x",IH:"i",IY:"i",JH:"ʝ",K:"k",L:"l",M:"m",N:"n",NG:"ŋ",OW:"o",OY:"oi",P:"p",R:"ɾ",S:"s",SH:"ʃ",T:"t",TH:"θ",UH:"u",UW:"u",V:"β",W:"w",Y:"ʝ",Z:"s",ZH:"ʒ"};
var ALIASES={AX:"AH",AXR:"ER",IX:"IH",UX:"UW",EL:"L",EM:"M",EN:"N",DX:"D",NX:"N",Q:"T",WH:"W",H:"HH"};

/* ---------- Spanish grapheme-to-phoneme ----------
   Seseo default (Latin America / most learners): c(e,i),z -> /s/, with
   Spain /θ/ kept as an accepted variant the aligner may choose.
   ll -> /ʝ/ (variant /dʒ/-like JH), ñ -> N Y, rr -> R R (trill needs
   more frames than the tap in pero), j and g(e,i) -> HH (/x/),
   h silent, b/v -> B (intervocalic β variant V), d intervocalic -> DH
   variant, g intervocalic -> G. Weak vowels i/u before a strong vowel
   become glides Y/W; after a strong vowel they form diphthongs.
   Stress: written accent wins; else penultimate if the word ends in a
   vowel, -n or -s; else final. */
var ES_VOWEL={a:"AA",e:"EH",i:"IY",o:"OW",u:"UW","á":"AA","é":"EH","í":"IY","ó":"OW","ú":"UW","ü":"UW"};
var ES_STRONG={a:1,e:1,o:1,"á":1,"é":1,"ó":1,"í":1,"ú":1};
var ES_LOAN={"email":"IY0 M EY1 L","online":"OW0 N L AY1 N","web":"W EH1 B","wifi":"W IY1 F IY0","app":"AA1 P","chat":"CH AA1 T","marketing":"M AA1 R K EH0 T IH0 NG","software":"S OW1 F T W EH0 R","internet":"IH0 N T EH0 R N EH1 T","show":"SH OW1","ticket":"T IY1 K EH0 T","quiz":"K IY1 S","jazz":"JH AA1 S","chef":"CH EH1 F","club":"K L UW1 B","video":"B IY1 D EH0 OW0","vídeo":"B IY1 D EH0 OW0","radio":"R R AA1 DH Y OW0","taxi":"T AA1 K S IY0","hotel":"OW0 T EH1 L"}; /* sonoro-g2p-class-v1 */
function esG2P(word,spain){
  var w=String(word||"").toLowerCase().replace(/[^a-záéíóúüñ]/g,"");
  if(ES_LOAN[w])return ES_LOAN[w].split(" ");
  if(!w)return["AA0"];
  var out=[],i=0;
  function isV(c){return !!ES_VOWEL[c]}
  while(i<w.length){
    var c=w[i],n=w[i+1]||"",n2=w[i+2]||"";
    if(c==="c"&&n==="h"){out.push("CH");i+=2;continue}
    if(c==="l"&&n==="l"){out.push(spain?"JH":"Y");i+=2;continue}
    if(c==="r"&&n==="r"){out.push("R","R");i+=2;continue}
    if(c==="q"&&n==="u"){out.push("K");i+=2;continue}
    if(c==="g"&&n==="u"&&(n2==="e"||n2==="i"||n2==="é"||n2==="í")){out.push("G");i+=2;continue}
    if(c==="g"&&n==="ü"){out.push("G","W");i+=2;continue}
    if(c==="h"){i++;continue}
    if(c==="ñ"){out.push("N","Y");i++;continue}
    if(c==="c"){out.push((n==="e"||n==="i"||n==="é"||n==="í")?(spain?"TH":"S"):"K");i++;continue}
    if(c==="z"){out.push(spain?"TH":"S");i++;continue}
    if(c==="g"){out.push((n==="e"||n==="i"||n==="é"||n==="í")?"HH":"G");i++;continue}
    if(c==="j"){out.push("HH");i++;continue}
    if(c==="x"){out.push("K","S");i++;continue}
    if(c==="b"||c==="v"){out.push(i>0&&isV(w[i-1])?"V":"B");i++;continue}
    if(c==="d"){out.push(i>0&&isV(w[i-1])&&isV(n)?"DH":"D");i++;continue}
    if(c==="y"){
      if(isV(n)){out.push("Y");i++;continue}
      /* es-audit3: final -y after a vowel is a diphthong (hoy, rey, estoy), not a second vowel */
      var prev=out[out.length-1];
      if(prev==="AA"){out[out.length-1]="AY";i++;continue}
      if(prev==="EH"){out[out.length-1]="EY";i++;continue}
      if(prev==="OW"){out[out.length-1]="OY";i++;continue}
      if(prev==="UW"){out[out.length-1]="W";out.push("IY");i++;continue}
      out.push("IY");i++;continue}
    if(c==="i"||c==="u"){
      /* glide before a strong vowel (diphthong onset), unless accented */
      if(isV(n)&&ES_STRONG[n]){out.push(c==="i"?"Y":"W");i++;continue}
      out.push(ES_VOWEL[c]);i++;continue}
    if(isV(c)){
      /* strong vowel + weak vowel = diphthong */
      if((n==="i"&&c!=="i")||(n==="u"&&c!=="u")){
        var dip={a:{i:"AY",u:"AW"},e:{i:"EY"},o:{i:"OY"}};
        if(dip[c]&&dip[c][n]){out.push(dip[c][n]);i+=2;continue}
        out.push(ES_VOWEL[c]);out.push(n==="i"?"Y":"W");i+=2;continue}
      out.push(ES_VOWEL[c]);i++;continue}
    var single={p:"P",t:"T",k:"K",f:"F",s:"S",m:"M",l:"L",w:"W",
      n:(n==="k"||n==="g"||n==="q"||(n==="c"&&"eiéíh".indexOf(n2)<0))?"NG":"N" /* sonoro-n-assimilation-v1 */,r:"R"};
    /* es-audit2-fix: word-initial r (rápido) and r after n/l/s is the
       trill, like rr; the engine used to expect a tap there while the
       rr drill taught the trill. */
    if(c==="r"&&(i===0||"nls".indexOf(w[i-1])>=0))out.push("R","R");
    else if(single[c])out.push(single[c]);
    i++;
  }
  if(!out.length)return["AA0"];
  /* stress */
  var vowelAt=[];out.forEach(function(p,k){if(VOWELS[p])vowelAt.push(k)});
  var stressed=vowelAt.length?vowelAt[vowelAt.length-1]:-1;
  var accented=-1,seen=0;
  for(var j=0;j<w.length;j++){
    if("áéíóú".indexOf(w[j])>=0){accented=seen;break}
    if(ES_VOWEL[w[j]]&&!( (w[j]==="i"||w[j]==="u")&&ES_STRONG[w[j+1]] ))seen++;
  }
  if(accented>=0&&vowelAt[accented]!=null)stressed=vowelAt[accented];
  else if(vowelAt.length>1&&/[aeiouáéíóúns]$/.test(w))stressed=vowelAt[vowelAt.length-2];
  return out.map(function(p,k){return VOWELS[p]?p+(k===stressed?"1":"0"):p});
}
function splitPhone(p){var m=/^([A-Z]+)([0-2])?$/.exec(String(p).trim().toUpperCase());
  return m?{base:m[1],stress:m[2]==null?-1:+m[2]}:{base:String(p).toUpperCase(),stress:-1}}
function basePhone(p){var b=splitPhone(p).base;var a=ALIASES[b]||b;return PHONE_ID[a]!=null?a:"<unk>"}
function phoneId(p){return PHONE_ID[basePhone(p)]}
function phoneIpa(p){var s=splitPhone(p);return IPA[s.base]||s.base.toLowerCase()}
function wordIpa(phones){var vowelIdx=[];phones.forEach(function(p,i){if(VOWELS[splitPhone(p).base])vowelIdx.push(i)});
  var marks={};if(vowelIdx.length>1)vowelIdx.forEach(function(pi,vi){var st=splitPhone(phones[pi]).stress;
    if(st!==1&&st!==2)return;var at=vi===0?0:(pi-vowelIdx[vi-1]===1?pi:pi-1);marks[at]=st===1?"ˈ":"ˌ"});
  return phones.map(function(p,i){return (marks[i]||"")+phoneIpa(p)}).join("")}
function resolveWord(word,variants,index){var phones=variants[index].slice();
  return{text:word.text,phones:phones,variants:variants,chosen:index,ipa:wordIpa(phones),
    phoneIds:phones.map(phoneId),basePhones:phones.map(basePhone),
    stress:phones.map(function(p){return splitPhone(p).stress}),
    syllables:phones.filter(function(p){return VOWELS[splitPhone(p).base]}).length,source:word.source}}
function makeWord(display){
  var variants=[esG2P(display,false)];
  /* Spanish pure vowels sit between English categories; offer the
     aligner an alternate-vowel variant and let acoustics choose. */
  var ALT={AA:"AH",EH:"EY",OW:"AO",IY:"IH",UW:"UH"};
  var alt=variants[0].map(function(p){var sp=splitPhone(p);
    return ALT[sp.base]?ALT[sp.base]+(sp.stress<0?"":sp.stress):p});
  if(alt.join(" ")!==variants[0].join(" "))variants.push(alt);
  /* acoustic variants: trill rr ~ taps (D R), soft b/d ~ stops */
  var soft=[];for(var k=0;k<variants[0].length;k++){
    if(variants[0][k]==="R"&&variants[0][k+1]==="R"){soft.push("D","R");k++}
    else if(variants[0][k]==="V")soft.push("B");
    else if(variants[0][k]==="DH")soft.push("D");
    else soft.push(variants[0][k])}
  if(soft.join(" ")!==variants[0].join(" "))variants.push(soft);
  var spain=esG2P(display,true);
  if(spain.join(" ")!==variants[0].join(" "))variants.push(spain);
  return resolveWord({text:display,variants:variants,source:"spanish-g2p"},variants,0)}
var ES_NUMBERS={0:"cero",1:"uno",2:"dos",3:"tres",4:"cuatro",5:"cinco",6:"seis",7:"siete",8:"ocho",9:"nueve",10:"diez",11:"once",12:"doce",13:"trece",14:"catorce",15:"quince",16:"dieciséis",17:"diecisiete",18:"dieciocho",19:"diecinueve",20:"veinte",30:"treinta",40:"cuarenta",50:"cincuenta",60:"sesenta",70:"setenta",80:"ochenta",90:"noventa",100:"cien",1000:"mil"};
function phonemize(text){var tokens=String(text||"").match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+|\d+/g)||[],words=[];
  tokens.forEach(function(tok){
    if(/^\d+$/.test(tok)){var n=parseInt(tok,10);
      if(ES_NUMBERS[n])words.push(makeWord(ES_NUMBERS[n]));
      else String(tok).split("").forEach(function(d){words.push(makeWord(ES_NUMBERS[d]||d))});}
    else words.push(makeWord(tok))});return words}

/* ---------- CTC alignment and GOP ---------- */
function logAdd(a,b){if(a<=NEG/2)return b;if(b<=NEG/2)return a;var m=Math.max(a,b);
  return m+Math.log(Math.exp(a-m)+Math.exp(b-m))}
function logSum(values){var m=NEG;for(var i=0;i<values.length;i++)if(values[i]>m)m=values[i];
  if(m<=NEG/2)return NEG;var s=0;for(var j=0;j<values.length;j++)s+=Math.exp(values[j]-m);return m+Math.log(s)}
function logSoftmax(logits,frames){var out=new Float64Array(frames*VOCAB);
  for(var t=0;t<frames;t++){var off=t*VOCAB,max=-Infinity,i;
    for(i=0;i<VOCAB;i++)if(logits[off+i]>max)max=logits[off+i];
    var sum=0;for(i=0;i<VOCAB;i++)sum+=Math.exp(logits[off+i]-max);
    var lse=max+Math.log(sum);for(i=0;i<VOCAB;i++)out[off+i]=logits[off+i]-lse}return out}
function minFrames(ids){var extra=0;for(var i=0;i<ids.length-1;i++)if(ids[i]===ids[i+1])extra++;return ids.length+extra}
function ctcLogLik(logp,frames,ids,startFrame,endFrame){
  startFrame=Math.max(0,startFrame||0);endFrame=Math.min(frames,endFrame==null?frames:endFrame);
  var T=endFrame-startFrame,L=ids.length;if(T<=0)return NEG;
  if(!L){var total=0;for(var t=0;t<T;t++)total+=logp[(startFrame+t)*VOCAB+BLANK];return total}
  if(minFrames(ids)>T)return NEG;
  var states=2*L+1,ext=new Int32Array(states),skip=new Uint8Array(states),s;
  ext.fill(BLANK);for(s=0;s<L;s++)ext[2*s+1]=ids[s];
  for(s=3;s<states;s+=2)if(ext[s]!==ext[s-2])skip[s]=1;
  var prev=new Float64Array(states),cur=new Float64Array(states);prev.fill(NEG);
  prev[0]=logp[startFrame*VOCAB+ext[0]];if(states>1)prev[1]=logp[startFrame*VOCAB+ext[1]];
  for(var f=1;f<T;f++){var off=(startFrame+f)*VOCAB;
    for(s=0;s<states;s++){var v=prev[s];if(s>0)v=logAdd(v,prev[s-1]);
      if(skip[s])v=logAdd(v,prev[s-2]);cur[s]=v+logp[off+ext[s]]}
    var tmp=prev;prev=cur;cur=tmp}
  return states===1?prev[0]:logAdd(prev[states-1],prev[states-2])}
function gopAf(logp,frames,ids){var L=ids.length,out=new Float32Array(L);
  if(!L||!frames||minFrames(ids)>frames)return{fullLL:NEG,gop:out};
  var states=2*L+1,ext=new Int32Array(states),skipF=new Uint8Array(states),skipB=new Uint8Array(states),s,t;
  ext.fill(BLANK);for(s=0;s<L;s++)ext[2*s+1]=ids[s];
  for(s=3;s<states;s+=2)if(ext[s]!==ext[s-2])skipF[s]=1;
  for(s=1;s<states-2;s+=2)if(ext[s]!==ext[s+2])skipB[s]=1;
  var fwd=new Float64Array(frames*states),bwd=new Float64Array(frames*states);
  fwd.fill(NEG);fwd[0]=logp[ext[0]];if(states>1)fwd[1]=logp[ext[1]];
  for(t=1;t<frames;t++){var off=t*VOCAB,row=t*states,prow=(t-1)*states;
    for(s=0;s<states;s++){var v=fwd[prow+s];if(s>0)v=logAdd(v,fwd[prow+s-1]);
      if(skipF[s])v=logAdd(v,fwd[prow+s-2]);fwd[row+s]=v+logp[off+ext[s]]}}
  var last=(frames-1)*states,fullLL=states===1?fwd[last]:logAdd(fwd[last+states-1],fwd[last+states-2]);
  if(fullLL<=NEG/2)return{fullLL:fullLL,gop:out};
  if(L===1){var blank=0;for(t=0;t<frames;t++)blank+=logp[t*VOCAB+BLANK];
    out[0]=blank<=NEG/2?0:fullLL-blank;return{fullLL:fullLL,gop:out}}
  bwd.fill(NEG);bwd[last+states-1]=logp[(frames-1)*VOCAB+ext[states-1]];
  bwd[last+states-2]=logp[(frames-1)*VOCAB+ext[states-2]];
  for(t=frames-2;t>=0;t--){var off2=t*VOCAB,row2=t*states,nrow=(t+1)*states;
    for(s=0;s<states;s++){var v2=bwd[nrow+s];if(s<states-1)v2=logAdd(v2,bwd[nrow+s+1]);
      if(skipB[s])v2=logAdd(v2,bwd[nrow+s+2]);bwd[row2+s]=v2+logp[off2+ext[s]]}}
  var terms=new Float64Array(frames),i;
  terms[0]=bwd[3];for(t=1;t<frames;t++)terms[t]=fwd[(t-1)*states]+bwd[t*states+3];
  var removed=logSum(terms);out[0]=removed<=NEG/2?0:fullLL-removed;
  var mid=new Float64Array(Math.max(1,frames-1));
  for(i=1;i<L-1;i++){if(frames<=1){out[i]=0;continue}mid.fill(NEG);
    var distinct=ids[i-1]!==ids[i+1];
    for(t=1;t<frames;t++){var prow2=(t-1)*states;
      var left=distinct?logAdd(fwd[prow2+2*i],fwd[prow2+2*i-1]):fwd[prow2+2*i];
      mid[t-1]=left+bwd[t*states+2*i+3]}
    removed=logSum(mid);out[i]=removed<=NEG/2?0:fullLL-removed}
  var endTerms=new Float64Array(2);
  endTerms[0]=fwd[last+2*L-3];endTerms[1]=fwd[last+2*L-2];
  removed=logSum(endTerms);out[L-1]=removed<=NEG/2?0:fullLL-removed;
  return{fullLL:fullLL,gop:out}}
function viterbiSpans(logp,frames,ids){var L=ids.length;
  if(!L)return[];if(!frames)return ids.map(function(){return[0,0]});
  if(minFrames(ids)>frames)return ids.map(function(_,i){
    var a=Math.floor(i*frames/L),b=Math.max(a+1,Math.floor((i+1)*frames/L));return[a,Math.min(frames,b)]});
  var states=2*L+1,ext=new Int32Array(states);ext.fill(BLANK);
  for(var s=0;s<L;s++)ext[2*s+1]=ids[s];
  var score=new Float64Array(frames*states),back=new Uint8Array(frames*states);
  score.fill(NEG);score[0]=logp[ext[0]];if(states>1)score[1]=logp[ext[1]];
  for(var t=1;t<frames;t++){var off=t*VOCAB,row=t*states,prow=(t-1)*states;
    for(s=0;s<states;s++){var best=score[prow+s],choice=0;
      if(s>0&&score[prow+s-1]>best){best=score[prow+s-1];choice=1}
      if(s>=2&&ext[s]!==BLANK&&ext[s]!==ext[s-2]&&score[prow+s-2]>best){best=score[prow+s-2];choice=2}
      score[row+s]=best+logp[off+ext[s]];back[row+s]=choice}}
  var state=score[(frames-1)*states+states-1]>=score[(frames-1)*states+states-2]?states-1:states-2;
  var path=new Int32Array(frames);
  for(t=frames-1;t>=0;t--){path[t]=state;if(t>0)state=Math.max(0,state-back[t*states+state])}
  var spans=[];
  for(var i=0;i<L;i++){var target=2*i+1,start=-1,end=-1;
    for(t=0;t<frames;t++)if(path[t]===target){if(start<0)start=t;end=t}
    if(start>=0)spans.push([start,end+1]);
    else{var prevEnd=spans.length?spans[spans.length-1][1]:0;
      spans.push([Math.min(prevEnd,frames-1),Math.min(prevEnd+1,frames)])}}
  return spans}
function chooseVariants(logp,frames,words){
  /* Anchor each word's variant choice to its forced-alignment window, so a
     neighbouring word's sounds cannot win the comparison. */
  var ids=[];words.forEach(function(w){ids=ids.concat(w.phoneIds)});
  var spans=frames>0&&ids.length?viterbiSpans(logp,frames,ids):[];
  var before=0;
  return words.map(function(word){var chosen=word;
    if(word.variants.length>1&&frames>0&&spans.length){
      var first=spans[before],last=spans[before+word.phones.length-1];
      var start=Math.max(0,first[0]-4),end=Math.min(frames,last[1]+4);
      if(end-start<3){start=Math.max(0,start-3);end=Math.min(frames,end+3)}
      var best=-Infinity,bestIndex=0;
      word.variants.forEach(function(variant,vi){
        var ll=ctcLogLik(logp,frames,variant.map(phoneId),start,end);
        if(ll>best+1e-4){best=ll;bestIndex=vi}});
      chosen=resolveWord(word,word.variants,bestIndex)}
    before+=word.phones.length;return chosen})}

/* ---------- audio preparation and prosody ---------- */
function gainNormalise(pcm){var out=new Float32Array(pcm.length),sum=0,peak=0,i;
  for(i=0;i<pcm.length;i++){sum+=pcm[i]*pcm[i];peak=Math.max(peak,Math.abs(pcm[i]))}
  var rms=pcm.length?Math.sqrt(sum/pcm.length):0;
  if(rms<1e-4){for(i=0;i<pcm.length;i++)out[i]=Math.max(-0.99,Math.min(0.99,pcm[i]));return out}
  var gain=Math.min(Math.pow(10,-20/20)/rms,Math.pow(10,24/20),0.99/Math.max(peak,1e-7));
  for(i=0;i<pcm.length;i++)out[i]=Math.max(-0.99,Math.min(0.99,pcm[i]*gain));return out}
function zNormalise(pcm){var out=new Float32Array(pcm.length),mean=0,i;
  for(i=0;i<pcm.length;i++)mean+=pcm[i];mean=pcm.length?mean/pcm.length:0;
  var variance=0;for(i=0;i<pcm.length;i++)variance+=(pcm[i]-mean)*(pcm[i]-mean);
  var sd=Math.sqrt((pcm.length?variance/pcm.length:0)+1e-7);
  for(i=0;i<pcm.length;i++)out[i]=(pcm[i]-mean)/sd;return out}
function median(values){if(!values.length)return 0;var sorted=Float64Array.from(values).sort();
  var mid=sorted.length>>1;return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2}
function prosodyFrames(pcm,frames){var hop=320,win=640,energy=new Float32Array(frames),
  f0=new Float32Array(frames),voiced=new Float32Array(frames);
  energy.fill(-60);var hann=new Float32Array(win),i;
  for(i=0;i<win;i++)hann[i]=0.5-0.5*Math.cos(2*Math.PI*i/(win-1));
  var padded=new Float32Array(pcm.length+win);padded.set(pcm,win/2);
  var minLag=Math.floor(16000/450),maxLag=Math.min(win-1,Math.floor(16000/75));
  var windowed=new Float32Array(win);
  for(var frame=0;frame<frames;frame++){var start=frame*hop;if(start+win>padded.length)break;
    var sumSq=0,sum=0;for(i=0;i<win;i++){var v=padded[start+i];sumSq+=v*v;sum+=v}
    var rms=Math.sqrt(sumSq/win+1e-12);
    energy[frame]=Math.max(-60,20*Math.log10(Math.max(rms,1e-6)));
    if(rms<0.015)continue;var mean=sum/win,energyWin=0;
    for(i=0;i<win;i++){windowed[i]=(padded[start+i]-mean)*hann[i];energyWin+=windowed[i]*windowed[i]}
    if(energyWin<=1e-9)continue;var bestLag=0,bestCorr=-Infinity;
    for(var lag=minLag;lag<=maxLag;lag++){var corr=0;
      for(i=0;i<win-lag;i++)corr+=windowed[i]*windowed[i+lag];
      corr/=energyWin;if(corr>bestCorr){bestCorr=corr;bestLag=lag}}
    if(bestCorr>=0.45){f0[frame]=16000/(minLag+bestLag-minLag);f0[frame]=16000/bestLag;voiced[frame]=1}}
  return{energyDb:energy,f0Hz:f0,voiced:voiced}}
function decodeAudioBlob(blob){return blob.arrayBuffer().then(function(buffer){
  var AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)throw new Error("This browser cannot decode audio for phoneme scoring.");
  var ctx=new AC();
  return ctx.decodeAudioData(buffer.slice(0)).then(function(audio){
    var length=audio.length,mono=new Float32Array(length),channels=audio.numberOfChannels;
    for(var c=0;c<channels;c++){var data=audio.getChannelData(c);
      for(var i=0;i<length;i++)mono[i]+=data[i]/channels}
    var rate=audio.sampleRate;ctx.close();
    if(rate===16000)return mono;
    var outLength=Math.max(1,Math.round(length*16000/rate)),out=new Float32Array(outLength);
    for(var j=0;j<outLength;j++){var pos=j*rate/16000,idx=Math.floor(pos),frac=pos-idx;
      var a=mono[Math.min(idx,length-1)],b=mono[Math.min(idx+1,length-1)];out[j]=a+(b-a)*frac}
    return out},function(err){ctx.close();throw err})})}

/* ---------- feature construction ---------- */
function buildFeatures(logp,acoustic,frames,hidden,words,prosody){
  var ids=[];words.forEach(function(w){ids=ids.concat(w.phoneIds)});
  var total=ids.length,spans=viterbiSpans(logp,frames,ids),gopResult=gopAf(logp,frames,ids);
  var features=new Float32Array(total*52),embeddings=new Float32Array(total*hidden);
  var phoneIds=new BigInt64Array(total),meta=[],wordPhoneIndexes=[],cursor=0;
  words.forEach(function(word,wi){var indexes=[];
    word.phones.forEach(function(phone,pi){var k=cursor++;indexes.push(k);
      var span=spans[k],start=span[0],end=span[1];
      var wideStart=end-start<=1?Math.max(0,start-1):start;
      var wideEnd=end-start<=1?Math.min(frames,end+1):end;
      var id=ids[k],phoneIndex=Math.max(0,id-PHONE_OFFSET);phoneIds[k]=BigInt(id);
      var embStart=Math.max(0,Math.min(frames-1,start)),embEnd=Math.max(embStart+1,Math.min(frames,end));
      var inv=1/(embEnd-embStart);
      for(var f=embStart;f<embEnd;f++)for(var d=0;d<hidden;d++)
        embeddings[k*hidden+d]+=acoustic[f*hidden+d]*inv;
      var posterior=new Float64Array(39),weightTotal=0;
      for(f=wideStart;f<wideEnd;f++){var off=f*VOCAB;
        var speech=Math.max(1e-4,Math.min(1,1-Math.exp(logp[off+BLANK])-Math.exp(logp[off+SIL])));
        weightTotal+=speech;
        for(var q=0;q<39;q++)posterior[q]+=Math.exp(logp[off+PHONE_OFFSET+q])*speech}
      var maxLogp=NEG,blankFrames=0;
      for(f=start;f<end;f++){var o=f*VOCAB;if(logp[o+id]>maxLogp)maxLogp=logp[o+id];
        if(Math.exp(logp[o+BLANK])>0.7)blankFrames++}
      var bestLog=-Infinity,competingLog=-Infinity,competing=0,base=k*52;
      for(q=0;q<39;q++){var prob=Math.max(1e-9,Math.min(1,posterior[q]/Math.max(weightTotal,1e-9)));
        var lp=Math.log(prob);features[base+q]=lp;if(lp>bestLog)bestLog=lp;
        if(q!==phoneIndex&&lp>competingLog){competingLog=lp;competing=q}}
      var lpr=features[base+phoneIndex]-bestLog,lpm=features[base+phoneIndex]-competingLog;
      var canonicalProb=Math.exp(maxLogp),blankRatio=end>start?blankFrames/(end-start):1;
      var gop=gopResult.gop[k];
      var deleted=(gop<=0.15&&canonicalProb<0.25)||(gop<-0.5&&canonicalProb<0.45);
      var startMs=Math.round(start*20*10)/10,endMs=Math.round(end*20*10)/10;
      var durationMs=Math.max(0,endMs-startMs);
      var position=word.phones.length===1?3:pi===0?0:pi===word.phones.length-1?2:1;
      features[base+39]=Math.max(-15,Math.min(0,lpr));
      features[base+40]=Math.max(-15,Math.min(15,lpm));
      features[base+41]=Math.max(-15,Math.min(15,gop));
      features[base+42]=canonicalProb;features[base+43]=blankRatio;
      features[base+44]=Math.log1p(durationMs/100);features[base+45+position]=1;
      var stress=word.stress[pi];features[base+51]=stress===1?1:stress===2?0.5:0;
      var zs=deleted?Math.max(0,Math.min(0.45,0.35*Math.exp(Math.min(gop,0))))
        :Math.max(0,Math.min(2,2*(0.4*Math.exp(0.45*Math.min(lpr,0))
          +0.3/(1+Math.exp(-0.9*(lpm+0.5)))+0.3/(1+Math.exp(-0.65*(gop-0.5))))));
      meta[k]={lpr:lpr,lpm:lpm,gopAf:gop,canonicalProb:canonicalProb,blankRatio:blankRatio,
        isDeleted:deleted,competingPhone:deleted?"<del>":PHONES[competing],
        startFrame:start,endFrame:end,startMs:startMs,endMs:endMs,zsScore:zs};
    });wordPhoneIndexes.push(indexes)});
  var wordEnergy=new Float64Array(words.length),wordF0=new Float64Array(words.length);
  words.forEach(function(word,wi){var indexes=wordPhoneIndexes[wi];if(!indexes.length)return;
    var start=Math.max(0,Math.min(frames-1,meta[indexes[0]].startFrame));
    var end=Math.max(start+1,Math.min(frames,meta[indexes[indexes.length-1]].endFrame));
    var sum=0,pitches=[];for(var f=start;f<end;f++){sum+=prosody.energyDb[f];
      if(prosody.voiced[f]>0.5)pitches.push(prosody.f0Hz[f])}
    wordEnergy[wi]=sum/(end-start);wordF0[wi]=pitches.length?median(pitches):0});
  var prominence=new Float64Array(total),stressMargin=words.map(function(){return 1});
  words.forEach(function(word,wi){var stressed=[],unstressed=[];
    wordPhoneIndexes[wi].forEach(function(k,pi){var m=meta[k];
      var start=Math.max(0,Math.min(frames-1,m.startFrame));
      var end=Math.max(start+1,Math.min(frames,m.endFrame)),sum=0,pitches=[];
      for(var f=start;f<end;f++){sum+=prosody.energyDb[f];
        if(prosody.voiced[f]>0.5)pitches.push(prosody.f0Hz[f])}
      var energyDelta=sum/(end-start)-wordEnergy[wi],pitchDelta=0;
      if(pitches.length&&wordF0[wi]>1)pitchDelta=12*Math.log2(Math.max(median(pitches),1)/wordF0[wi]);
      var duration=Math.max(0,m.endMs-m.startMs);
      /* stress-calibration-v2: normalise duration for intrinsic vowel
         length (diphthongs/long vowels are naturally longer) and
         discount word-final lengthening on unstressed vowels, both of
         which inflated unstressed prominence and caused false alarms. */
      var intrinsic={AH:0.65,IH:0.75,UH:0.85,EH:0.9,ER:1,AA:1.05,AE:1.1,
        IY:1.1,AO:1.15,EY:1.15,UW:1.15,OW:1.2,AY:1.25,AW:1.3,OY:1.3}[word.basePhones[pi]]||1;
      prominence[k]=0.45*(energyDelta/5)+0.3*(pitchDelta/3)
        +0.25*Math.log1p(duration/(80*intrinsic));
      if(VOWELS[word.basePhones[pi]]&&word.stress[pi]===0
        &&!word.basePhones.slice(pi+1).some(function(b){return VOWELS[b]}))
        prominence[k]-=0.08;
      features[k*52+49]=Math.max(-3,Math.min(3,energyDelta/10));
      features[k*52+50]=Math.max(-3,Math.min(3,pitchDelta/6));
      if(VOWELS[word.basePhones[pi]]){if(word.stress[pi]===1)stressed.push(k);else if(word.stress[pi]===0)unstressed.push(k)}}); /* stress-calibration-v2: secondary stress (2) is not an unstressed rival */
    if(stressed.length&&unstressed.length){
      stressMargin[wi]=Math.max.apply(null,stressed.map(function(k){return prominence[k]}))
        -Math.max.apply(null,unstressed.map(function(k){return prominence[k]}))}});
  return{ids:ids,features:features,embeddings:embeddings,phoneIds:phoneIds,meta:meta,
    fullLL:gopResult.fullLL,stressMargin:stressMargin,wordPhoneIndexes:wordPhoneIndexes}}

/* ---------- lazy embedded model/runtime chunks ---------- */
var MANIFEST={"version": "opengop-distilhubert-int8-fp16storage-v1", "parts": [{"name": "encoder", "chunkStart": 0, "chunks": 34, "gzipBytes": 26703625, "rawBytes": 32624836, "sha256": "827a660cdb11da8e3dd5488544f57d5608e1063eb0989ec400bc2dd920e9e86c"}, {"name": "scorer", "chunkStart": 34, "chunks": 6, "gzipBytes": 4559445, "rawBytes": 5127616, "sha256": "ecd13cb40a479e2995d74ce93ec35f3323e8bcdb66668aa58e792b1f7f222bb8"}, {"name": "wasm", "chunkStart": 40, "chunks": 5, "gzipBytes": 3792479, "rawBytes": 14848852, "sha256": "4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d"}], "chunkCount": 45};
var loadPromise=null,sessions=null,assetBaseOverride="https://sichengformuse.github.io/speakup-english/assets/phoneme/";
function setAssetBase(base){assetBaseOverride=base||""}
function assetUrl(rel){if(assetBaseOverride)return new URL(rel.replace(/^assets\/phoneme\//,""),assetBaseOverride).href;
  if(window.__speakupAssetUrl)return window.__speakupAssetUrl(rel);
  return new URL(rel,document.baseURI).href}
function loadScript(rel){return new Promise(function(resolve,reject){
  var script=document.createElement("script");script.src=assetUrl(rel);script.async=false;
  script.onload=function(){script.remove();resolve()};
  script.onerror=function(){script.remove();reject(new Error("Could not load "+rel+" from this page."))};
  document.head.appendChild(script)})}
var BASE85_ALPHABET="!#%&()*+,-./0123456789:;=?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz{|";
var BASE85_LOOKUP={};for(var bi=0;bi<BASE85_ALPHABET.length;bi++)BASE85_LOOKUP[BASE85_ALPHABET[bi]]=bi;
function decodeBase85(text,expectedLength){var out=new Uint8Array(expectedLength),pos=0;
  for(var i=0;i<text.length;i+=5){var group=text.slice(i,i+5),value=0;
    for(var j=0;j<5;j++){var digit=j<group.length?BASE85_LOOKUP[group[j]]:84;
      if(digit==null)throw new Error("A phoneme model chunk is damaged.");
      value=value*85+digit}
    var bytes=group.length===5?4:group.length-1;
    for(var b=0;b<bytes&&pos<expectedLength;b++)
      out[pos++]=(value>>>((3-b)*8))&255}
  if(pos!==expectedLength)throw new Error("A phoneme model chunk has the wrong length.");
  return out}
function gunzip(bytes){if(typeof DecompressionStream==="undefined")
    return Promise.reject(new Error("This browser cannot unpack the phoneme model. Use current Chrome or Edge."));
  var stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer()}
function sha256Hex(buffer){if(!window.crypto||!crypto.subtle)return Promise.resolve("");
  return crypto.subtle.digest("SHA-256",buffer).then(function(digest){
    return Array.from(new Uint8Array(digest)).map(function(b){return b.toString(16).padStart(2,"0")}).join("")})}
function loadPart(part,progress,doneBytes,totalBytes){
  window.__speakupPhonemeChunks=window.__speakupPhonemeChunks||[];
  var indexes=[];for(var i=0;i<part.chunks;i++)indexes.push(part.chunkStart+i);
  var loaded=0;
  function loadBatch(offset){if(offset>=indexes.length)return Promise.resolve();
    var batch=indexes.slice(offset,offset+4);
    return Promise.all(batch.map(function(index){
      if(window.__speakupPhonemeChunks[index])return Promise.resolve();
      return loadScript("assets/phoneme/chunk-"+String(index).padStart(3,"0")+".js")
    })).then(function(){loaded+=batch.length;
      if(progress)progress({stage:"model",loadedBytes:doneBytes+part.gzipBytes*loaded/part.chunks,
        totalBytes:totalBytes,message:"Cargando el modelo de fonemas…"});
      return loadBatch(offset+4)})}
  return loadBatch(0).then(function(){
    var text=indexes.map(function(index){var chunk=window.__speakupPhonemeChunks[index];
      if(!chunk)throw new Error("Phoneme model chunk "+index+" did not load.");return chunk}).join("");
    indexes.forEach(function(index){window.__speakupPhonemeChunks[index]=null});
    return gunzip(decodeBase85(text,part.gzipBytes))}).then(function(buffer){
    if(buffer.byteLength!==part.rawBytes)throw new Error(part.name+" unpacked to the wrong size.");
    return sha256Hex(buffer).then(function(hash){
      if(hash&&part.sha256&&hash!==part.sha256)throw new Error(part.name+" failed its integrity check.");
      return buffer})})}
function ensureSessions(progress){if(sessions)return Promise.resolve(sessions);
  if(loadPromise)return loadPromise;
  var totalBytes=MANIFEST.parts.reduce(function(n,p){return n+p.gzipBytes},0),done=0,buffers={};
  loadPromise=loadScript("assets/phoneme/ort-glue.js").then(function(){
    return loadScript("assets/phoneme/ort.js")}).then(function(){
    if(!window.ort||!window.__speakupOrtGlue)throw new Error("The phoneme runtime did not start.");
    var chain=Promise.resolve();
    MANIFEST.parts.forEach(function(part){chain=chain.then(function(){
      return loadPart(part,progress,done,totalBytes).then(function(buffer){
        buffers[part.name]=buffer;done+=part.gzipBytes})})});
    return chain}).then(function(){
    if(progress)progress({stage:"compile",loadedBytes:totalBytes,totalBytes:totalBytes,
      message:"Iniciando el modelo de fonemas…"});
    ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.simd=true;
    ort.env.wasm.wasmBinary=new Uint8Array(buffers.wasm);
    return ort.InferenceSession.create(new Uint8Array(buffers.encoder),{executionProviders:["wasm"]})
      .then(function(encoder){
        return ort.InferenceSession.create(new Uint8Array(buffers.scorer),{executionProviders:["wasm"]})
          .then(function(scorer){sessions={encoder:encoder,scorer:scorer};return sessions})})
  }).catch(function(err){loadPromise=null;throw err});
  return loadPromise}

/* ---------- assessment ---------- */
var TIPS={"R:L":"La r española es un toque rápido de la lengua arriba; no la conviertas en l.",
"L:R":"Para la l, toca con la punta de la lengua detrás de los dientes de arriba.",
"HH:K":"La j/g(e,i) es un sonido fuerte de garganta /x/, no una k.",
"HH:G":"La j/g(e,i) necesita aire fuerte de garganta /x/.",
"Y:JH":"La ll/y es suave, como una y fuerte; no la hagas explotar.",
"JH:Y":"Suaviza la ll/y: sin explosión, solo fricción suave.",
"S:TH":"Con seseo, c/z suena /s/; no saques la lengua entre los dientes.",
"TH:S":"Si apuntas a España, c/z es /θ/ con la lengua entre los dientes.",
"B:V":"La b/v española no toca los dientes con el labio: es /b/ o suave /β/.",
"V:B":"Entre vocales la b/v se suaviza /β/, casi sin cerrar los labios.",
"D:DH":"Entre vocales la d se suaviza /ð/, como en «nada».",
"N:NG":"La ñ es /ɲ/: n + y juntas, como en «niño».",
"AA:EH":"La a española es pura y corta; no la cierres hacia e.",
"EH:AA":"La e española es pura y corta; no la abras hacia a.",
"IY:IH":"La i española es pura y tensa; no la relajes.",
"OW:AO":"La o española es pura y redonda, sin diptongo.",
"UW:UH":"La u española es pura y redonda; labios bien cerrados en círculo."};
function soundCategory(word,pi,phone){var base=word.basePhones[pi],last=pi===word.phones.length-1;
  var spelling=String(word.text||"").toLowerCase();
  if(base==="R")return"r-rr";
  if(base==="HH")return"j-g";
  if(base==="Y"||base==="JH")return spelling.indexOf("ñ")>=0?"ñ":"ll-y";
  if(base==="TH"||(base==="S"&&/[cz]/.test(spelling)))return"c-z-s";
  if(base==="B"||base==="V")return"b-v";
  if(VOWELS[base])return"vocales";
  if(last&&!VOWELS[base])return"final-consonant";
  if(pi>0&&!VOWELS[base]&&!VOWELS[word.basePhones[pi-1]])return"cluster";
  return"other"}
var SOUND_LABELS={"r-rr":"r / rr (pero vs perro)","j-g":"j / g(e,i) /x/","ñ":"ñ /ɲ/","ll-y":"ll / y","c-z-s":"c / z / s","b-v":"b / v","vocales":"Vocales puras a e i o u","final-consonant":"Consonantes finales","cluster":"Grupos de consonantes","word-stress":"Acento de la palabra","other":"Otros sonidos"};
function assessChunk(pcm,text,progress){var words=phonemize(text);
  if(!words.length)throw new Error("No hay texto para corregir.");
  var gained=gainNormalise(pcm),normalised=zNormalise(gained);
  return ensureSessions(progress).then(function(active){
    if(progress)progress({stage:"score",message:"Escuchando cada sonido…"});
    return active.encoder.run({input_values:new ort.Tensor("float32",normalised,[1,normalised.length])})
      .then(function(encoded){
        var logits=encoded.ctc_logits,acoustic=encoded.superb_frames;
        var frames=logits.dims[1],hidden=acoustic.dims[2];
        var logp=logSoftmax(logits.data,frames);
        words=chooseVariants(logp,frames,words);
        var built=buildFeatures(logp,acoustic.data,frames,hidden,words,prosodyFrames(gained,frames));
        var total=built.meta.length;
        return active.scorer.run({
          phone_features:new ort.Tensor("float32",built.features,[1,total,52]),
          phone_embeddings:new ort.Tensor("float32",built.embeddings,[1,total,hidden]),
          phone_ids:new ort.Tensor("int64",built.phoneIds,[1,total])}).then(function(scored){
          var phoneScores=scored.phone_scores.data,utt=scored.utt_scores.data;
          var stressProb=null;
          if(scored.word_stress_logits){stressProb=new Float32Array(total);
            for(var i=0;i<total;i++){var v=Math.max(-20,Math.min(20,scored.word_stress_logits.data[i]));
              stressProb[i]=1/(1+Math.exp(-v))}}
          return{words:words,built:built,phoneScores:phoneScores,utt:utt,frames:frames,
            stressProb:stressProb,logp:logp,durationSec:pcm.length/16000}})})})}
function findSplit(pcm,targetSample){var windowSize=1600,best=targetSample,bestEnergy=Infinity;
  var from=Math.max(windowSize,targetSample-4*16000),to=Math.min(pcm.length-windowSize,targetSample+4*16000);
  for(var centre=from;centre<=to;centre+=800){var energy=0;
    for(var i=centre-windowSize/2;i<centre+windowSize/2;i+=4)energy+=pcm[i]*pcm[i];
    if(energy<bestEnergy){bestEnergy=energy;best=centre}}return best}
function chunkPlan(pcm,text){var words=phonemize(text),duration=pcm.length/16000;
  if(duration<=50||words.length<12)return[{pcm:pcm,text:text,offsetSec:0}];
  var phoneCounts=words.map(function(w){return w.phones.length});
  var totalPhones=phoneCounts.reduce(function(a,b){return a+b},0);
  var chunks=[],wordStart=0,sampleStart=0,phonesBefore=0;
  while(wordStart<words.length){
    var remainingSec=(pcm.length-sampleStart)/16000;
    if(remainingSec<=42){chunks.push({pcm:pcm.slice(sampleStart),offsetSec:sampleStart/16000,
      text:words.slice(wordStart).map(function(w){return w.text}).join(" ")});break}
    var targetPhones=totalPhones*(sampleStart/pcm.length)+totalPhones*(34/duration);
    var wordEnd=wordStart,phones=phonesBefore;
    while(wordEnd<words.length-4&&phones<targetPhones){phones+=phoneCounts[wordEnd];wordEnd++}
    var targetSample=Math.round(pcm.length*phones/totalPhones);
    var split=findSplit(pcm,targetSample);
    chunks.push({pcm:pcm.slice(sampleStart,split),offsetSec:sampleStart/16000,
      text:words.slice(wordStart,wordEnd).map(function(w){return w.text}).join(" ")});
    phonesBefore=phones;wordStart=wordEnd;sampleStart=split}
  return chunks}
function heardPhonemes(logp,frames){var out=[],previous=-1;
  for(var t=0;t<frames;t++){var best=0,bestValue=-Infinity;
    for(var i=0;i<VOCAB;i++){var v=logp[t*VOCAB+i];if(v>bestValue){bestValue=v;best=i}}
    if(best!==previous&&best>=PHONE_OFFSET)out.push(IPA[PHONES[best-PHONE_OFFSET]]);
    previous=best}return out.join(" ")}
function clamp100(v){return Math.max(0,Math.min(100,Math.round(v)))}
/* ---------- calibration A/B (post-processing only) ----------
   The acoustic model, forced alignment and GOP features are identical
   for both variants. A = original scoring, reproduced exactly.
   B = calibrated: (1) a clearly-winning confusable competitor
   (think->sink, sheep->ship ...) caps that sound so one wrong sound
   cannot hide inside a word average; (2) unstressed vowels in short
   function words are pulled part-way toward "understandable" instead
   of being judged like stressed vowels; (3) when the trained scorer
   and the GOP score disagree strongly, GOP gets more weight;
   (4) word score weights the weakest sound more; (5) overall/accuracy
   pass through a monotone calibration curve fitted to the observed
   correct-sample range (native sample readings scored 77-94 under A;
   a correct reading should land in the high 80s/90s, a wrong passage
   stays capped by the mismatch rule). Both A and B overalls are
   computed on every report (shadow scoring) so the two can be
   compared honestly; Settings chooses which one is displayed. */
var calibrationVariant="B";
function setCalibration(v){calibrationVariant=(v==="A"||v==="C")?v:"B";return calibrationVariant}
function getCalibration(){return calibrationVariant}
var CONFUSABLE={"TH:S":1,"TH:T":1,"TH:F":1,"DH:D":1,"DH:Z":1,"IH:IY":1,"IY:IH":1,
 "AE:EH":1,"EH:AE":1,"UH:UW":1,"UW:UH":1,"V:W":1,"W:V":1,"L:R":1,"R:L":1,
 "SH:S":1,"S:SH":1,"CH:SH":1,"JH:CH":1,"Z:S":1,"S:Z":1,"V:F":1,"F:V":1,
 "NG:N":1,"N:NG":1,"HH:K":1,"Y:JH":1,"JH:Y":1,"S:TH":1,"EH:IH":1,"IH:EH":1,"AO:OW":1,"OW:AO":1};
var FUNCTION_WORDS={el:1,la:1,los:1,las:1,un:1,una:1,unos:1,unas:1,de:1,en:1,a:1,y:1,o:1,que:1,es:1,son:1,con:1,por:1,para:1,del:1,al:1,se:1,su:1,mi:1,tu:1,lo:1,le:1,me:1,te:1,nos:1,no:1,"sí":1,muy:1,"más":1,como:1,pero:1};
function calibrateCurve(x,exp){x=Math.max(0,Math.min(100,x));
  return clamp100(100*(1-Math.pow(1-x/100,exp)))}
function phoneScoreB(word,pi,meta,scorerScore,scoreA){
  var b=scoreA;

  if(Math.abs(scorerScore-meta.zsScore)>0.9)
    b=Math.max(0,Math.min(2,0.4*scorerScore+0.6*meta.zsScore));
  if(meta.isDeleted&&meta.gopAf<-1)
    b=Math.min(b,Math.max(0,Math.min(0.85,0.25*b+0.75*meta.zsScore)));
  var base=word.basePhones[pi];
  if(CONFUSABLE[base+":"+meta.competingPhone]&&meta.lpm<-0.8)
    b=Math.min(b,meta.lpm<-2?0.8:1.1);
  if(FUNCTION_WORDS[String(word.text||"").toLowerCase()]&&!word.stress[pi]
     &&VOWELS[base]&&b<1.6&&!meta.isDeleted)
    b=b+(1.6-b)*0.35;
  if(VOWELS[word.basePhones[pi]])b=Math.max(b,Math.min(1.9,(meta.isDeleted?0.65:0.85)+0.55*b));
  return Math.max(0,Math.min(2,b))}

/* Calibration C (candidate, shadow): B's ideas with smoother edges.
   (1) Confusable-competitor cap is a sigmoid of the log-prob margin
   instead of a hard step, so borderline sounds are judged in
   proportion to the evidence; (2) scorer/GOP disagreement blends
   continuously; (3) deletions penalised in proportion to GOP;
   (4) word score = 0.6 mean + 0.4 weakest; (5) overall blends word
   mean with accuracy and is completeness-aware, gentler curve.
   A and B formulas are untouched; mismatch cap applies to all. */
function phoneScoreC(word,pi,meta,scorerScore,scoreA){
  var c0=phoneScoreCInner(word,pi,meta,scorerScore,scoreA);
  if(VOWELS[word.basePhones[pi]])c0=Math.max(c0,Math.min(1.9,(meta.isDeleted?0.65:0.85)+0.55*c0));
  return Math.max(0,Math.min(2,c0))}
function phoneScoreCInner(word,pi,meta,scorerScore,scoreA){
  var disagree=Math.min(1,Math.abs(scorerScore-meta.zsScore)/1.6);
  var c=(1-0.35*disagree)*scorerScore+0.35*disagree*meta.zsScore;
  c=Math.max(0,Math.min(2,0.55*c+0.45*meta.zsScore));
  if(meta.isDeleted&&meta.gopAf<-0.6){
    var sev=Math.min(1,(-meta.gopAf-0.6)/2.2);
    c=Math.min(c,Math.max(0,Math.min(1.05,0.3*c+0.7*meta.zsScore))*(1-0.35*sev));}
  var base=word.basePhones[pi];
  if(CONFUSABLE[base+":"+meta.competingPhone]){
    var k=1/(1+Math.exp(-(meta.lpm+1.1)*1.8)); /* 0=competitor wins big */
    var cap=0.62+0.95*k;
    if(c>cap)c=cap+(c-cap)*0.18;}
  if(FUNCTION_WORDS[String(word.text||"").toLowerCase()]&&!word.stress[pi]
     &&VOWELS[base]&&c<1.6&&!meta.isDeleted)
    c=c+(1.6-c)*0.3;
  return Math.max(0,Math.min(2,c))}
function trimSilence(pcm){
  /* Energy VAD: drop long leading/trailing silence (and the alignment
     confusion it causes) before scoring. Keeps 200 ms of padding.
     Returns {pcm,startSample}; never trims below 0.5 s of audio. */
  var frame=320,frames=Math.floor(pcm.length/frame);
  if(frames<25)return{pcm:pcm,startSample:0};
  var peak=0,i;for(i=0;i<pcm.length;i++)peak=Math.max(peak,Math.abs(pcm[i]));
  var thresh=Math.max(0.004,peak*0.035),first=-1,last=-1;
  for(var f=0;f<frames;f++){var sum=0;
    for(i=f*frame;i<(f+1)*frame;i++)sum+=pcm[i]*pcm[i];
    if(Math.sqrt(sum/frame)>thresh){if(first<0)first=f;last=f}}
  if(first<0)return{pcm:pcm,startSample:0};
  var start=Math.max(0,first*frame-3200);
  var end=Math.min(pcm.length,(last+1)*frame+3200);
  if(end-start<8000||(start===0&&end===pcm.length))
    return{pcm:pcm,startSample:0};
  return{pcm:pcm.slice(start,end),startSample:start}}

function buildReport(chunks,durationSec){var words=[],soundAgg={},problemWords=[];
  var phoneTotal=0,phoneScoreSum=0,phoneScoreSumA=0,phoneScoreSumB=0,phoneScoreSumC=0,deleted=0,fullLL=0,frames=0;
  var wordScoresA=[],wordScoresB=[],wordScoresC=[];
  var uttSums=[0,0,0,0,0],uttWeight=0,transcriptParts=[];
  chunks.forEach(function(chunk){var built=chunk.built,cursor=0;
    frames+=chunk.frames;fullLL+=built.fullLL;
    var weight=Math.max(1,built.meta.length);uttWeight+=weight;
    for(var u=0;u<5;u++)uttSums[u]+=(chunk.utt[u]||0)*weight;
    transcriptParts.push(heardPhonemes(chunk.logp,chunk.frames));
    chunk.words.forEach(function(word,wi){var phones=[],scores=[],scoresA=[],scoresB=[],scoresC=[];
      word.phones.forEach(function(phone,pi){var k=cursor++,meta=built.meta[k];
        var scorerScore=Math.max(0,Math.min(2,chunk.phoneScores[k]||0));
        var scoreA=Math.max(0,Math.min(2,0.55*scorerScore+0.45*meta.zsScore));
        if(meta.isDeleted&&meta.gopAf<-1)
          scoreA=Math.min(scoreA,Math.max(0,Math.min(0.85,0.25*scoreA+0.75*meta.zsScore)));
        var scoreB=phoneScoreB(word,pi,meta,scorerScore,scoreA);
        var scoreC=phoneScoreC(word,pi,meta,scorerScore,scoreA);
        var finalScore=calibrationVariant==="A"?scoreA:calibrationVariant==="C"?scoreC:scoreB;
        scores.push(finalScore);scoresA.push(scoreA);scoresB.push(scoreB);scoresC.push(scoreC);
        phoneScoreSumA+=scoreA;phoneScoreSumB+=scoreB;phoneScoreSumC+=scoreC;
        var score100=clamp100(finalScore/2*100);
        phoneTotal++;phoneScoreSum+=finalScore;if(meta.isDeleted)deleted++;
        var category=soundCategory(word,pi,phone);
        if(!soundAgg[category])soundAgg[category]={key:category,sound:category,
          label:SOUND_LABELS[category],attempts:0,weak:0,scoreSum:0};
        soundAgg[category].attempts++;soundAgg[category].scoreSum+=score100;
        if(finalScore<1.35)soundAgg[category].weak++;
        phones.push({phone:phone,base:word.basePhones[pi],ipa:phoneIpa(phone),score:score100,
          band:score100>=80?"accurate":score100>=55?"amber":"red",
          competing:meta.competingPhone,competingIpa:meta.competingPhone==="<del>"?"∅":IPA[meta.competingPhone],
          deleted:meta.isDeleted,gopAf:Math.round(meta.gopAf*1000)/1000,
          startMs:Math.round(((chunk.offsetSec||0)*1000)+meta.startMs),endMs:Math.round(((chunk.offsetSec||0)*1000)+meta.endMs),category:category})});
      var mean=scores.reduce(function(a,b){return a+b},0)/Math.max(1,scores.length);
      var min=Math.min.apply(null,scores.length?scores:[0]);
      var meanA=scoresA.reduce(function(a,b){return a+b},0)/Math.max(1,scoresA.length);
      var minA=Math.min.apply(null,scoresA.length?scoresA:[0]);
      var meanB=scoresB.reduce(function(a,b){return a+b},0)/Math.max(1,scoresB.length);
      var minB=Math.min.apply(null,scoresB.length?scoresB:[0]);
      var meanC=scoresC.reduce(function(a,b){return a+b},0)/Math.max(1,scoresC.length);
      var minC=Math.min.apply(null,scoresC.length?scoresC:[0]);
      wordScoresA.push(clamp100((0.75*meanA+0.25*minA)/2*100));
      wordScoresB.push(clamp100((0.65*meanB+0.35*minB)/2*100));
      wordScoresC.push(clamp100((0.6*meanC+0.4*minC)/2*100));
      var wordScore=calibrationVariant==="A"?wordScoresA[wordScoresA.length-1]
        :calibrationVariant==="C"?wordScoresC[wordScoresC.length-1]
        :wordScoresB[wordScoresB.length-1];
      var worst=phones.slice().sort(function(a,b){return a.score-b.score})[0];
      var diagnosis=null;
      if(worst&&worst.score<80){var key=worst.base+":"+worst.competing;
        var message=worst.deleted
          ?"El /"+worst.ipa+"/ de «"+word.text+"» se perdió o sonó demasiado débil. Termina el sonido con claridad."
          :(TIPS[key]||("El /"+worst.ipa+"/ de «"+word.text+"» sonó más como /"+worst.competingIpa+"/. Ve despacio y aísla ese sonido."));
        diagnosis={sound:worst.category,message:message}}
      var stressOk=true,stressChecked=false,stressMarginOut=null;
      if(word.syllables>=2&&wordScore>=45
        &&!FUNCTION_WORDS[String(word.text||"").toLowerCase()]
        &&word.stress.some(function(s,pi){return s===1&&phones[pi]&&!phones[pi].deleted})
        &&word.stress.some(function(s,pi){return s===0&&phones[pi]&&!phones[pi].deleted})){
        var margin=built.stressMargin[wi];
        stressMarginOut=Math.round(margin*100)/100;
        var indexes=built.wordPhoneIndexes[wi],stressMean=null;
        if(chunk.stressProb&&indexes.length){
          var sIdx=indexes.filter(function(k,pi){
            return word.stress[pi]===1&&VOWELS[word.basePhones[pi]]});
          if(sIdx.length)stressMean=sIdx.reduce(function(n,k){
            return n+chunk.stressProb[k]},0)/sIdx.length}
        /* stress-calibration-v2: flag only a clear reversal -- another
           syllable clearly more prominent than the primary-stressed one.
           The old rule flagged margin<0.45 (or model mean<0.45), which
           normal connected speech rarely reaches, so almost every long
           word was called a stress error. Flat/equal stress is fine,
           and the model alone never flags a word. */
        stressChecked=true;
        stressOk=!(margin<-0.45
          ||(margin<-0.20&&stressMean!=null&&stressMean<0.40));
        if(!soundAgg["word-stress"])soundAgg["word-stress"]={key:"word-stress",
          sound:"word-stress",label:SOUND_LABELS["word-stress"],attempts:0,weak:0,scoreSum:0};
        soundAgg["word-stress"].attempts++;
        soundAgg["word-stress"].scoreSum+=stressOk?85:50;
        if(!stressOk){soundAgg["word-stress"].weak++;
          if(!diagnosis)diagnosis={sound:"word-stress",
            message:"El acento de «"+word.text+"» ("+word.ipa+") sonó en otra sílaba. Haz la sílaba con ˈ un poco más fuerte y larga."}}}
      var band=wordScore>=80?"accurate":wordScore>=50?"amber":"red";
      if(band!=="accurate")problemWords.push(word.text.toLowerCase());
      words.push({expected:word.text.toLowerCase(),display:word.text,
        heard:worst&&worst.score<80?(worst.deleted?"missing /"+worst.ipa+"/":"/"+worst.competingIpa+"/"):"",
        status:band==="accurate"?"correct":band==="amber"?"misread":"missed",band:band,
        score:wordScore,confidence:null,competitor:null,ipa:"/"+word.ipa+"/",risks:[],
        phoneme:worst?worst.ipa:null,phonemes:phones,diagnosis:diagnosis,stressOk:stressOk,stressChecked:stressChecked,stressMargin:stressMarginOut,
        startMs:phones.length?phones[0].startMs:null,
        endMs:phones.length?phones[phones.length-1].endMs:null})})});
  var utt=uttSums.map(function(v){return uttWeight?v/uttWeight:0});
  var phoneMean100=phoneTotal?phoneScoreSum/phoneTotal/2*100:0;
  var wordMean=words.length?words.reduce(function(n,w){return n+w.score},0)/words.length:0;
  var completeness=phoneTotal?clamp100((phoneTotal-deleted)/phoneTotal*100):0;
  var accuracyA=clamp100(0.7*(phoneTotal?phoneScoreSumA/phoneTotal/2*100:0)
    +0.3*Math.max(0,Math.min(10,utt[0]))*10);
  var accuracyB=calibrateCurve(clamp100(0.7*(phoneTotal?phoneScoreSumB/phoneTotal/2*100:0)
    +0.3*Math.max(0,Math.min(10,utt[0]))*10),1.15);
  var accuracyC=calibrateCurve(clamp100(0.65*(phoneTotal?phoneScoreSumC/phoneTotal/2*100:0)
    +0.35*Math.max(0,Math.min(10,utt[0]))*10),1.12);
  var accuracy=calibrationVariant==="A"?accuracyA:calibrationVariant==="C"?accuracyC:accuracyB;
  var fluency=clamp100(Math.max(0,Math.min(10,utt[1]))*10);
  var prosody=clamp100(Math.max(0,Math.min(10,utt[2]))*10);
  var wordMeanA=wordScoresA.length?wordScoresA.reduce(function(n,w){return n+w},0)/wordScoresA.length:0;
  var wordMeanB=wordScoresB.length?wordScoresB.reduce(function(n,w){return n+w},0)/wordScoresB.length:0;
  var overallA=clamp100(0.65*wordMeanA+0.35*Math.max(0,Math.min(10,utt[3]))*10);
  var overallB=calibrateCurve(clamp100(0.65*wordMeanB+0.35*Math.max(0,Math.min(10,utt[3]))*10),1.25);
  var wordMeanC=wordScoresC.length?wordScoresC.reduce(function(n,w){return n+w},0)/wordScoresC.length:0;
  var overallC=calibrateCurve(clamp100(0.55*wordMeanC+0.2*accuracyC
    +0.25*Math.max(0,Math.min(10,utt[3]))*10),1.18);
  if(completeness<85)overallC=clamp100(overallC*(0.82+0.18*completeness/85));
  var llPerFrame=frames?fullLL/frames:0;
  var mismatch=completeness<60||llPerFrame<-0.95;
  if(mismatch){overallA=Math.min(overallA,45);overallB=Math.min(overallB,45);overallC=Math.min(overallC,45)}
  var overall=calibrationVariant==="A"?overallA:calibrationVariant==="C"?overallC:overallB;
  /* sonoro-score-aggregation-v1: consistency guard -- the headline
     cannot sit far from the word/phone scores actually shown (the
     utterance scorer alone used to drag it there). Shadow A/B/C
     values above are untouched; mismatch cap re-applied after. */
  if(words.length)overall=clamp100(Math.max(wordMean-20,Math.min(wordMean+20,overall)));
  if(phoneTotal)accuracy=clamp100(Math.max(phoneMean100-20,Math.min(phoneMean100+20,accuracy)));
  if(mismatch)overall=Math.min(overall,45);
  var soundScores=Object.keys(soundAgg).map(function(key){var s=soundAgg[key];
    return{key:s.key,sound:s.sound,label:s.label,attempts:s.attempts,weak:s.weak,
      score:clamp100(s.scoreSum/Math.max(1,s.attempts))}})
    .filter(function(s){return s.attempts>=2||s.weak>0})
    .sort(function(a,b){return a.score-b.score});
  var uniqueProblems=[];problemWords.forEach(function(w){
    if(uniqueProblems.indexOf(w)<0)uniqueProblems.push(w)});
  return{words:words,extra:[],alignment:null,matchRatio:completeness/100,mismatch:mismatch,
    accuracy:accuracy,fluency:fluency,prosody:prosody,completeness:completeness,overall:overall,
    wpm:durationSec>0?Math.round(words.length/(durationSec/60)):0,durationSec:Math.round(durationSec),
    accurateCount:words.filter(function(w){return w.band==="accurate"}).length,
    amberCount:words.filter(function(w){return w.band==="amber"}).length,
    redCount:words.filter(function(w){return w.band==="red"}).length,
    problemWords:uniqueProblems,soundScores:soundScores,prosodyNotes:[],
    confidenceAvailable:false,transcript:transcriptParts.join("  "),
    phoneCount:phoneTotal,deletedPhones:deleted,logLikPerFrame:Math.round(llPerFrame*1000)/1000,
    calibration:{variant:calibrationVariant,overallA:overallA,overallB:overallB,overallC:overallC,accuracyA:accuracyA,accuracyB:accuracyB,accuracyC:accuracyC},
    method:"phoneme",
    methodNote:"Corrección por fonemas en este dispositivo: un modelo acústico DistilHuBERT escuchó la grabación como sonidos, los alineó con el texto y puntuó cada fonema español (GOP + corrector entrenado; los sonidos españoles se mapean al inventario del modelo). El audio no se subió. Si el modelo no carga, se usa reconocimiento de voz y se dice."}}
function assessPcm(pcm,text,progress){
  if(!pcm||pcm.length<8000)throw new Error("La grabación es demasiado corta. Lee todo el texto y luego para.");
  var peak=0;for(var i=0;i<pcm.length;i++)peak=Math.max(peak,Math.abs(pcm[i]));
  if(peak<0.003)throw new Error("La grabación está en silencio, así que no se corrigió nada.");
  var trimmed=trimSilence(pcm),trimOffsetSec=trimmed.startSample/16000;
  var plan=chunkPlan(trimmed.pcm,text),results=[],chain=Promise.resolve();
  plan.forEach(function(chunk,index){chain=chain.then(function(){
    if(progress)progress({stage:"score",message:plan.length>1
      ?"Corrigiendo parte "+(index+1)+" de "+plan.length+"…":"Escuchando cada sonido…"});
    return assessChunk(chunk.pcm,chunk.text,progress).then(function(result){result.offsetSec=trimOffsetSec+(chunk.offsetSec||0);results.push(result)})})});
  return chain.then(function(){var report=buildReport(results,trimmed.pcm.length/16000);report.trimmedSec=Math.round((pcm.length-trimmed.pcm.length)/16000*10)/10;report.originalDurationSec=Math.round(pcm.length/16000);return report})}
function assessBlob(blob,text,progress){return decodeAudioBlob(blob).then(function(pcm){
  return assessPcm(pcm,text,progress)})}
window.PhonemeEngine={assessBlob:assessBlob,assessPcm:assessPcm,prepare:ensureSessions,
  setAssetBase:setAssetBase,phonemize:phonemize,manifest:MANIFEST,
  setCalibration:setCalibration,getCalibration:getCalibration,
  _calibrationTest:{calibrateCurve:calibrateCurve,trimSilence:trimSilence,
    phoneScoreB:phoneScoreB,phoneScoreC:phoneScoreC}};
})();
