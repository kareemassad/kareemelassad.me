import {mountOverview} from './overview.mjs?v=1f2a2f329ba6';
import seed from './data.mjs?v=1f2a2f329ba6';
import {API_BASE} from './config.mjs?v=1f2a2f329ba6';
import {createLeague,record,recordText} from './engine.mjs?v=1f2a2f329ba6';
import {mountCharts} from './charts.mjs?v=1f2a2f329ba6';
import {mountBestLineups} from './best-ui.mjs?v=1f2a2f329ba6';
import {teamIdentity,manager,fullName,enablePhotoFallback} from './identity.mjs?v=1f2a2f329ba6';
import {mountNavigation} from './navigation.mjs?v=1f2a2f329ba6';
import {mountScheduleLuck} from './luck-ui.mjs?v=1f2a2f329ba6';
import {mountLeagueHistory} from './league-history-ui.mjs?v=1f2a2f329ba6';
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function seasonFromLocation(){
  const [view,query]=location.hash.split('?');
  const year=view==='#history'?new URLSearchParams(query).get('years'):null;
  return /^\d{4}$/.test(year||'')?year:new URLSearchParams(location.search).get('season')||seed.season;
}
let requestedSeason=seasonFromLocation(),loadSequence=0,archives={};
let league=createLeague(seed),order='standings',mode='record',selected=null,priorFocus=null;
const fmt=n=>(n/100).toFixed(2),sign=n=>Math.abs(n)<.00001?'0':`${n>0?'+':'−'}${Math.abs(n).toFixed(Number.isInteger(n)?0:2)}`;
const color=(n,total=league.weeksPlayed)=>{const t=Math.max(0,Math.min(1,n/Math.max(1,total))),ends=t<.5?[[230,200,186],[244,246,233]]:[[244,246,233],[120,177,141]],f=t<.5?t*2:(t-.5)*2;return `rgb(${ends[0].map((x,k)=>Math.round(x+(ends[1][k]-x)*f)).join(',')})`;};
function ordered(){return [...league.teams].sort((a,b)=>order==='name'?a.name.localeCompare(b.name):order==='points'?b.pf-a.pf:order==='allplay'?b.expected-a.expected||b.pf-a.pf:b.actual.w-a.actual.w||b.pf-a.pf);}
function renderMatrix(){
  const teams=ordered();
  const expanded=new Set(Array.from($('#matrix').querySelectorAll('[aria-expanded=true]'),button=>button.dataset.row));
  $('#matrix').innerHTML=`<caption class="sr-only">Row team’s scores with column manager’s schedule. Select a record to see each week.</caption><thead><tr><th scope="col">Team’s scores</th>${teams.map(t=>`<th scope="col" title="${esc(t.name)}">${esc(manager(t))}</th>`).join('')}<th scope="col">Actual</th></tr></thead><tbody>${teams.map((t,k)=>`<tr class="${expanded.has(t.personId)?'expanded':''}"><th scope="row"><button class="row-toggle" data-row="${esc(t.personId)}" aria-expanded="${expanded.has(t.personId)}"><strong>${esc(manager(t))}</strong><span>${recordText(t.actual)} actual ▾</span></button><span class="rank">${String(k+1).padStart(2,'0')}</span><span class="team-label">${teamIdentity(t)}</span></th>${teams.map(s=>{
    const r=t.matrix[s.id],wins=r.w+r.t*.5,delta=wins-t.actual.w-t.actual.t*.5;
    return `<td data-label="${esc(manager(s))}’s schedule"><button class="record-cell ${t.id===s.id?'actual':''}" data-team="${t.id}" data-schedule="${s.id}" style="background:${color(wins)}" aria-label="${esc(fullName(t))}, with ${esc(fullName(s))}’s schedule: ${recordText(r)}; ${sign(delta)} wins compared with actual. Open weekly results.">${mode==='record'?recordText(r):sign(delta)}</button></td>`;
  }).join('')}<td>${recordText(t.actual)}</td></tr>`).join('')}</tbody>`;
  $('#sort-note').textContent=`Sorted by ${order==='standings'?'standings':order==='points'?'points scored':order==='allplay'?'all-play record':'team name'}`;
}
document.addEventListener('click',event=>{
  const button=event.target.closest('.row-toggle');
  if(!button)return;
  const open=button.closest('tr').classList.toggle('expanded');
  button.setAttribute('aria-expanded',String(open));
});
function renderLuck(){luck.render();}
function renderScores(){const weeks=$('#score-window').value==='latest'?league.weeks.slice(-3):$('#score-window').value==='recent'?league.weeks.slice(-7):league.weeks,all=Object.values(league.scores).flatMap(s=>Object.values(s)),lo=Math.min(...all),hi=Math.max(...all);$('#score-table').style.setProperty('--score-week-count',weeks.length);$('#score-table').style.minWidth=`${280+weeks.length*78}px`;$('#score-table').innerHTML=`<caption class="sr-only">Weekly scores. Outlined cells won the actual matchup. Totals include every completed regular-season week.</caption><thead><tr><th scope="col">TEAM</th>${weeks.map(({week})=>`<th scope="col">WK ${week}</th>`).join('')}<th scope="col">TOTAL</th><th scope="col">AVG</th></tr></thead><tbody>${ordered().map(t=>`<tr><th scope="row">${teamIdentity(t,{meta:recordText(t.actual)})}<span class="mobile-score-meta"><small>${recordText(t.actual)} · ${(t.pf/league.weeksPlayed).toFixed(1)} avg</small><small>${t.pf.toFixed(1)} season pts</small></span></th>${weeks.map(({week})=>{const score=league.scores[week][t.id],win=score>league.scores[week][league.opponents[week][t.id]];return `<td class="${win?'won':''}" style="background:${color(hi===lo?.5:(score-lo)/(hi-lo),1)}" title="Week ${week}: ${fmt(score)} points, ${win?'won':'did not win'} actual matchup">${fmt(score)}</td>`}).join('')}<td class="total">${t.pf.toFixed(2)}</td><td class="total">${(t.pf/league.weeksPlayed).toFixed(2)}</td></tr>`).join('')}</tbody>`;}
function renderSourceCheck(){
  const differences=league.archived?league.reconciliation?.differences||[]:[];
  $('#source-note').hidden=!differences.length;$('#source-check').hidden=!differences.length;
  $('#source-note').textContent=differences.length?`${league.season} comparisons use Sleeper’s weekly matchup scores. Win-loss records match its season standings. Some saved season point totals differ.`:'';
  $('#source-totals').innerHTML=differences.flatMap(d=>[['Scored',d.weeklyPointsFor,d.savedPointsFor],['Allowed',d.weeklyPointsAgainst,d.savedPointsAgainst]].filter(([,weekly,saved])=>Math.abs(Math.round(weekly*100)-Math.round(saved*100))>1).map(([label,weekly,saved])=>`<tr><th scope="row">${teamIdentity(league.byId[d.id],{badge:false})}</th><td>${label}</td><td>${weekly.toFixed(2)}</td><td>${saved.toFixed(2)}</td></tr>`)).join('');
}
const overview=mountOverview(()=>league,id=>luck.inspect(id,'overview'));
function render(){document.body.dataset.season=String(league.season);overview.render();historyView.render();renderSourceCheck();renderMatrix();renderLuck();renderScores();best.render();charts.render();$('#schedule-title').textContent=`${league.season} ${league.archived?'season archive':'current season'}`;$('#schedule-loading').hidden=true;$('#schedule-grid').hidden=false;$('#report').setAttribute('aria-busy','false');document.body.dataset.weeks=String(league.weeksPlayed);document.body.dataset.teams=String(league.teams.length);}
async function loadSeasons(){
  try{const saved=await import('./history.mjs?v=1f2a2f329ba6');archives=saved.default;const data={current:seed.season,seasons:[seed.season,...Object.keys(archives).sort((a,b)=>Number(b)-Number(a))],unavailable:saved.unavailable};$('#season').innerHTML='<option value="all">All seasons</option>'+data.seasons.map(year=>`<option value="${esc(year)}">${esc(year)}${year===data.current?' · Current':' · Archive'}</option>`).join('');$('#archive-note').hidden=!data.unavailable?.length;$('#archive-coverage').textContent=(data.unavailable||[]).map(item=>`${item.season} is unavailable: ${item.reason}`).join(' ');$('#season').value=data.seasons.includes(requestedSeason)?requestedSeason:data.current;}catch(error){$('#archive-note').hidden=false;$('#archive-note').open=true;$('#archive-coverage').textContent='Historical seasons could not be loaded. Reload this page to try again.';console.warn('Historical season loading failed.',error);}
}
function syncDisplayedSeason(){const url=new URL(location.href);url.searchParams.set('season',league.season);history.replaceState(null,'',url);$('#season').value=location.hash.startsWith('#history')?(new URLSearchParams(location.hash.split('?')[1]).get('years')||'all'):league.season;}
function setSeasonPending(pending){
  document.body.toggleAttribute('data-season-pending',pending);
  $('#season-loading').hidden=!pending;
  $('#share').disabled=pending;
}
async function loadData(){
  const sequence=++loadSequence,year=requestedSeason;
  $('#retry-update').disabled=true;
  setSeasonPending(year!==league.season);
  try{
    let data=archives[year];
    if(year===seed.season){
      const response=await fetch(API_BASE+'/api/league',{cache:'no-store'});
      if(!response.ok)throw new Error('Saved report unavailable');
      data=await response.json();
    }
    if(sequence!==loadSequence)return;
    if(!data?.weeks?.length||!data.teams?.length||data.season!==year)throw new Error('Incomplete saved report');
    league=createLeague(data);
    if(year===seed.season)historyView.setCurrent(data);
    syncDisplayedSeason();setSeasonPending(false);render();$('#load-error').hidden=true;readHash();
    if(league.archived)return;
    const status=await fetch(API_BASE+'/api/update-status',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
    if(sequence===loadSequence&&status?.ok===false){
      $('#load-error').textContent='The latest refresh did not finish. Showing the last verified results.';
      $('#load-error').hidden=false;
    }
  }catch{
    if(sequence!==loadSequence)return;
    syncDisplayedSeason();setSeasonPending(false);
    $('#load-error').textContent=`Could not load ${year}. Showing ${league.season}, through Week ${league.weeks.at(-1).week}. Select Retry to load it again.`;
    $('#load-error').hidden=false;render();
  }finally{
    if(sequence===loadSequence)$('#retry-update').disabled=false;
  }
}
function restoreRoute(){
  const year=seasonFromLocation();
  if(year!==requestedSeason){
    requestedSeason=year;
    if(year!==league.season){void loadData();return;}
    // A history entry can restore the displayed season while a fetch is still pending.
    ++loadSequence;
    setSeasonPending(false);
    $('#retry-update').disabled=false;
  }
  if(year===league.season)readHash();
}
$('#retry-update').addEventListener('click',loadData);
$('#season').addEventListener('change',async e=>{
  const scope=e.target.value;
  for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
  if(scope==='all'){
    const view=document.body.dataset.view==='luck'?'luck':location.hash.startsWith('#history')?(new URLSearchParams(location.hash.split('?')[1]).get('view')||'records'):'records';
    location.hash='history?'+new URLSearchParams({view,years:'all'});return;
  }
  requestedSeason=scope;
  if(location.hash.startsWith('#history')){
    const params=new URLSearchParams(location.hash.split('?')[1]);params.set('years',scope);params.delete('manager');params.delete('opponent');location.hash='history?'+params;
  }else if(location.hash.startsWith('#report?'))history.replaceState(null,'',location.pathname+location.search+'#report');
  await loadData();navigation.sync();
});
$('.skip-link').addEventListener('click',e=>{e.preventDefault();$('#main-content').focus();$('#main-content').scrollIntoView({block:'start'});});
function showSwap(team,schedule,fromLink=false,highlightWeek=null){team=Number(team);schedule=Number(schedule);if(!league.byId[team]||!league.byId[schedule])return;selected={team,schedule};if(!$('#detail').open)priorFocus=document.activeElement;const t=league.byId[team],s=league.byId[schedule],weeks=league.replay(team,schedule),r=record(weeks.map(w=>w.result)),delta=r.w+r.t*.5-t.actual.w-t.actual.t*.5,flips=weeks.filter(w=>w.result!==w.actualResult).length;
const actualWeek=team===schedule?weeks.find(w=>w.week===Number(highlightWeek)):null,rows=actualWeek?[actualWeek]:weeks;
const summary=actualWeek?`<div><small>${league.season} · Week ${actualWeek.week}</small><strong>${fmt(actualWeek.score)}</strong></div><p>vs <b>${fmt(actualWeek.against)}</b><br>${actualWeek.result===0?'Tied':(actualWeek.result>0?'Won':'Lost')+' by '+fmt(Math.abs(actualWeek.score-actualWeek.against))+' points'}</p>`:`<div><small>${team===schedule?'ACTUAL':'REPLAYED'} RECORD</small><strong>${recordText(r)}</strong></div><p>Actual: <b>${recordText(t.actual)}</b><br>${delta===0?'Same win total':`<b>${sign(delta)} ${Math.abs(delta)===1?'win':'wins'}</b> vs actual`}<br>${flips} ${flips===1?'week flips':'weeks flip'}</p>`;
$('#detail-content').innerHTML=`<h2 class="comparison-title">${esc(manager(t))}<small class="comparison-team">${esc(t.name)}</small><span>${actualWeek?'vs '+esc(manager(league.byId[actualWeek.opponent])):team===schedule?'Actual matchups':'with '+esc(manager(s))+'’s schedule'}</span></h2><div class="comparison-result">${summary}</div><table class="receipts"><thead><tr><th scope="col">WEEK</th><th scope="col">${team===schedule?'OPPONENT':'REPLAYED OPPONENT'}</th><th scope="col">SCORE</th><th scope="col">RESULT</th></tr></thead><tbody>${rows.map(w=>`<tr data-week="${w.week}"><td>WK ${w.week}</td><td>${teamIdentity(league.byId[w.opponent],{badge:false})}${w.keptMatchup?'<small>Original head-to-head preserved</small>':''}${w.result!==w.actualResult?`<small class="flip">Flips from an actual ${w.actualResult>0?'win':w.actualResult<0?'loss':'tie'}</small>`:''}</td><td>${fmt(w.score)}<br><small>vs ${fmt(w.against)}</small></td><td><span class="result-pill ${w.result<0?'loss':''}">${w.result>0?'W':w.result<0?'L':'T'}</span></td></tr>`).join('')}</tbody></table><p class="detail-note">${actualWeek?'Saved actual result for '+league.season+' Week '+actualWeek.week+'.':'Finalized Weeks '+league.weeks[0].week+'–'+league.weeks.at(-1).week+'. Scores stay in their original weeks; the swapped teams’ head-to-head stays intact.'}</p><div class="dialog-actions"><button class="button primary" id="copy-swap">Copy ${actualWeek?'matchup':'comparison'} link</button><button class="button" id="reverse-swap" ${team===schedule?'hidden':''}>Reverse swap</button></div>`;
if(!$('#detail').open)$('#detail').showModal();if(highlightWeek&&league.weeks.some(w=>w.week===Number(highlightWeek)))requestAnimationFrame(()=>$('#detail-content').querySelector('[data-week="'+Number(highlightWeek)+'"]')?.scrollIntoView({block:'center'}));if(!fromLink)history.replaceState(null,'',`#swap=${team},${schedule}`);$('#copy-swap').addEventListener('click',copyLink);$('#reverse-swap').addEventListener('click',()=>showSwap(schedule,team));}
function closeDialog(){$('#detail').close();history.replaceState(null,'',location.pathname+location.search+'#report');if(priorFocus?.isConnected)priorFocus.focus();}
async function copyLink(){try{await navigator.clipboard.writeText(location.href);toast('Receipts copied.');}catch{toast('Copy the address-bar URL to share.');}}
let timer;function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('#toast').classList.remove('show'),3000);}
async function downloadGraphic(){
  await document.fonts.ready;
  const canvas=document.createElement('canvas'),n=league.teams.length;canvas.width=2600;canvas.height=640+n*79;const c=canvas.getContext('2d');const ink='#1e2c26',green='#193e32',muted='#6b756a',paper='#f6f6ef';
  c.fillStyle=paper;c.fillRect(0,0,canvas.width,canvas.height);
  const text=(s,x,y,size=28,color=ink,bold=false,align='left')=>{c.fillStyle=color;c.font=`${bold?650:400} ${size}px Segoe UI, sans-serif`;c.textAlign=align;c.fillText(s,x,y);};
  text('WG FANTASY LEAGUE',65,70,27,green,true);text(`${league.season}  /  WEEKS ${league.weeks[0].week}–${league.weeks.at(-1).week}`,2535,70,24,green,true,'right');text('Your record has an alibi.',60,177,82,ink,true);text('Read across: row team’s scores → column team’s schedule. Outline = actual record.',65,237,30,muted);
  const teams=ordered(),x0=630,cw=163,y0=374,rh=79;
  text('TEAM / SCORES',76,321,22,muted,true);text('ACTUAL',2400,321,22,muted,true,'center');
  teams.forEach((t,k)=>{const lines=[manager(t),...shortName(t.name).split('<br>')].map(s=>s.replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"'));lines.forEach((s,j)=>text(s,x0+k*cw+(cw-9)/2,305+j*27,21,muted,true,'center'));});
  teams.forEach((t,row)=>{const y=y0+row*rh;c.fillStyle=row%2===0?'#fff':paper;c.fillRect(65,y,2470,rh-5);text(String(row+1).padStart(2,'0'),82,y+46,22,muted);let size=30;c.font=`400 ${size}px Segoe UI`;while(c.measureText(t.name).width>465){size--;c.font=`400 ${size}px Segoe UI`;}text(manager(t),138,y+31,30,ink,true);text(t.name,138,y+59,21,muted);teams.forEach((s,col)=>{const x=x0+col*cw,r=t.matrix[s.id];c.fillStyle=color(r.w+r.t*.5);c.beginPath();c.roundRect(x,y+5,cw-9,rh-17,6);c.fill();if(t.id===s.id){c.strokeStyle=green;c.lineWidth=3;c.stroke();}text(recordText(r),x+(cw-9)/2,y+46,31,ink,true,'center');});text(recordText(t.actual),2400,y+46,31,green,true,'center');});
  const foot=y0+n*rh+48;text('Fewer wins',65,foot,22,muted,true);for(let k=0;k<=league.weeksPlayed;k++){const x=250+k*(Math.min(75,1100/(league.weeksPlayed+1)));c.fillStyle=color(k);c.fillRect(x,foot-30,Math.min(65,1000/(league.weeksPlayed+1)),45);text(k,x+Math.min(65,1000/(league.weeksPlayed+1))/2,foot+2,24,ink,true,'center');}text('More wins',1460,foot,22,muted,true);
  text('Keep scores in their original weeks. If the swapped teams originally met, preserve that matchup. Equal scores are ties.',65,foot+81,25,muted);text(`SLEEPER  /  UPDATED ${league.updatedAt?new Date(league.updatedAt).toISOString().slice(0,10):league.asOf}  /  REGULAR SEASON`,65,foot+137,20,green,true);
  if(league.reconciliation?.differences.length)text('Uses weekly matchup scores. Some saved Sleeper season point totals differ; win-loss records match.',65,foot+174,20,muted);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob){toast('Could not create the graphic. Please try again.');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`wg-${league.season}-weeks-${league.weeks[0].week}-${league.weeks.at(-1).week}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
$('#matrix').addEventListener('click',e=>{const b=e.target.closest('[data-team]');if(b)showSwap(b.dataset.team,b.dataset.schedule);});$('#mode').addEventListener('change',e=>{mode=e.target.value;renderMatrix();});$('#sort').addEventListener('change',e=>{order=e.target.value;renderMatrix();renderScores();});$('#score-window').addEventListener('change',()=>{scoreWindowTouched=true;renderScores();});$('#share').addEventListener('click',copyLink);$('#download').addEventListener('click',downloadGraphic);$('#close-dialog').addEventListener('click',closeDialog);$('#detail').addEventListener('cancel',e=>{e.preventDefault();closeDialog();});$('#detail').addEventListener('click',e=>{if(e.target===$('#detail')){const r=$('#detail').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});
function readHash(){const m=location.hash.match(/^#swap=(\d+),(\d+)(?:&week=(\d+))?$/);if(m)showSwap(m[1],m[2],true,m[3]);if(location.hash.startsWith('#report?')){const params=new URLSearchParams(location.hash.split('?')[1]);if(params.has('team')&&params.has('schedule'))showSwap(params.get('team'),params.get('schedule'));}best.readHash();luck.readHash();historyView.readHash();}
const phoneQuery=matchMedia('(max-width:650px)');let scoreWindowTouched=false;if(phoneQuery.matches)$('#score-window').value='latest';phoneQuery.addEventListener('change',e=>{if(!scoreWindowTouched){$('#score-window').value=e.matches?'latest':'all';renderScores();}});
enablePhotoFallback();
const best=mountBestLineups(()=>league,toast),charts=mountCharts(()=>league,toast),luck=mountScheduleLuck(()=>league,toast);
const historyView=mountLeagueHistory(()=>archives,seed.season);
const navigation=mountNavigation(view=>{charts.render();historyView.setVisible(view==='history');},seed.season);await loadSeasons();await loadData();navigation.sync();readHash();window.addEventListener('hashchange',restoreRoute);window.addEventListener('popstate',restoreRoute);const poll=setInterval(()=>{if(document.visibilityState==='visible'&&!$('#detail').open&&!$('#best-dialog').open&&!$('#luck-dialog').open){if(document.body.dataset.view==='history')historyView.refresh();else loadData();}},300000);window.addEventListener('pagehide',()=>clearInterval(poll));
