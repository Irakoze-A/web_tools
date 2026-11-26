'use strict';
// Independent geometry module. All coordinates are in original, decoded image pixels.
const Geometry=Object.freeze({distance:(a,b)=>Math.hypot(b.x-a.x,b.y-a.y),scale:(a,b,mm)=>{const d=Math.hypot(b.x-a.x,b.y-a.y);return Number.isFinite(mm)&&mm>0&&d>0?mm/d:null;},toImage:(p,v)=>({x:(p.x-v.tx)/v.z,y:(p.y-v.ty)/v.z}),toScreen:(p,v)=>({x:p.x*v.z+v.tx,y:p.y*v.z+v.ty})});
const $=id=>document.getElementById(id),canvas=$('view'),ctx=canvas.getContext('2d'),lc=$('loupeCanvas'),lctx=lc.getContext('2d');
const dict={tr:{last:'Seçili ölçüm',open:'Resim aç',camera:'Kamera',demo:'Demo',undo:'Geri al',clear:'Ölçümleri sil',csv:'CSV aktar',png:'Resim aktar',tools:'Araçlar',measure:'Ölç',calibrate:'Kalibre et',pan:'Kaydır',calibration:'Kalibrasyon',known:'Bilinen uzunluk (mm)',setref:'Referans noktaları',scale:'Ölçek',refpx:'Referans',resetcal:'Kalibrasyonu sil',view:'Görünüm',magnifier:'Büyüteç',showref:'Referansı göster',warning:'Kamera yüzeye dik olmalı. Cetvel ve ölçüm noktaları aynı düzlemde olmalı. V1 perspektifi düzeltmez.',local:'Yerel işlem · yükleme yok · yapay zekâ yok',workspace:'Resim alanı',start:'Bir fotoğraf aç',drop:'Resmi buraya sürükle, dosya seç veya demoyu dene.',fit:'Sığdır',measurements:'Ölçümler',noMeasurements:'Mesafe ölçmek için iki nokta seç.',editTip:'Ölçümü seçerek vurgula. Adını düzenle veya sil.',uncal:'Kalibre edilmedi',calibrated:'Kalibre edildi',selectFirst:'İlk ölçüm noktasını seç',selectSecond:'İkinci ölçüm noktasını seç',refFirst:'Cetvelde ilk referans noktasını seç',refSecond:'Cetvelde ikinci referans noktasını seç',panHint:'Sürükleyerek kaydır',badref:'Pozitif bir referans uzunluğu gir.',same:'İki farklı nokta seç.',loaded:'Resim hazır. Kalibrasyon yap veya piksel olarak ölç.',calDone:'Kalibrasyon tamamlandı. Şimdi nesneyi ölç.',decode:'Resim açılamadı. JPG, PNG veya WebP deneyin.',measureName:'Ölçüm',refName:'Referans',demoName:'Örnek sargı — sentetik',demoHint:'Demo: cetvelde 0–100 mm arasını seç.',confirmClear:'Bütün ölçümler silinsin mi?',confirmReplace:'Yeni resim mevcut ölçümleri ve kalibrasyonu siler. Devam edilsin mi?',notCal:'mm için kalibrasyon gerekli.',imageError:'Resim dışa aktarılamadı.',name:'Ad',pixels:'Piksel',millimeters:'Milimetre',point1:'Nokta 1',point2:'Nokta 2'},en:{last:'Current measurement',open:'Open image',camera:'Camera',demo:'Demo',undo:'Undo',clear:'Clear measurements',csv:'Export CSV',png:'Export image',tools:'Tools',measure:'Measure',calibrate:'Calibrate',pan:'Pan',calibration:'Calibration',known:'Known length (mm)',setref:'Set reference points',scale:'Scale',refpx:'Reference',resetcal:'Reset calibration',view:'View',magnifier:'Magnifier',showref:'Show reference',warning:'Keep the camera perpendicular. The ruler and measurement points must be on the same plane. Perspective is not corrected in V1.',local:'Local processing · no uploads · no AI',workspace:'Image workspace',start:'Open a photograph',drop:'Drop an image here, choose a file, or try the demo.',fit:'Fit',measurements:'Measurements',noMeasurements:'Select two points to measure a distance.',editTip:'Select a measurement to highlight it. Edit its name or delete it.',uncal:'Not calibrated',calibrated:'Calibrated',selectFirst:'Select the first measurement point',selectSecond:'Select the second measurement point',refFirst:'Select the first reference point on the ruler',refSecond:'Select the second reference point on the ruler',panHint:'Drag to pan',badref:'Enter a positive reference length.',same:'Select two different points.',loaded:'Image ready. Calibrate or measure in pixels.',calDone:'Calibration complete. Now measure the object.',decode:'Could not open the image. Try JPG, PNG or WebP.',measureName:'Measurement',refName:'Reference',demoName:'Example winding — synthetic',demoHint:'Demo: select the 0 and 100 mm marks on the ruler.',confirmClear:'Clear all measurements?',confirmReplace:'Opening a new image will clear current measurements and calibration. Continue?',notCal:'Calibration required for mm.',imageError:'Could not export the image.',name:'Name',pixels:'Pixels',millimeters:'Millimetres',point1:'Point 1',point2:'Point 2'}};
let lang='en';try{lang=localStorage.getItem('measurelab-language')==='tr'?'tr':'en'}catch(_){}const t=k=>dict[lang][k]||k;
let image=null,fileName='',isDemo=false,view={z:1,tx:0,ty:0},W=0,H=0,dpr=1,mode='measure',unit='mm',cal=null,measurements=[],selected=null,nextId=1,pending=null,hover=null,drag=null,history=[],messageKey=null,messageError=false,loadToken=0;
const number=(v,dp=2)=>Number.isFinite(v)?v.toLocaleString(lang==='tr'?'tr-TR':'en-US',{minimumFractionDigits:dp,maximumFractionDigits:dp}):'—';
const px=m=>Geometry.distance(m.a,m.b), mmPerPixel=()=>cal?Geometry.scale(cal.a,cal.b,cal.mm):null, real=m=>mmPerPixel()===null?null:px(m)*mmPerPixel();
function label(m,main=unit){const r=real(m);return main==='mm'&&r!==null?number(r)+' mm':number(px(m))+' px';}
function validRef(){const v=$('ref').valueAsNumber;return Number.isFinite(v)&&v>0?v:null;}
function snapshot(){return JSON.parse(JSON.stringify({cal,measurements,selected,nextId,ref:$('ref').value}));}
function remember(){history.push(snapshot());if(history.length>80)history.shift();}
function undo(){if(pending){pending=null;refresh();return}const s=history.pop();if(!s)return;cal=s.cal;measurements=s.measurements;selected=s.selected;nextId=s.nextId;$('ref').value=s.ref;setMessage(null);refresh();}
function setMessage(key,error=false){messageKey=key;messageError=error;$('message').hidden=!key;$('message').textContent=key?t(key):'';$('message').classList.toggle('error',error);}
function setMode(m){mode=m;pending=null;hover=null;setMessage(null);refresh();}
function setUnit(u){unit=u;refresh();}
function setLanguage(l){lang=l;document.documentElement.lang=l;try{localStorage.setItem('measurelab-language',l)}catch(_){}document.querySelectorAll('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));for(const k of ['en','tr']){$(k).classList.toggle('active',k===l);$(k).setAttribute('aria-pressed',String(k===l));}setMessage(messageKey,messageError);refresh();}
function hint(){return mode==='pan'?'panHint':mode==='calibrate'?(pending?'refSecond':'refFirst'):(pending?'selectSecond':'selectFirst')}
function refresh(){
 const k=mmPerPixel(),m=measurements.find(x=>x.id===selected)||measurements.at(-1);
 $('readout').textContent=m?label(m):'—';$('statusdot').classList.toggle('ok',k!==null);$('calstatus').textContent=t(k!==null?'calibrated':'uncal');$('scaleTop').textContent=k!==null?number(1/k,3)+' px/mm':'— px/mm';$('scale').textContent=k!==null?number(1/k,3)+' px/mm':'—';$('refpx').textContent=cal?number(px(cal))+' px':'—';$('count').textContent=measurements.length;$('imageTop').textContent=image?`${image.width} × ${image.height} px`:'—';$('meta').textContent=image?`${isDemo?t('demoName'):fileName} · ${image.width} × ${image.height}`:'—';
 $('empty').hidden=!!image;$('hint').hidden=!image;$('hint').textContent=t(hint());$('hint').classList.toggle('green',mode==='calibrate');canvas.classList.toggle('pan',mode==='pan');$('zoom').textContent=image?number(view.z*100,0)+'%':'—';
 document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode));});document.querySelectorAll('[data-unit]').forEach(b=>{b.classList.toggle('active',b.dataset.unit===unit);b.setAttribute('aria-pressed',String(b.dataset.unit===unit));});
 for(const id of ['calibrate','minus','plus','fit','actual','png'])$(id).disabled=!image;$('undo').disabled=!history.length&&!pending;$('clear').disabled=!measurements.length;$('resetcal').disabled=!cal;$('csv').disabled=!measurements.length;
 renderList();draw();updateLoupe();
}
function renderList(){const root=$('list');root.replaceChildren();if(!measurements.length){const e=document.createElement('div');e.className='empty-list';e.textContent=t('noMeasurements');root.append(e);return}for(const m of measurements){const el=document.createElement('div');el.className='measure-item'+(m.id===selected?' selected':'');el.dataset.id=m.id;el.addEventListener('click',()=>{if(selected!==m.id){selected=m.id;refresh()}});const row=document.createElement('div');row.className='item-top';const inp=document.createElement('input');inp.className='name';inp.setAttribute('aria-label',t('name'));inp.value=m.name??`${t('measureName')} ${m.id}`;inp.addEventListener('click',e=>e.stopPropagation());inp.addEventListener('change',()=>{remember();m.name=inp.value.trim()||null;draw();$('undo').disabled=false;});const del=document.createElement('button');del.className='delete';del.textContent='×';del.setAttribute('aria-label',lang==='tr'?'Ölçümü sil':'Delete measurement');del.addEventListener('click',e=>{e.stopPropagation();remember();measurements=measurements.filter(x=>x.id!==m.id);if(selected===m.id)selected=measurements.at(-1)?.id??null;refresh()});row.append(inp,del);const value=document.createElement('div');value.className='measure-value';value.textContent=label(m);const sub=document.createElement('div');sub.className='measure-secondary';sub.textContent=unit==='px'&&cal?number(real(m))+' mm':unit==='mm'&&cal?number(px(m))+' px':!cal?t('notCal'):'';el.append(row,value,sub);root.append(el);}}
function resize(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const oldW=W,oldH=H;W=r.width;H=r.height;dpr=Math.min(3,window.devicePixelRatio||1);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);if(image){if(oldW&&oldH){view.tx+=(W-oldW)/2;view.ty+=(H-oldH)/2;}else fitImage();}draw();}
function fitImage(){if(!image||!W||!H)return;view.z=Math.min((W-20)/image.width,(H-20)/image.height);view.z=Math.max(0.00001,view.z);view.tx=(W-image.width*view.z)/2;view.ty=(H-image.height*view.z)/2;hover=null;refresh();}
function zoomAt(z,x=W/2,y=H/2){if(!image)return;const lo=Math.min(Math.min(W/image.width,H/image.height)/5,.05),nz=Math.max(lo,Math.min(32,z));const p=Geometry.toImage({x,y},view);view.z=nz;view.tx=x-p.x*nz;view.ty=y-p.y*nz;hover=null;refresh();}
function strokeMeasurement(c,a,b,caption,color,selectedFlag=false,unitScale=1){const font=12*unitScale;const rad=4*unitScale;c.save();c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle='rgba(255,255,255,.88)';c.lineWidth=(selectedFlag?5:4)*unitScale;c.stroke();c.strokeStyle=color;c.lineWidth=(selectedFlag?2.5:1.8)*unitScale;c.stroke();for(const p of [a,b]){c.beginPath();c.arc(p.x,p.y,rad+(selectedFlag?1*unitScale:0),0,Math.PI*2);c.fillStyle=color;c.fill();c.strokeStyle='white';c.lineWidth=1.2*unitScale;c.stroke();}if(caption){c.font=`650 ${font}px system-ui,sans-serif`;const tw=c.measureText(caption).width+14*unitScale,th=21*unitScale;const x=(a.x+b.x)/2-tw/2,y=(a.y+b.y)/2-th-7*unitScale;c.fillStyle=color;c.beginPath();if(c.roundRect)c.roundRect(x,y,tw,th,4*unitScale);else c.rect(x,y,tw,th);c.fill();c.fillStyle='white';c.textAlign='center';c.textBaseline='middle';c.fillText(caption,x+tw/2,y+th/2+.2*unitScale);}c.restore();}
function draw(){if(!W||!H)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);ctx.fillStyle='#e2e8ef';ctx.fillRect(0,0,W,H);if(!image)return;ctx.save();ctx.translate(view.tx,view.ty);ctx.scale(view.z,view.z);ctx.imageSmoothingEnabled=view.z<1.5;ctx.drawImage(image,0,0);ctx.restore();const p=x=>Geometry.toScreen(x,view);if(cal&&$('showcal').checked)strokeMeasurement(ctx,p(cal.a),p(cal.b),`${number(cal.mm)} mm`,'#168359');for(const m of measurements)strokeMeasurement(ctx,p(m.a),p(m.b),`${m.name||t('measureName')+' '+m.id} · ${label(m)}`,'#1767b2',m.id===selected);if(pending){const a=p(pending);if(hover&&mode!=='pan'){const b=p(hover),m={a:pending,b:hover};strokeMeasurement(ctx,a,b,mode==='calibrate'?number(px(m))+' px':label(m),mode==='calibrate'?'#168359':'#1767b2');}else{ctx.beginPath();ctx.arc(a.x,a.y,5,0,Math.PI*2);ctx.fillStyle=mode==='calibrate'?'#168359':'#1767b2';ctx.fill();ctx.strokeStyle='white';ctx.stroke();}}if(hover&&mode!=='pan'){const q=p(hover);ctx.save();ctx.strokeStyle='#fff';ctx.lineWidth=3;for(const color of ['white','#24384c']){ctx.strokeStyle=color;ctx.lineWidth=color==='white'?3:1;ctx.beginPath();ctx.moveTo(q.x-10,q.y);ctx.lineTo(q.x-3,q.y);ctx.moveTo(q.x+3,q.y);ctx.lineTo(q.x+10,q.y);ctx.moveTo(q.x,q.y-10);ctx.lineTo(q.x,q.y-3);ctx.moveTo(q.x,q.y+3);ctx.lineTo(q.x,q.y+10);ctx.stroke();}ctx.restore();}}
function updateLoupe(){const show=!!(image&&hover&&mode!=='pan'&&$('magnify').checked);$('loupe').hidden=!show;if(!show)return;const size=24,half=size/2,sz=lc.width;lctx.setTransform(sz/size,0,0,sz/size,sz/2-hover.x*sz/size,sz/2-hover.y*sz/size);lctx.fillStyle='#dae2ec';lctx.fillRect(hover.x-half,hover.y-half,size,size);lctx.imageSmoothingEnabled=false;lctx.drawImage(image,0,0);lctx.setTransform(1,0,0,1,0,0);for(const color of ['white','#172b42']){lctx.strokeStyle=color;lctx.lineWidth=color==='white'?3:1;lctx.beginPath();lctx.moveTo(0,sz/2);lctx.lineTo(sz,sz/2);lctx.moveTo(sz/2,0);lctx.lineTo(sz/2,sz);lctx.stroke();}$('loupeCoords').textContent=`x: ${number(hover.x,1)} · y: ${number(hover.y,1)}`;}
function pointerLocal(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}function inside(p){return image&&p.x>=0&&p.x<=image.width&&p.y>=0&&p.y<=image.height}
function choose(p){if(!inside(p))return;if(mode==='calibrate'&&!validRef()){setMessage('badref',true);return}if(!pending){pending={...p};setMessage(null);refresh();return}if(Geometry.distance(pending,p)<.01){setMessage('same',true);return}remember();if(mode==='calibrate'){cal={a:pending,b:{...p},mm:validRef()};mode='measure';setMessage('calDone');}else{const m={id:nextId++,a:pending,b:{...p},name:null};measurements.push(m);selected=m.id;setMessage(null)}pending=null;refresh();}
// Hit-test in screen pixels so endpoints remain easy to grab at any zoom level.
function endpointAt(p){
 if(mode!=='measure'||pending)return null;
 const ordered=[...measurements].reverse().sort((a,b)=>(b.id===selected)-(a.id===selected));
 for(const m of ordered)for(const key of ['a','b'])if(Geometry.distance(p,Geometry.toScreen(m[key],view))<=12)return {measurement:m,key};
 return null;
}
const touches=new Map();
let pinching=false;
canvas.addEventListener('pointerdown',e=>{
 if(!image||![0,1].includes(e.button))return;
 const p=pointerLocal(e);
 if(e.pointerType==='touch'){
  touches.set(e.pointerId,p);
  if(touches.size>=2){
   if(drag?.endpoint&&drag.saved){drag.endpoint.measurement[drag.endpoint.key]=drag.original;history.pop()}
   drag=null;pinching=true;hover=null;canvas.classList.remove('grabbing');
   canvas.setPointerCapture(e.pointerId);refresh();return;
  }
  if(pinching){canvas.setPointerCapture(e.pointerId);return}
 }
 const pan=mode==='pan'||e.button===1||e.shiftKey;
 const endpoint=!pan?endpointAt(p):null;
 drag={id:e.pointerId,start:p,last:p,pan,moved:false,endpoint,original:endpoint?{...endpoint.measurement[endpoint.key]}:null,saved:false};
 if(endpoint){selected=endpoint.measurement.id;refresh()}
 canvas.setPointerCapture(e.pointerId);
 if(pan)canvas.classList.add('grabbing');
});
canvas.addEventListener('pointermove',e=>{
 if(!image)return;
 const p=pointerLocal(e);
 if(e.pointerType==='touch'&&touches.has(e.pointerId)){
  const before=[...touches.values()];touches.set(e.pointerId,p);
  if(pinching){
   const after=[...touches.values()];
   if(before.length===2&&after.length===2){
    const oldMid={x:(before[0].x+before[1].x)/2,y:(before[0].y+before[1].y)/2};
    const newMid={x:(after[0].x+after[1].x)/2,y:(after[0].y+after[1].y)/2};
    const oldDist=Geometry.distance(before[0],before[1]),newDist=Geometry.distance(after[0],after[1]);
    if(oldDist>0){zoomAt(view.z*newDist/oldDist,oldMid.x,oldMid.y);view.tx+=newMid.x-oldMid.x;view.ty+=newMid.y-oldMid.y;refresh()}
   }
   return;
  }
 }
 if(drag?.id===e.pointerId){
  if(Geometry.distance(drag.start,p)>4)drag.moved=true;
  if(drag.pan){view.tx+=p.x-drag.last.x;view.ty+=p.y-drag.last.y;drag.last=p;hover=null;draw();updateLoupe();return}
  if(drag.endpoint&&drag.moved){
   const q=Geometry.toImage(p,view);
   q.x=Math.max(0,Math.min(image.width,q.x));q.y=Math.max(0,Math.min(image.height,q.y));
   const other=drag.endpoint.measurement[drag.endpoint.key==='a'?'b':'a'];
   if(Geometry.distance(q,other)>=.01){if(!drag.saved){remember();drag.saved=true}drag.endpoint.measurement[drag.endpoint.key]=q;hover=q;refresh()}
   return;
  }
 }
 const q=Geometry.toImage(p,view);hover=inside(q)?q:null;
 canvas.style.cursor=endpointAt(p)?'pointer':'';
 $('coords').textContent=hover?`x: ${number(q.x,1)} ? y: ${number(q.y,1)}`:'x: ? ? y: ?';draw();updateLoupe();
});
canvas.addEventListener('pointerup',e=>{
 if(e.pointerType==='touch'){touches.delete(e.pointerId);if(pinching){if(!touches.size)pinching=false;return}}
 if(drag?.id!==e.pointerId)return;
 const old=drag;drag=null;canvas.classList.remove('grabbing');
 if(!old.pan&&!old.endpoint&&(!old.moved||e.pointerType==='touch'))choose(Geometry.toImage(pointerLocal(e),view));
 if(e.pointerType!=='mouse'){hover=null;draw();updateLoupe()}
});
canvas.addEventListener('pointercancel',e=>{
 if(e.pointerType==='touch'){touches.delete(e.pointerId);if(pinching){if(!touches.size)pinching=false;return}}
 if(drag?.endpoint&&drag.saved){drag.endpoint.measurement[drag.endpoint.key]=drag.original;history.pop();refresh()}
 drag=null;canvas.classList.remove('grabbing');
});
canvas.addEventListener('pointerleave',()=>{if(!drag){hover=null;draw();updateLoupe();$('coords').textContent='x: — · y: —'}});canvas.addEventListener('wheel',e=>{if(!image)return;e.preventDefault();const p=pointerLocal(e);zoomAt(view.z*Math.exp(-e.deltaY*.0016),p.x,p.y)},{passive:false});
function installImage(im,name,demo=false){image=im;fileName=name;isDemo=demo;cal=null;measurements=[];selected=null;nextId=1;history=[];pending=null;hover=null;mode='measure';$('ref').value='100';fitImage();setMessage(demo?'demoHint':'loaded');refresh()}
function canReplace(){return !(measurements.length||cal||pending)||confirm(t('confirmReplace'))}
async function loadFile(f){if(!f||!canReplace())return;const token=++loadToken;const url=URL.createObjectURL(f);try{const im=new Image();im.src=url;await im.decode();if(token!==loadToken)return;if(!im.naturalWidth||!im.naturalHeight)throw Error();installImage(im,f.name)}catch(e){if(token===loadToken)setMessage('decode',true)}finally{URL.revokeObjectURL(url)}}
function makeDemo(){const c=document.createElement('canvas');c.width=1400;c.height=980;const d=c.getContext('2d');const g=d.createLinearGradient(0,0,1400,980);g.addColorStop(0,'#c7cdd2');g.addColorStop(1,'#8e999f');d.fillStyle=g;d.fillRect(0,0,c.width,c.height);d.save();d.shadowColor='#28323b55';d.shadowBlur=30;d.shadowOffsetY=14;d.fillStyle='#996639';d.beginPath();d.roundRect(160,118,1080,740,150);d.fill();d.restore();for(let i=0;i<24;i++){d.beginPath();d.roundRect(160+i*7,118+i*7,1080-14*i,740-14*i,Math.max(35,150-i*5));d.fillStyle=i%2===0?'#bd8854':'#d4a06a';d.fill();d.strokeStyle='#99643c';d.lineWidth=2;d.stroke();}d.beginPath();d.roundRect(340,298,720,380,72);d.fillStyle='#a7b0b6';d.fill();d.strokeStyle='#906039';d.lineWidth=4;d.stroke();const rx=380,ry=150,spacing=4;d.save();d.shadowColor='#26334244';d.shadowBlur=9;d.shadowOffsetY=5;d.fillStyle='#f9f9f2';d.fillRect(rx-16,ry,632,94);d.restore();d.strokeStyle='#929899';d.lineWidth=1;d.strokeRect(rx-16,ry,632,94);d.strokeStyle='#303d47';d.fillStyle='#303d47';d.lineWidth=1;d.font='17px system-ui';d.textAlign='center';for(let n=0;n<=150;n++){const x=rx+n*spacing;d.beginPath();d.moveTo(x,ry+94);d.lineTo(x,ry+94-(n%10===0?38:n%5===0?25:13));d.stroke();if(n%10===0)d.fillText(String(n),x,ry+46);}d.font='15px system-ui';d.fillText('mm',rx+300,ry+21);d.fillStyle='#465b6c';d.font='14px system-ui';d.textAlign='left';d.fillText('SYNTHETIC DEMO · SCALE 4 PX/MM',30,947);return c;}
function demo(){if(!canReplace())return;++loadToken;installImage(makeDemo(),'demo',true)}
function download(blob,name){const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2500)}
function exportCSV(){if(!measurements.length)return;const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';const rows=[['name','distance_px','distance_mm','x1_px','y1_px','x2_px','y2_px','reference_mm','reference_px','image'].map(quote).join(',')];for(const m of measurements)rows.push([m.name??`${t('measureName')} ${m.id}`,px(m).toFixed(6),cal?real(m).toFixed(6):'',m.a.x.toFixed(3),m.a.y.toFixed(3),m.b.x.toFixed(3),m.b.y.toFixed(3),cal?.mm??'',cal?px(cal).toFixed(6):'',fileName].map(quote).join(','));download(new Blob(['\uFEFF'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}),'measurelab_measurements.csv')}
function exportImage(){if(!image)return;try{const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const d=c.getContext('2d');d.drawImage(image,0,0);const s=Math.max(1,Math.max(c.width,c.height)/1000);if(cal&&$('showcal').checked)strokeMeasurement(d,cal.a,cal.b,`${number(cal.mm)} mm`,'#168359',false,s);for(const m of measurements)strokeMeasurement(d,m.a,m.b,`${m.name??t('measureName')+' '+m.id} · ${label(m)}`,'#1767b2',m.id===selected,s);c.toBlob(b=>{if(b)download(b,'measurelab_annotated.png');else setMessage('imageError',true)},'image/png')}catch(e){setMessage('imageError',true)}}
for(const id of ['open','open2'])$(id).addEventListener('click',()=>$('file').click());$('camera').addEventListener('click',()=>$('capture').click());for(const id of ['file','capture'])$(id).addEventListener('change',e=>{loadFile(e.target.files[0]);e.target.value=''});for(const id of ['demo','demo2'])$(id).addEventListener('click',demo);for(const m of document.querySelectorAll('[data-mode]'))m.addEventListener('click',()=>setMode(m.dataset.mode));for(const u of document.querySelectorAll('[data-unit]'))u.addEventListener('click',()=>setUnit(u.dataset.unit));$('calibrate').addEventListener('click',()=>setMode('calibrate'));$('resetcal').addEventListener('click',()=>{if(cal){remember();cal=null;pending=null;setMessage(null);refresh()}});$('ref').addEventListener('change',()=>{if(!validRef()){setMessage('badref',true);return}if(cal&&validRef()!==cal.mm){remember();history.at(-1).ref=String(cal.mm);cal.mm=validRef();}setMessage(null);refresh()});$('undo').addEventListener('click',undo);$('clear').addEventListener('click',()=>{if(measurements.length&&confirm(t('confirmClear'))){remember();measurements=[];selected=null;pending=null;refresh()}});$('plus').addEventListener('click',()=>zoomAt(view.z*1.25));$('minus').addEventListener('click',()=>zoomAt(view.z/1.25));$('fit').addEventListener('click',fitImage);$('actual').addEventListener('click',()=>zoomAt(1));$('showcal').addEventListener('change',draw);$('magnify').addEventListener('change',updateLoupe);$('en').addEventListener('click',()=>setLanguage('en'));$('tr').addEventListener('click',()=>setLanguage('tr'));$('csv').addEventListener('click',exportCSV);$('png').addEventListener('click',exportImage);
const stage=$('stage');stage.addEventListener('dragover',e=>{e.preventDefault();stage.classList.add('dragover')});stage.addEventListener('dragleave',()=>stage.classList.remove('dragover'));stage.addEventListener('drop',e=>{e.preventDefault();stage.classList.remove('dragover');loadFile(e.dataTransfer.files[0])});document.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA'].includes(e.target.tagName))return;if(e.key==='Escape'){pending=null;hover=null;refresh()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}});
new ResizeObserver(resize).observe(stage);setLanguage(lang);resize();
