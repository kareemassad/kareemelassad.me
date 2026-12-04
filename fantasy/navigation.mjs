export function mountNavigation(onChange,currentSeason){
  const views=['overview','report','history','best','charts','scores','luck'];
  const season=document.getElementById('season');
  let seasonScope=season.value;
  function sync(notify=true){
    const [hash,query]=location.hash.slice(1).split('?'),params=new URLSearchParams(query);
    const seasonLuck=hash==='charts'&&params.get('view')==='luck';
    const view=seasonLuck?'luck':views.includes(hash)?hash:hash.startsWith('swap=')?'report':'overview';
    const historyView=params.get('view')||(params.has('opponent')?'headtohead':'records');
    const scope=view==='history'?(params.get('years')||'all'):new URLSearchParams(location.search).get('season')||seasonScope;
    if(scope!=='all')seasonScope=scope;
    if([...season.options].some(option=>option.value===scope))season.value=scope;
    for(const section of document.querySelectorAll('.report-section'))section.hidden=section.id!==view;
    for(const controls of document.querySelectorAll('[data-controls-view]'))controls.hidden=controls.dataset.controlsView!==view;
    const active=view==='history'?(historyView==='records'?'overview':historyView):view;
    for(const link of document.querySelectorAll('.topbar nav a')){
      const target=link.dataset.destination,aggregate=scope==='all';
      const supported=['overview','luck','headtohead'].includes(target);
      const historyParams=view==='history'?new URLSearchParams(params):new URLSearchParams();
      historyParams.set('view',target==='overview'?'records':target);historyParams.set('years',scope);historyParams.delete('manager');historyParams.delete('opponent');
      link.href=target==='headtohead'||aggregate&&supported?'#history?'+historyParams:'#'+target;
      if(aggregate&&!supported){const url=new URL(location.href);url.searchParams.set('season',currentSeason);url.hash=target;link.href=url.href;}
      if(target===active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
    }
    document.body.dataset.view=view;
    document.body.dataset.scope=scope==='all'?'all':'season';
    if(notify!==false)onChange?.(view);
  }
  document.querySelector('.topbar nav').addEventListener('click',e=>{const link=e.target.closest('a');if(!link)return;for(const d of document.querySelectorAll('dialog[open]'))d.close();});
  window.addEventListener('league-state-change',()=>sync(false));
  window.addEventListener('hashchange',sync);sync();return {sync};
}
