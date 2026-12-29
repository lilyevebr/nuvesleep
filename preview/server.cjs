
const {Liquid}=require('liquidjs'),fs=require('fs'),p=require('path');
const folder=p.resolve(__dirname,'..');
process.chdir(folder);
const text=x=>fs.readFileSync(p.join(folder,x),'utf8'),asset=x=>'/assets/'+x;
const data=JSON.parse(text('preview/products.json')).products;
const photos=new Map();
const catalog={};
for(const item of data){
 for(const v of item.variants){
    v.price=Math.round(v.price*100);v.compare_at_price=Math.round((v.compare_at_price||0)*100);
 }
 const images=item.images;
 images.forEach((img,n)=>photos.set(img.src,p.join('migracao/fotos-catalogo',item.handle.slice(0,55),String(n+1).padStart(2,'0')+p.extname(img.src))));
 const variants=item.variants.map(v=>({...v,featured_image:images.find(i=>i.id===v.featured_image?.id)}));
 catalog[item.handle]={...item,images,variants,url:'/products/'+item.handle,featured_image:images[0],price:variants[0].price,selected_or_first_available_variant:variants.find(v=>v.available)||variants[0],has_only_default_variant:variants[0].title==='Default Title',description:item.body_html};
}
function convert(s){
 return s.replace(/{% schema %}[\s\S]*?{% endschema %}/g,'').replace(/{% form 'product'.*?%}/g,'<form class="nv-buy" method="post">').replace(/{% form .*?%}/g,'<form>').replaceAll('{% endform %}','</form>').replace(/{% render block %}/g,'').replace(/{% paginate .*?%}|{% endpaginate %}/g,'');
}
const engine=new Liquid({root:folder+'/snippets',extname:'.liquid',fs:{...require('liquidjs').defaultOptions.fs,readFile:async path=>convert(fs.readFileSync(path,'utf8'))}});
for(const [k,fn] of Object.entries({asset_url:asset,stylesheet_tag:a=>'<link rel="stylesheet" href="'+a+'">',image_url:a=>a?.src,image_tag:a=>'<img src="'+a+'" alt="">',money:a=>'$'+(a/100).toFixed(2),money_with_currency:a=>'$'+(a/100).toFixed(2)+' USD',payment_type_svg_tag:a=>a,structured_data:()=> '{}',default_errors:()=>'',file_url:a=>'/migracao/videos/'+a}))engine.registerFilter(k,fn);
const defaults=arr=>Object.fromEntries(arr.map(a=>[a.id,a.default??'']));
const settings=defaults(JSON.parse(text('config/settings_schema.json'))[0].settings);
const sections={};
async function render(key,ctx){
 let raw=text('sections/'+key+'.liquid'),meta=JSON.parse(raw.split('{% schema %}')[1].split('{% endschema %}')[0]);
 return await engine.parseAndRender(convert(raw),{...ctx,section:{settings:defaults(meta.settings||[]),blocks:[]}});
}
async function make(name,item,extra={}){
 const ctx={settings,shop:{name:'Nuve',customer_accounts_enabled:true},routes:{root_url:'index.html',all_products_collection_url:'collection.html',cart_url:'cart.html',search_url:'search.html'},request:{locale:{iso_code:'en'}},page_title:item?.title||'Nuve',product:item,cart:{item_count:0,'empty?':true},all_products:catalog,collection:{title:'Products',products:Object.values(catalog).slice(0,12)},...extra};
 let layout=text('layout/theme.liquid');
 for(const k of ['announcement','header','footer']){
    const key='block'+k;ctx[key]=await render(k,ctx);
    layout=layout.replace("{% section '"+k+"' %}",'{{ '+key+' }}');
 }
 let main='';
 for(const key of JSON.parse(text('templates/'+name+'.json')).order) main+=await render(key,ctx);
 const html=await engine.parseAndRender(layout,{...ctx,content_for_layout:main});
 return html;
}

