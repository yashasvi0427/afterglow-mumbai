'use strict';
const rides = [
  {
    "id": "agni",
    "name": "Agni V8",
    "shape": "Mid-engine supercar",
    "hp": 596,
    "sprint": 3.0,
    "vmax": 314
  },
  {
    "id": "kaze",
    "name": "Kaze 900R",
    "shape": "Supersport",
    "hp": 159,
    "sprint": 2.9,
    "vmax": 286
  },
  {
    "id": "tara",
    "name": "Tara ’74",
    "shape": "Classic GT",
    "hp": 150,
    "sprint": 7.3,
    "vmax": 208
  },
  {
    "id": "ghat",
    "name": "Ghat 450",
    "shape": "Adventure tourer",
    "hp": 40,
    "sprint": 6.9,
    "vmax": 150
  },
  {
    "id": "meher",
    "name": "Meher ’68",
    "shape": "Vintage saloon",
    "hp": 57,
    "sprint": 21.9,
    "vmax": 129
  },
  {
    "id": "vayu",
    "name": "Vayu RS",
    "shape": "Sports coupe",
    "hp": 388,
    "sprint": 4.6,
    "vmax": 276
  },
  {
    "id": "riva",
    "name": "Riva 350",
    "shape": "Classic roadster",
    "hp": 20,
    "sprint": 14.3,
    "vmax": 120
  },
  {
    "id": "kiran",
    "name": "Kiran 1.3 S",
    "shape": "Hatchback",
    "hp": 101,
    "sprint": 11.7,
    "vmax": 183
  },
  {
    "id": "vega",
    "name": "Vega 450R",
    "shape": "Faired sport",
    "hp": 54,
    "sprint": 4.8,
    "vmax": 192
  },
  {
    "id": "aara",
    "name": "Aara GT",
    "shape": "Sport sedan",
    "hp": 204,
    "sprint": 7.2,
    "vmax": 230
  },
  {
    "id": "raahi",
    "name": "Raahi 125",
    "shape": "City commuter",
    "hp": 11,
    "sprint": 27.5,
    "vmax": 104
  },
  {
    "id": "sahyadri",
    "name": "Sahyadri X",
    "shape": "Mid-size SUV",
    "hp": 182,
    "sprint": 8.9,
    "vmax": 184
  }
];
(() => {
 const $ = id => document.getElementById(id);
 const imageFor = ride => 'assets/'+(ride.id==='agni'?'cover':ride.id)+'.webp';
 const choices = $('models'), garage=$('showroom'), cinema=$('cinema'), clip=cinema?.querySelector('video');
 const selected = new URLSearchParams(location.search).get('ride');
 let active = 0, nextImage=0, notice;
 function setRide(index,update=true) {
   const n=rides.length;
   active=(index+n)%n;
   const ride=rides[active];
   $('position').textContent=String(active+1).padStart(2,'0');
   $('shape').textContent=ride.shape;
   $('model').textContent=ride.name;
   $('power').textContent=ride.hp+' hp';
   $('sprint').textContent=ride.sprint.toFixed(1)+' s';
   $('speed').textContent=ride.vmax+' km/h';
   $('drive').href='play/?ride='+ride.id;
   $('drive').setAttribute('aria-label','Play free with the '+ride.name);
   [...choices.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
   const token=++nextImage;
   const load = new Image();
   load.onload=()=>{
     if(token!==nextImage)return;
     $('shot').src=load.src;
     $('shot').alt='The '+ride.name+' on Marine Drive at sunset';
   };
   load.src=imageFor(ride);
   if (update) {
     const url=new URL(location.href);
     url.hash='';
     if(active===0)url.searchParams.delete('ride');
     else url.searchParams.set('ride',ride.id);
     history.replaceState({},'',url);
   }
 }
 rides.forEach((ride,i)=>{
   const btn=document.createElement('button'), label=document.createElement('span'), img=document.createElement('img');
   img.loading='lazy';
   img.alt='';
   img.src=imageFor(ride);
   label.textContent=ride.name;
   btn.append(img,label);
   btn.onclick=()=>{
     setRide(i);
     garage.close();
     $('drive').focus({preventScroll:true});
     if(scrollY>50) $('top').scrollIntoView();
   };
   choices.append(btn);
 });
 setRide(Math.max(0,rides.findIndex(r=>r.id===selected)),false);
 $('prev').onclick=()=>setRide(active-1);
 $('next').onclick=()=>setRide(active+1);
 document.addEventListener('keydown',e=>{
   if (garage.open || cinema?.open || e.altKey || e.ctrlKey || e.metaKey || scrollY>=$('top').offsetHeight) return;
   if(e.key==='ArrowLeft')setRide(active-1);
   if(e.key==='ArrowRight')setRide(active+1);
 });
 let touch;
 const region=document.querySelector('.scene');
 region.addEventListener('touchstart',e=>{touch=e.touches[0];},{passive:true});
 region.addEventListener('touchend',e=>{
   if(!touch)return;
   const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
   if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.4)setRide(active+(dx<0?1:-1));
   touch=null;
 },{passive:true});
 for(const btn of document.querySelectorAll('.viewGarage'))btn.onclick=()=>{
   garage.showModal();
   choices.children[active].focus();
 };
 for(const modal of [garage,cinema].filter(Boolean)) {
   modal.querySelector('[data-close]').onclick=()=>modal.close();
   modal.addEventListener('click',e=>{
     if(e.target!==modal)return;
     const r=modal.getBoundingClientRect();
     if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)modal.close();
   });
 }
 const watch = () => {
   cinema.showModal();
   clip.play().catch(()=>{});
 };
 if(cinema) {
   document.querySelector('.watch').onclick=e=>{e.preventDefault();watch();};
   cinema.addEventListener('close',()=>{clip.pause();if(location.hash==='#trailer')history.replaceState({},'',location.pathname+location.search);});
 }
 function showHash(){
   if(location.hash==='#credits')$('credits').open=true;
   if(cinema&&location.hash==='#trailer'&&!cinema.open)watch();
 }
 window.addEventListener('hashchange',showHash);
 showHash();
 $('share').onclick=async()=>{
   const url=new URL('./',location.href);
   if(active!==0)url.searchParams.set('ride',rides[active].id);
   try{
     if(navigator.share) {
       await navigator.share({title:'Afterglow · Mumbai',text:'Take the '+rides[active].name+' down Marine Drive at sunset.',url:url.href});
       return;
     }
     await navigator.clipboard.writeText(url.href);
     $('notice').textContent='Game link copied';
     $('notice').hidden=false;
     clearTimeout(notice);
     notice=setTimeout(()=>{$('notice').hidden=true;},3000);
   }catch(e){if(e.name!=='AbortError')window.prompt('Copy this game link',url.href);}
 };
})();
