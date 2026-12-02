'use strict';
let submitted = false;
const bikeCards = [...document.querySelectorAll('.bike-card')];

function syncSelection() {
  bikeCards.forEach((card, i) => {
    const selected = bikes[i].name === $('bike').value;
    card.classList.toggle('selected', selected);
    const button = card.querySelector('.select-bike');
    button.textContent = selected ? 'Sélectionné' : 'Réserver';
    button.setAttribute('aria-pressed', String(selected));
  });
  markers.forEach(({bike, marker}) => marker.getElement()?.classList.toggle('selected', bike.name === $('bike').value));
}

function showBike(bike, scroll = true) {
  page('accueil');
  $('search').value = '';
  filter();
  $('bike').value = bike.name;
  estimate();
  if (map) {
    map.invalidateSize();
    map.setView(bike.pos, 16);
    markers.find(m => m.bike === bike)?.marker.openPopup();
  }
  if (scroll) $('carte-velos').scrollIntoView({behavior:'smooth'});
}

choose = function(bike) {
  showBike(bike, false);
  $('booking').scrollIntoView({behavior:'smooth'});
  $('bike').focus({preventScroll:true});
};

bikeCards.forEach((card, i) => {
  card.id = 'bike-card-' + i;
  const address = document.createElement('p');
  address.className = 'bike-address';
  address.textContent = bikes[i].address;
  const distance = document.createElement('span');
  distance.className = 'bike-distance';
  address.append(distance);
  card.querySelector('.bike-info > p').after(address);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'text-button show-on-map';
  button.textContent = 'Voir sur la carte';
  button.onclick = () => showBike(bikes[i]);
  address.after(button);
  card.onclick = event => {
    if (!event.target.closest('button, a')) showBike(bikes[i]);
  };
});
markers.forEach(({bike, marker}) => {
  marker.on('click', () => {
    $('bike').value = bike.name;
    estimate();
    if (matchMedia('(max-width: 1000px)').matches) bikeCards[bikes.indexOf(bike)].scrollIntoView({behavior:'smooth', block:'center'});
  });
  const address = document.createElement('div');
  address.textContent = bike.address;
  marker.getPopup().getContent().querySelector('strong').after(address);
  marker.on('add', syncSelection);
});

function setDeparture(timestamp) {
  const d = new Date(Math.ceil(timestamp / 60000) * 60000);
  $('date').value = localDate(d);
  $('time').value = d.toTimeString().slice(0,5);
  estimate();
}
document.querySelectorAll('[data-minutes]').forEach(button => {
  button.onclick = () => {
    setDeparture(Date.now() + Number(button.dataset.minutes) * 60000);
    document.querySelectorAll('[data-minutes]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  };
});

function nextAvailable() {
  const c = candidate();
  const length = [1,2,3,4].includes(Number($('duration').value)) ? Number($('duration').value)*3600000 : 3600000;
  let start = Math.ceil((Date.now()+900000)/60000)*60000;
  const reserved = rows().filter(r => !r.cancelled && r.bike === c.bike).sort((a,b)=>a.start-b.start);
  for (const r of reserved) if (start < r.end && r.start < start + length) start = Math.ceil(r.end/60000)*60000;
  return start;
}
$('nextSlot').onclick = () => setDeparture(nextAvailable());

function validateBooking(focus = false) {
  if (focus) submitted = true;
  const c = candidate();
  const errors = {bike:'',date:'',time:'',duration:''};
  if (!c.bike && submitted) errors.bike = 'Choisissez un vélo.';
  if (!$('date').value) errors.date = 'Choisissez une date.';
  else if ($('date').value < localDate(new Date())) errors.date = 'Cette date est passée.';
  if (!$('time').value) errors.time = 'Choisissez une heure.';
  else if (!Number.isFinite(c.start)) errors.time = 'Vérifiez la date et l’heure.';
  else if (c.start <= Date.now()) errors.time = 'Cette heure est passée. Choisissez un nouveau départ.';
  else if (conflict(rows(), c)) errors.time = 'Ce vélo est déjà réservé à cette heure.';
  if (![1,2,3,4].includes(Number($('duration').value))) errors.duration = 'Choisissez une durée de 1 à 4 heures.';
  for (const [id, error] of Object.entries(errors)) {
    $(id+'Error').textContent = error;
    $(id).setAttribute('aria-invalid', String(!!error));
    $(id).setAttribute('aria-describedby', id+'Error');
  }
  $('nextSlot').hidden = !errors.time && !errors.date;
  if (!$('nextSlot').hidden) $('nextSlot').textContent = 'Départ disponible : ' + date(nextAvailable());
  const first = Object.keys(errors).find(id => errors[id]);
  if (focus && first) $(first).focus();
  return !first && !!c.bike;
}

estimate = function() {
  const c = candidate();
  const bike = bikes.find(b => b.name === c.bike);
  $('totalPrice').textContent = money(c.price);
  $('priceCalculation').textContent = bike ? Number($('duration').value)+' h × '+money(bike.price)+' = '+money(c.price) : 'Choisissez votre vélo';
  $('checkoutLabel').textContent = 'Passer au paiement' + (bike ? ' · '+money(c.price) : '');
  const valid = validateBooking();
  $('bookingStatus').textContent = valid ? 'Créneau disponible · Heure locale' : '';
  syncSelection();
};
['bike','date','time','duration'].forEach(id => {
  $(id).onchange = () => {
    if (id==='date' || id==='time') document.querySelectorAll('[data-minutes]').forEach(b => b.setAttribute('aria-pressed','false'));
    estimate();
    if (id==='bike' && $('bike').value) showBike(bikes.find(b=>b.name===$('bike').value), false);
  };
  $(id).addEventListener('input', estimate);
});

// Distances appear only after the browser supplies a location.
const originalLocate = $('locateBtn').onclick;
$('locateBtn').onclick = () => {
  originalLocate();
};
if (map) map.on('layeradd', e => {
  if (!(e.layer instanceof L.CircleMarker)) return;
  const origin = e.layer.getLatLng();
  bikeCards.forEach((card,i) => {
    const meters = origin.distanceTo(bikes[i].pos);
    card.querySelector('.bike-distance').textContent = ' · ' + (meters<1000 ? Math.round(meters/10)*10+' m' : (meters/1000).toLocaleString('fr-FR',{maximumFractionDigits:1})+' km') + ' à vol d’oiseau';
  });
});

const originalRender = render;
render = function() {
  originalRender();
  document.querySelectorAll('.reservation-card').forEach(card => {
    const bike = bikes.find(b=>b.name===card.querySelector('h3').textContent);
    const address = document.createElement('p'); address.textContent = 'Retrait : '+bike.address;
    const button = document.createElement('button'); button.className='text-button'; button.textContent='Voir sur la carte'; button.onclick=()=>showBike(bike);
    card.querySelector('h3').after(address,button);
  });
};
estimate();
if ($('reservations').classList.contains('active')) render();
const requestedBike = new URLSearchParams(location.search).get('bike');
if (bikes.some(b=>b.name===requestedBike)) showBike(bikes.find(b=>b.name===requestedBike));
