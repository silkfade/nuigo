'use strict';
window.Nuigo = {
  key: 'nuigoBookingsV2',
  pendingKey: 'nuigoCheckout',
  bikes: [{name:'Nuigo City',price:2,pos:[48.0015,.196],address:'Place de la République, Le Mans'},{name:'Nuigo Sport',price:3,pos:[48.0105,.203],address:'Place des Jacobins, Le Mans'},{name:'Nuigo électrique',price:5,pos:[47.995,.192],address:'Gare du Mans — parvis nord'}],
  valid(c) {
    return c && this.bikes.some(b=>b.name===c.bike) && Number.isFinite(c.start) &&
      [1,2,3,4].includes((c.end-c.start)/3600000) && typeof c.id==='string';
  },
  price(c) { return this.bikes.find(b=>b.name===c.bike).price*(c.end-c.start)/3600000; }
};