const http=require('node:http');
const allowed={'/assets/':folder+'/assets/','/migracao/videos/':'migracao/videos/'};
const types={'.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.ttf':'font/ttf','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.avif':'image/avif','.mp4':'video/mp4'};
const lineItems=new Map();
const visible=Object.values(catalog).filter(x=>Number(x.price)>0);
const best=fs.readFileSync('migracao/colecoes.txt','utf8').split(/\r?\n\r?\n/)[0];
const schema=JSON.parse(text('config/settings_schema.json'));
for(const el of schema[1]?.settings||[])settings[el.id]={sources:[{format:'mp4',url:'/migracao/videos/'+el.label}]};
settings.videos=true;
settings.nuve_offer=true;
settings.nuve_threshold=100;
settings.nuve_timer=true;
const icons=JSON.parse(fs.readFileSync('preview/pagamento.json','utf8'));
const pol=fs.readdirSync('migracao/politicas').filter(x=>x.endsWith('.html')).map(x=>({title:x.slice(0,-5).replaceAll('-',' '),url:'/policies/'+x.slice(0,-5),body:true}));
const port=Number(process.argv[2]||4173);
http.createServer(async(req,res)=>{
 const send=(body,code=200,type='text/html; charset=utf-8')=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body)};
 try{
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))return send('Invalid host',403);
 if(req.method==='POST'&&req.headers.origin!=='http://'+req.headers.host)return send('Local only',403);
 const u=new URL(req.url,'http://127.0.0.1:'+port),path=decodeURIComponent(u.pathname);
 if(photos.has(path)){
   const photo=photos.get(path);
   res.writeHead(200,{'Content-Type':types[p.extname(photo)]});
   return fs.createReadStream(photo).pipe(res);
 }
 for(const [prefix,dir] of Object.entries(allowed))if(path.startsWith(prefix)){
   const name=path.slice(prefix.length),mime=types[p.extname(name).toLowerCase()];
   if(!mime||!/^[-a-zA-Z0-9_.]+$/.test(name)||!fs.existsSync(dir+name))return send('Missing',404);
   const length=fs.statSync(dir+name).size;
   const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
   const start=range?Number(range[1]):0,end=range?.[2]?Math.min(+range[2],length-1):length-1;
   if(end<start)return send('',416);
   res.writeHead(range?206:200,{'Content-Type':mime,'Content-Length':end-start+1,'Accept-Ranges':'bytes',...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+length}:{})});
   fs.createReadStream(dir+name,{start,end}).pipe(res);return;
 }
 if(path==='/favicon.ico')return send('',204);

 if(['/cart/update.js','/cart/add.js'].includes(path)&&req.method==='POST'){
   const bad=msg=>send(JSON.stringify({description:msg}),422,'application/json');
   const ok=data=>send(JSON.stringify(data),200,'application/json');
   if(!req.headers['content-type']?.startsWith('application/json'))return bad('JSON expected');
   let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>32000)return bad('Invalid request')}
   const body=JSON.parse(raw);
   if(path==='/cart/add.js'){
     const lines=[];
     for(const it of body.items){
       const x=visible.find(x=>x.variants.some(v=>v.id===it.id));
       const v=x?.variants.find(v=>v.id===it.id);
       if(!v?.available||!Number.isInteger(it.quantity)||it.quantity<1||it.quantity>999)return bad('Item unavailable');
       const role=['device','case'].includes(it.properties?._nuve_gift)?it.properties._nuve_gift:'';
       const key=it.id+':'+role;
       lines.push([key,{x,v,key,role,quantity:(lineItems.get(key)?.quantity||0)+it.quantity}]);
     }
     for(const [key,value] of lines)lineItems.set(key,value);
     return ok({items:body.items});
   }
   if(body.discount)return ok({discount_codes:[{code:body.discount,applicable:false}]});
   for(const [key,q] of Object.entries(body.updates||{})){
     if(!lineItems.has(key)||!Number.isInteger(q)||q<0||q>999)return bad('Invalid quantity');
   }
   for(const [key,q] of Object.entries(body.updates||{})){
     if(!q)lineItems.delete(key);else lineItems.get(key).quantity=q;
   }
   return ok({});
 }
 if(path==='/cart'&&req.method==='POST')return send('Prévia local. Checkout desativado.');
 const countDevice=[...lineItems.values()].filter(l=>l.role==='device').reduce((n,l)=>n+l.quantity,0);
 const items=[...lineItems.values()].map(({x,v,quantity,key,role})=>({
    key,quantity,product:x,variant:v,variant_id:v.id,title:x.title,image:x.featured_image,url:x.url+'?variant='+v.id,properties:{_nuve_gift:role},
    original_price:v.price,original_line_price:v.price*quantity,final_line_price:v.price*(role==='case'?Math.max(0,quantity-countDevice):quantity)
 }));
 const cart={items,item_count:items.reduce((n,l)=>n+l.quantity,0),total_price:items.reduce((n,l)=>n+l.final_line_price,0),total_discount:items.reduce((n,l)=>n+l.original_line_price-l.final_line_price,0)};
 const ctx={cart,shop:{name:'Nuve',customer_accounts_enabled:false,enabled_payment_types:icons,policies:pol,domain:'Nuve'},routes:{root_url:'/',search_url:'/search',cart_url:'/cart',all_products_collection_url:'/collections/all'},collections:{bestsellers:{url:'/collections/bestsellers'}}};
 let item=Object.values(catalog).find(x=>x.url===path||'/'+x.id+'.html'===path),key='index';
 if(item){
   key='product';
   const selected=item.variants.find(v=>v.id===Number(u.searchParams.get('variant')));
   if(selected)item={...item,selected_variant:selected,selected_or_first_available_variant:selected};
 }
 else if(path.startsWith('/collections/')||path==='/collection.html'){
   key='collection';const isBest=path.endsWith('bestsellers'),sort=u.searchParams.get('sort_by');
   const list=visible.filter(x=>!isBest||best.includes(x.handle));
   if(sort==='low'||sort==='high')list.sort((a,b)=>(a.price-b.price)*(sort==='low'?1:-1));
   ctx.collection={title:isBest?'Bestsellers':'Products',products:list,sort_by:sort,sort_options:[{value:'default',name:'Featured'},{value:'low',name:'Price, low to high'},{value:'high',name:'Price, high to low'}]};
 }else if(path==='/search'){key='search';const terms=u.searchParams.get('q')||'';ctx.search={terms,results:visible.filter(x=>x.title.toLowerCase().includes(terms.toLowerCase()))}}
 else if(path==='/cart')key='cart';
 else if(path.startsWith('/pages/')||path.startsWith('/policies/')){
   key='page';const handle=path.split('/').at(-1);ctx.page={handle,title:handle==='contact'?'Contact':handle.replaceAll('-',' '),content:pol.some(x=>x.url===path)?fs.readFileSync('migracao/politicas/'+handle+'.html','utf8'):''};
 }else if(!['/','/index.html'].includes(path))return send('Not found',404);
 const html=await make(key,item,ctx);
 send(html.replace('>Buy it now</button>','>Buy with <b>shop Pay</b></button>').replace('</head>',"<script>document.addEventListener('click',e=>{if(e.target.closest('[name=checkout]')){e.preventDefault();alert('Prévia local. O checkout funciona apenas na Shopify.')}});document.addEventListener('submit',e=>{if(e.target.querySelector('[name=\"contact[email]\"]')){e.preventDefault();alert('Prévia local. Nenhuma mensagem enviada.')}})</script></head>"));
 }catch(e){console.error(e);if(!res.headersSent)send('Preview error',500);else res.end()}
}).listen(port,'127.0.0.1',()=>console.log('Nuve local http://127.0.0.1:'+port));
