'use strict';
const $=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
const date=n=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short'}).format(n);
let order, busy=false;
function status(text){$('paymentStatus').textContent=text;}
function complete(record){
  $('paymentControls').hidden=true;
  $('checkoutIntro').textContent=record.cancelled?'':'Retrouvez votre vélo au lieu de retrait indiqué ci-dessous.';
  $('pickupMap').hidden=!!record.cancelled;
  $('pickupMap').href='index.html?bike='+encodeURIComponent(record.bike)+'#accueil';
  $('paymentTitle').textContent=record.cancelled?'Réservation annulée.':'Réservation confirmée !';
  status(record.cancelled?'Cette réservation a déjà été annulée.':'Votre vélo est réservé. Retrouvez les détails dans vos réservations.');
  $('viewBookings').hidden=false;
  $('backLink').textContent='← Retour à l’accueil';
  document.querySelector('.checkout-steps [aria-current]').removeAttribute('aria-current');
  document.querySelector('.checkout-steps li:last-child').setAttribute('aria-current','step');
}
function bookings(){const data=JSON.parse(localStorage.getItem(Nuigo.key)||'[]');if(!Array.isArray(data))throw Error();return data;}
try {
  order=JSON.parse(sessionStorage.getItem(Nuigo.pendingKey)||'null');
  if(!Nuigo.valid(order))throw Error();
  const title=document.createElement('h2');title.textContent=order.bike;
  const period=document.createElement('dl');period.className='pickup-details';
  for(const [label,value] of [['Retrait',Nuigo.bikes.find(b=>b.name===order.bike).address],['Départ',date(order.start)],['Retour',date(order.end)]]){
    const term=document.createElement('dt');term.textContent=label;
    const detail=document.createElement('dd');detail.textContent=value;
    period.append(term,detail);
  }
  const total=document.createElement('strong');total.textContent=money(Nuigo.price(order))+' · '+((order.end-order.start)/3600000)+' h';
  $('orderSummary').append(title,period,total);
  const existing=bookings().find(r=>r.id===order.id);
  if(existing)complete(existing);else $('paymentControls').hidden=false;
}catch {
  order=null;
  $('paymentTitle').textContent='Choisissez votre trajet.';
  status('Aucune réservation à payer. Revenez à l’accueil pour choisir un vélo.');
  $('backLink').textContent='← Choisir un vélo';
}
$('declineButton').onclick=()=>status('Paiement refusé. Vous pouvez réessayer.');
$('backLink').onclick=()=>{try{sessionStorage.removeItem(Nuigo.pendingKey);}catch{}};
$('payButton').onclick=async()=>{
  if(busy||!order)return;
  busy=true;$('payButton').disabled=true;$('declineButton').disabled=true;
  status('Confirmation en cours…');
  try {
    await new Promise(resolve=>setTimeout(resolve,650));
    const commit=()=>{
      const data=bookings();
      const existing=data.find(r=>r.id===order.id);
      if(existing){complete(existing);return;}
      if(order.start<=Date.now()){status('L’heure de départ est passée. Revenez choisir un nouveau créneau.');return;}
      if(data.some(r=>!r.cancelled&&r.bike===order.bike&&r.start<order.end&&order.start<r.end)){
        status('Ce vélo vient d’être réservé sur ce créneau. Revenez choisir un autre horaire.');return;
      }
      const record={...order,price:Nuigo.price(order),cancelled:false,payment:'demo'};
      localStorage.setItem(Nuigo.key,JSON.stringify([...data,record]));
      complete(record);
    };
    if(navigator.locks)await navigator.locks.request('nuigo-bookings',commit);else commit();
  }catch{status('Impossible de sauvegarder la réservation. Vérifiez le stockage du navigateur puis réessayez.');}
  finally{busy=false;$('payButton').disabled=false;$('declineButton').disabled=false;}
};
