import {esc,manager,teamIdentity} from './identity.mjs?v=1f2a2f329ba6';
import {recordText} from './engine.mjs?v=1f2a2f329ba6';
const signed=n=>`${n>0?'+':n<0?'−':''}${Math.abs(n).toFixed(2)}`;
export function mountOverview(getLeague,onInspect){
  const $=id=>document.getElementById(id);
  function render(){
    const league=getLeague(),teams=[...league.teams].sort((a,b)=>(b.actual.w+b.actual.t*.5)-(a.actual.w+a.actual.t*.5)||b.pf-a.pf);
    $('overview-loading').hidden=true;$('overview-content').hidden=false;
    $('overview-standings').innerHTML=teams.map((t,i)=>`<tr data-overview-team="${t.id}"><th scope="row"><button aria-haspopup="dialog" aria-label="View ${esc(manager(t))}’s weekly results"><span class="overview-rank">${i+1}</span>${teamIdentity(t)}</button></th><td>${recordText(t.actual)}</td><td>${t.expected.toFixed(2)}</td><td class="${t.luck<0?'negative':'positive'}">${signed(t.luck)}</td><td>${t.pf.toFixed(1)}</td></tr>`).join('');
  }
  $('overview-standings').addEventListener('click',event=>{const row=event.target.closest('[data-overview-team]');if(row){row.querySelector('button').focus();onInspect(row.dataset.overviewTeam);}});
  return {render};
}
