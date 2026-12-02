const fs = require('node:fs');
(async()=>{
 const targets=await(await fetch('http://127.0.0.1:9222/json')).json();
 const ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let seq=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){pending.get(m.id)?.(m);pending.delete(m.id);}};
 const send=(method,params={})=>new Promise(resolve=>{const id=++seq;pending.set(id,resolve);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw Error(JSON.stringify(r.result.exceptionDetails));return r.result.result.value;};
 await send('Page.enable');await send('Page.navigate',{url:'http://127.0.0.1:8000'});
 for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,500));if(await run("typeof page === 'function'"))break;}
 await new Promise(r=>setTimeout(r,5000));
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const ready=async expression=>{for(let i=0;i<60;i++){try{if(await run(expression))return;}catch{}await wait(100);}throw Error('Page not ready: '+expression);};
 const navigate=async path=>{await send('Page.navigate',{url:'http://127.0.0.1:8000/'+path});await wait(250);await ready("document.readyState==='complete'");};
 const assert=async(name,expression)=>{if(!await run(expression))throw Error(name);console.log('PASS '+name);};
 async function paymentChecks(){
   await navigate('index.html');
   await run("localStorage.clear();sessionStorage.clear();defaults();choose(bikes[0]);$('bookingForm').requestSubmit();true");
   await ready("location.pathname==='/payment.html' && !!document.getElementById('payButton')");
   await assert('Checkout navigation, price, no premature booking',"$('orderSummary').textContent.includes('2,00') && bookings().length===0 && !$('paymentControls').hidden");
   await run("$('declineButton').click();true");
   await assert('Declined payment creates no booking',"bookings().length===0 && $('paymentStatus').textContent.includes('refus')");
   for(const width of [1440,390]){
     await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
     await assert('Checkout layout '+width,'document.documentElement.scrollWidth<=innerWidth');
     const shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('payment-preview-'+width+'.png',Buffer.from(shot.result.data,'base64'));
   }
   await run("$('backLink').click();true");await ready("location.pathname==='/index.html' && typeof page==='function'");
   await assert('Cancel checkout leaves no reservation',"rows().length===0 && !sessionStorage.getItem(Nuigo.pendingKey)");
   await run("defaults();choose(bikes[1]);$('duration').value='2';$('bookingForm').requestSubmit();true");
   await ready("location.pathname==='/payment.html' && typeof bookings==='function'");
   await assert('Correct two-hour sport price',"$('orderSummary').textContent.includes('6,00')");
   await run("$('payButton').click();$('payButton').click();true");
   await ready("!$('viewBookings').hidden");
   await assert('Success and double-click protection',"bookings().length===1 && bookings()[0].price===6 && bookings()[0].payment==='demo'");
   await assert('Pickup details and map link',"document.querySelectorAll('.pickup-details dd').length===3 && !$('pickupMap').hidden && $('pickupMap').href.includes(encodeURIComponent(order.bike))");
   await run("$('pickupMap').click();true");await ready("typeof showBike==='function'");
   await assert('Confirmation returns to selected bike',"$('bike').value===bikes[1].name && markers[1].marker.isPopupOpen()");
   await navigate('payment.html');
   await assert('Reload does not repeat payment',"bookings().length===1 && $('paymentControls').hidden && !$('viewBookings').hidden");
   await run("$('viewBookings').click();true");await ready("typeof page==='function'");
   await assert('Confirmed booking displayed',"$('reservations').classList.contains('active') && document.querySelectorAll('.reservation-card').length===1");
   await run("const paid=rows()[0];sessionStorage.setItem(Nuigo.pendingKey,JSON.stringify({...paid,id:'conflict-test'}));true");
   await navigate('payment.html');await run("$('payButton').click();true");await wait(900);
   await assert('Conflict rechecked at payment',"bookings().length===1 && $('viewBookings').hidden && $('paymentStatus').textContent.includes('horaire')");
   await run("const past={...order,id:'past',start:Date.now()-3600000,end:Date.now()};sessionStorage.setItem(Nuigo.pendingKey,JSON.stringify(past));true");
   await navigate('payment.html');await run("$('payButton').click();true");await wait(900);
   await assert('Expired checkout rejected',"bookings().length===1 && $('viewBookings').hidden && $('paymentStatus').textContent.includes('pass')");
   await run("sessionStorage.clear();true");await navigate('payment.html');
   await assert('Direct empty checkout handled',"$('paymentControls').hidden && $('paymentStatus').textContent.includes('Aucune')");
   await run("localStorage.clear();true");await navigate('index.html');
 }
 const result=await run(`(async()=>{
 const checks=[];const check=(name,ok)=>{checks.push({name,ok});if(!ok)throw Error(name)};
 localStorage.removeItem(key);render();
 check('Distance hidden before location',[...document.querySelectorAll('.bike-distance')].every(e=>!e.textContent));
 markers[1].marker.fire('click');check('Marker selects matching card',document.querySelector('.bike-card.selected').id==='bike-card-1' && $('bike').value===bikes[1].name);
 document.querySelector('.show-on-map').click();check('Card opens matching marker',markers[0].marker.isPopupOpen() && $('bike').value===bikes[0].name);
 $('duration').value='2';$('duration').dispatchEvent(new Event('change'));check('Live price and payment amount',$('priceCalculation').textContent.includes('4,00') && $('checkoutLabel').textContent.includes('4,00'));
 document.querySelector('[data-minutes="30"]').click();check('Quick departure',candidate().start-Date.now()>=1799000 && candidate().start-Date.now()<1860000);
 const reserved=candidate();save([{...reserved,id:'ux-conflict'}]);estimate();check('Inline conflict and recovery',!!$('timeError').textContent && !$('nextSlot').hidden);$('nextSlot').click();check('Suggested slot available',validateBooking() && !conflict(rows(),candidate()));
 localStorage.removeItem(key);$('bike').value='';validateBooking(true);check('Required bike focus',document.activeElement===$('bike') && !!$('bikeError').textContent);choose(bikes[0]);$('duration').value='1';estimate();
 check('Profile settings location',!!$('logoutBtn').closest('.profile-settings') && !$('logoutBtn').closest('.sidebar'));
 check('Leaflet loaded',!!map);check('Real tiles loaded', [...document.querySelectorAll('.leaflet-tile')].some(i=>i.complete&&i.naturalWidth));
 const old=map.getCenter();map.panBy([100,0],{animate:false});check('Map pans',old.lng!==map.getCenter().lng);map.zoomIn();
 $('search').value='sport';$('search').dispatchEvent(new Event('input'));check('Search filters',document.querySelectorAll('.bike-card:not([hidden])').length===1);$('resetMap').click();check('Reset search',document.querySelectorAll('.bike-card:not([hidden])').length===3);
 for(const b of document.querySelectorAll('.nav-link')){b.click();check('Tab '+b.dataset.page,$(b.dataset.page).classList.contains('active'));}
 $('fullName').value='Test';$('email').value='test@example.com';$('profileForm').requestSubmit();check('Profile saved',localStorage.getItem('nuigoName')==='Test');
 for(const b of document.querySelectorAll('.select-bike')){b.click();check('Select '+b.dataset.bike,$('bike').value===b.dataset.bike);}
 const c=candidate();save([{...c,id:crypto.randomUUID(),cancelled:false,payment:'demo'}]);render();
 check('Overlap rejected',!!conflict(rows(),c));
 const r=rows()[0];check('Adjacent time allowed',!conflict(rows(),{...r,start:r.end,end:r.end+3600000}));
 r.start=Date.now()-1000;r.end=Date.now()+3000;save([r]);render();availability();check('Occupied bicycle', $('count').textContent.startsWith('2'));check('Active countdown',document.querySelector('.countdown').textContent.includes('Temps restant'));
 await new Promise(r=>setTimeout(r,4100));check('Expired booking',document.querySelector('.countdown').textContent==='Termin\u00e9e');check('Bike released',$('count').textContent.startsWith('3'));
 r.start=Date.now()+60000;r.end=r.start+3600000;save([r]);render();window.confirm=()=>true;document.querySelector('.cancel-button').click();await new Promise(r=>setTimeout(r,250));check('Cancel',rows()[0].cancelled);
 $('profileShortcut').click();check('Avatar opens profile',$('profil').classList.contains('active'));$('logoutBtn').click();check('Clear profile',!localStorage.getItem('nuigoName'));
 for(const {marker,bike} of markers){marker.openPopup();marker.getPopup().getElement().querySelector('button').click();check('Map popup '+bike.name,$('bike').value===bike.name);marker.closePopup();}
 Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:ok=>ok({coords:{latitude:48.003,longitude:.198}})}});$('locateBtn').click();check('Location success',!!userMarker&&!$('locateBtn').disabled);check('Distances after location',[...document.querySelectorAll('.bike-distance')].every(e=>e.textContent.includes('m')));
 Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(ok,fail)=>fail({code:1})}});$('locateBtn').click();check('Location denial handled',!$('locateBtn').disabled);
 localStorage.removeItem(key);page('accueil');render();availability();$('resetMap').click();$('message').classList.remove('show');window.scrollTo(0,0);return checks;
 })()`);console.log(JSON.stringify(result,null,2));
 for(const width of [1440,390]){await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await run('map.invalidateSize();true');await new Promise(r=>setTimeout(r,500));await assert('No horizontal overflow '+width,'document.documentElement.scrollWidth<=innerWidth');if(width===390)await assert('Mobile navigation stays at bottom',"getComputedStyle(document.querySelector('.sidebar nav')).position==='fixed' && Math.abs(document.querySelector('.sidebar nav').getBoundingClientRect().bottom-innerHeight)<2");const metrics=await send('Page.getLayoutMetrics');const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:metrics.result.cssContentSize.height,scale:1}});fs.writeFileSync('preview-'+width+'.png',Buffer.from(shot.result.data,'base64'));}
 await paymentChecks();
 await send('Browser.close');ws.close();
})().catch(e=>{console.error(e);process.exit(1)});

