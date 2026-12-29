(()=>{
const root=window.Shopify?.routes?.root||'/';
let drawer=document.querySelector('#nv-drawer');
let host=drawer?.querySelector('#nv-lines');
document.addEventListener('shopify:section:load',()=>{
 drawer=document.querySelector('#nv-drawer');
 host=drawer?.querySelector('#nv-lines');
});
let busy=false;
const pageCart=()=>document.querySelector('main [data-lines]');
const moneyError='Please check your cart before trying again.';
function startClock(reset=false){
 const clocks=document.querySelectorAll('[data-countdown]');
 if(!clocks.length)return;
 let until=Number(sessionStorage.getItem('nuve-until'));
 if(!until||reset){until=Date.now()+300000;sessionStorage.setItem('nuve-until',String(until))}
 const secs=Math.max(0,Math.ceil((until-Date.now())/1000));
 for(const el of clocks){el.textContent=[Math.floor(secs/60),secs%60].map(n=>String(n).padStart(2,'0')).join(':');el.parentNode.hidden=!secs}
}
startClock();setInterval(()=>startClock(),1000);
async function post(path,body){
 const response=await fetch(root+path,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body)});
 const data=await response.json();
 if(!response.ok||data.status>=400)throw Error(data.description||moneyError);
 return data;
}
async function renderCart(open=true){
 const res=await fetch(root+'cart',{cache:'no-store'});
 if(!res.ok)throw Error(moneyError);
 const doc=new DOMParser().parseFromString(await res.text(),'text/html');
 const cart=doc.querySelector('main [data-lines]');
 if(!cart)throw Error(moneyError);
 const count=Number(cart.dataset.count);
 const badge=document.getElementById('nv-count');
 if(badge){badge.hidden=!count;badge.textContent=count}
 if(!count)sessionStorage.removeItem('nuve-until');
 if(pageCart())pageCart().replaceWith(cart.cloneNode(true));
 if(host)host.replaceChildren(cart);
 startClock();
 if(open&&drawer&&!drawer.open)drawer.showModal();
 return cart;
}
async function changeLine(row,q){
 const container=row.closest('[data-lines]');
 const changes={[row.dataset.line]:q};
 if(!Number.isInteger(q)||q<0||q>999)throw Error('Please check the quantity.');
 const key=row.dataset.role;
 if(key==='device'||key==='case'){
    const device=container.querySelector('[data-role=device]'),gift=container.querySelector('[data-role=case]');
    if(device&&gift){
      if(key==='device')changes[gift.dataset.line]=Math.min(q,Number(gift.dataset.qty)+Math.max(0,q-Number(device.dataset.qty)));
      if(key==='case'&&q>Number(device.dataset.qty))throw Error('One free case per device. Increase the device quantity first.');
    }
 }
 await post('cart/update.js',{updates:changes});
}
async function updateCart(container,fn){
 if(busy)return;
 busy=true;
 const pos=container.querySelector('.nc-main')?.scrollTop||0;
 container.setAttribute('aria-busy','true');
 try{
    const message=await fn();
    await renderCart(drawer.open);
    document.querySelectorAll('[data-lines]').forEach(c=>{
       if(c.querySelector('.nc-main'))c.querySelector('.nc-main').scrollTop=pos;
       if(message&&c.querySelector('[data-note]'))c.querySelector('[data-note]').textContent=message;
    });
 }catch(e){const note=container.querySelector('[data-note]');if(note)note.textContent=e.message;container.querySelectorAll('[data-qty]').forEach(r=>r.querySelector('input').value=r.dataset.qty)}
 finally{container.removeAttribute('aria-busy');busy=false}
}
function setupPacks(kit){
 const picker=kit.querySelector('select[name=id]');
 const controls=kit.querySelector('[data-options]');
 const sync=(updateUrl)=>{
   const active=controls.querySelector('input[type=radio]:checked');
   const box=active.closest('.nk-box');
   controls.querySelectorAll('[data-case]').forEach(el=>el.disabled=!box.contains(el));
   const addon=box.querySelector('[data-case]:checked');
   picker.value=addon?.value||active.value;
   const option=picker.selectedOptions[0];
   kit.querySelector('[data-case-total]').textContent=addon?' · '+option.dataset.total:'';
   kit.parentElement.querySelector('[data-pack-total]').textContent=option.dataset.total;
   if(updateUrl){
     const url=new URL(location.href);
     url.searchParams.set('variant',option.value);
     history.replaceState(history.state,'',url);
   }
   picker.dispatchEvent(new Event('change',{bubbles:true}));
 };
 controls.addEventListener('change',()=>sync(true));
 sync(false);
 kit.querySelector('.nv-pack').hidden=true;
 controls.hidden=false;
}
function setupGallery(g){
 const dialog=g.querySelector('dialog');
 const buttons=[...g.querySelectorAll('[data-img]')];
 const current=buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true');
 if(!buttons.length)return;
 g.querySelectorAll('[data-prev]').forEach(b=>b.disabled=current<=0);
 g.querySelectorAll('[data-next]').forEach(b=>b.disabled=current===buttons.length-1);
 if(!dialog)return;
 g.querySelector('[data-zoom]').onclick=()=>{
   const src=g.querySelector('.nv-cover img');
   dialog.querySelector('img').src=src.currentSrc||src.src;
   dialog.querySelector('img').alt=src.alt;
   dialog.showModal();
 };
 dialog.querySelector('[data-close-photo]').onclick=()=>dialog.close();
 dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
 g.addEventListener('keydown',e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     e.preventDefault();advance(g,e.key==='ArrowLeft'?-1:1);
   }
 });
}
document.querySelectorAll('[data-gallery]').forEach(setupGallery);
document.addEventListener('shopify:section:load',e=>e.target.querySelectorAll('[data-gallery]').forEach(setupGallery));
function setupOffer(){
 const kit=document.querySelector('.nk');
 if(!kit||kit.dataset.ready)return;
 kit.dataset.ready='1';
 if(kit.hasAttribute('data-v2'))setupPacks(kit);
 else {
 const extra=kit.querySelector('.nk-extra');
 const select=()=>{
   const box=kit.querySelector('input[type=radio]:checked')?.closest('.nk-box');
   if(extra&&box)box.insertBefore(extra,box.querySelector('.nk-gift'));
   const native=kit.querySelector('.nk-accelerated');
   if(native){
      const useNative=!kit.querySelector('[data-gift]:checked,[data-spare]:checked');
      native.hidden=!useNative;
      kit.querySelector('.nk-quick').hidden=useNative;
   }
 };
 select();kit.querySelectorAll('[type=radio],[data-spare]').forEach(r=>r.addEventListener('change',select));
 const spare=kit.querySelector('[data-spare]');
 if(spare){spare.id='nuve-refill';spare.setAttribute('aria-label','Replacement set');kit.querySelector('[data-spare-text]').htmlFor=spare.id}
 }
 const sticky=document.querySelector('.nk-sticky');
 if(sticky){
   let update=()=>sticky.hidden=kit.getBoundingClientRect().bottom>0||document.querySelector('footer')?.getBoundingClientRect().top<innerHeight;
   window.addEventListener('scroll',update,{passive:true});update();
 }
}
setupOffer();document.addEventListener('shopify:section:load',setupOffer);
function slide(btn){
 const g=btn.closest('[data-gallery]'),cover=g.querySelector('.nv-cover img');
 cover.removeAttribute('srcset');cover.src=btn.dataset.src;cover.alt=btn.querySelector('img').alt;
 const thumbs=[...g.querySelectorAll('[data-img]')];
 thumbs.forEach(b=>b.setAttribute('aria-pressed',b===btn));
 g.querySelectorAll('[data-prev]').forEach(b=>b.disabled=btn===thumbs[0]);
 g.querySelectorAll('[data-next]').forEach(b=>b.disabled=btn===thumbs.at(-1));
 const zoom=g.querySelector('dialog[open] img');
 if(zoom){zoom.src=cover.src;zoom.alt=cover.alt}
 const strip=btn.parentElement;
 if(strip.scrollWidth>strip.clientWidth)strip.scrollTo({left:btn.offsetLeft-strip.offsetLeft-(strip.clientWidth-btn.offsetWidth)/2,behavior:'smooth'});
}
function advance(g,step){
 const all=[...g.querySelectorAll('[data-img]')];
 const active=all.findIndex(b=>b.getAttribute('aria-pressed')==='true');
 const target=all[Math.max(0,active+step)];if(target)slide(target);
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
   const menu=document.querySelector('.nv-mobile[open]');
   if(menu){menu.open=false;menu.querySelector('summary').focus()}
 }
});
let start;
document.addEventListener('touchstart',e=>{start=e.touches[0]}, {passive:true});
document.addEventListener('touchend',e=>{
 const gallery=e.target.closest('.nk-product [data-gallery]');
 if(!gallery||!start)return;
 const dx=e.changedTouches[0].clientX-start.clientX;
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-start.clientY))advance(gallery,dx<0?1:-1);
 start=null;
},{passive:true});
document.addEventListener('click',e=>{
 const t=e.target;
 const menu=document.querySelector('.nv-mobile[open]');
 if(menu&&(!menu.contains(t)||t.closest('a')))menu.open=false;
 if(t.closest('[data-nv-cart]')&&drawer?.showModal&&!e.ctrlKey&&!e.metaKey){e.preventDefault();renderCart().catch(()=>location.assign(root+'cart'));return}
 if(t===drawer||t.closest('.nv-close')){drawer.close();return}
 const thumb=t.closest('[data-img]');if(thumb){slide(thumb);return}
 if(t.closest('[data-next],[data-prev]')){advance(t.closest('[data-gallery]'),t.closest('[data-next]')?1:-1);return}
 if(t.closest('[data-sticky]')){document.querySelector('.nk .nk-add').click();return}
 const step=t.closest('[data-step]'),add=t.closest('[data-upsell]');
 if(step){
    const row=step.closest('[data-line]');
    const q=step.dataset.step==='delete'?0:Number(row.dataset.qty)+Number(step.dataset.step);
    updateCart(row.closest('[data-lines]'),()=>changeLine(row,q));
 }else if(add){
    updateCart(add.closest('[data-lines]'),async()=>{await post('cart/add.js',{items:[{id:Number(add.dataset.upsell),quantity:1}]})});
 }
});
document.addEventListener('change',e=>{
 const input=e.target;
 if(input.matches('.nc-qty input')){
   const row=input.closest('[data-line]');
   if(!input.validity.valid||!input.value){input.value=row.dataset.qty;return}
   updateCart(row.closest('[data-lines]'),()=>changeLine(row,Number(input.value)));return;
 }
 if(!input.matches('.nv-buy select')||input.closest('[data-v2]'))return;
 const opt=input.selectedOptions[0],box=input.closest('[data-purchase]');
 const addButton=input.form.querySelector('[name=add]');
 addButton.disabled=opt.disabled;
 addButton.textContent=opt.disabled?'Sold out':'Add to cart';
 box.querySelector('[data-price]').textContent=opt.dataset.price;
 box.querySelector('[data-old]').textContent=opt.dataset.old;
 if(opt.dataset.image)document.querySelector('[data-img="'+opt.dataset.image+'"]')?.click();
 const u=new URL(location.href);u.searchParams.set('variant',opt.value);history.replaceState({},'',u);
});
document.addEventListener('submit',async e=>{
 const form=e.target;
 if(form.matches('.nc-finish')&&busy){e.preventDefault();return}
 if(form.matches('.nc-code')){
   e.preventDefault();
   const code=form.elements.code.value.trim();if(!code)return;
   updateCart(form.closest('[data-lines]'),async()=>{
     const result=await post('cart/update.js',{discount:code});
     if(result.discount_codes?.some(d=>d.applicable===false))return "This code isn't valid for the current cart.";
     return result.discount_codes?.some(d=>d.applicable)?'Discount applied.':'Check your discount at checkout.';
   });return;
 }
 if(!form.matches('.nv-buy')||e.submitter?.closest('.nk-accelerated'))return;
 if(form.querySelector('.nk-accelerated')&&!['add','nuve-fast'].includes(e.submitter?.name))return;
 e.preventDefault();if(busy)return;
 const data=new FormData(form),error=form.querySelector('[data-error]');
 const qty=Number(data.get('quantity')||1),id=Number(data.get('id'));
 const gift=form.querySelector('[data-gift]:checked'),spare=form.querySelector('[data-spare]:checked');
 const items=[{id,quantity:qty}];
 if(gift){items[0].properties={_nuve_gift:'device'};items.push({id:Number(gift.dataset.gift),quantity:qty,properties:{_nuve_gift:'case'}})}
 if(spare)items.push({id:Number(spare.value),quantity:qty});
 busy=true;error.textContent='';
 const buttons=form.querySelectorAll('button[name=add],button[name=nuve-fast]');buttons.forEach(b=>b.disabled=true);
 try{
   await post('cart/add.js',{items});
   const cart=await renderCart().catch(()=>{location.assign(root+'cart');return null});if(!cart)return;
   startClock(true);
   if(e.submitter?.name==='nuve-fast'&&!cart.querySelector('[data-gift-error]')){
     busy=false;
     cart.querySelector('.nc-pay')?.click();
   }
 }catch(err){error.textContent=err.message||moneyError}
 finally{buttons.forEach(b=>b.disabled=false);busy=false}
});
})();