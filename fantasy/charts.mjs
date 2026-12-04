import {makeChartModel,chartPreset,recentScoring} from './chart-model.mjs?v=1f2a2f329ba6';
import {manager,esc} from './identity.mjs?v=1f2a2f329ba6';

const hasManager=(league,id)=>Boolean(league.byId[Number(id)]);

export function mountCharts(getLeague,toast){
  const $=s=>document.querySelector(s);
  let mode='weekly',primary='leaders',comparison='none',viewSeason=null;
  let lastWidth=0,frame=0,currentModel=null;
  let renderChart=null,rendererPromise=null;
  let hidden=new Set();

  function options(teams){
    return teams.map(team=>`<option value="${team.id}">${esc(manager(team))}</option>`).join('');
  }

  function renderControls(league){
    const teams=[...league.teams].sort((a,b)=>manager(a).localeCompare(manager(b)));
    const selectingManager=hasManager(league,primary);
    $('#chart-team').innerHTML='<option value="leaders">Top 2 scorers</option><option value="baseline">League avg</option><option value="everyone">All managers</option>'+options(teams);
    $('#chart-team').value=primary;
    $('#compare-team').innerHTML=selectingManager
      ?'<option value="none">No comparison</option>'+options(teams.filter(team=>String(team.id)!==primary))
      :'<option value="none">Pick a team</option>';
    $('#compare-team').value=comparison;
    $('#compare-team').disabled=!selectingManager;
    $('#trend-mode').value=mode;
  }

  function renderForm(league){
    const {weeks,previous,rows}=recentScoring(league);
    const period=items=>items.length===1?`Week ${items[0].week}`:`Weeks ${items[0].week}–${items.at(-1).week}`;
    $('#form-period').textContent=previous.length
      ?`${period(weeks)} vs ${period(previous)} · Points per week`
      :`${period(weeks)} · Points per week`;
    $('#form-recent-label').textContent=weeks.length===1?'Latest week':`Last ${weeks.length} avg`;
    $('#trend-form-rows').innerHTML=rows.map(({team,recent,season,change})=>{
      const rounded=change===null?null:Number(change.toFixed(1));
      const delta=rounded===null?'—':`${rounded>0?'+':rounded<0?'−':''}${Math.abs(rounded).toFixed(1)}`;
      const tone=rounded>0?'trend-gain':rounded<0?'trend-loss':'';
      return `<tr><th scope="row"><button type="button" data-trend-team="${team.id}" aria-label="Chart ${esc(manager(team))}’s scores" aria-pressed="${String(team.id)===primary}">${esc(manager(team))}</button></th><td>${recent.toFixed(1)}</td><td class="${tone}">${delta}</td><td>${season.toFixed(1)}</td></tr>`;
    }).join('');
  }

  function render(){
    const league=getLeague(),width=$('#chart-plot').clientWidth;
    if(!width||document.body.dataset.season!==String(league.season))return;
    lastWidth=width;
    if(viewSeason!==null&&viewSeason!==league.season){
      primary='leaders';comparison='none';hidden.clear();shareView();
    }
    viewSeason=league.season;
    if(!['leaders','everyone','baseline'].includes(primary)&&!hasManager(league,primary))primary='leaders';
    if(!hasManager(league,primary)||!hasManager(league,comparison)||primary===comparison)comparison='none';
    const selection=primary==='leaders'?chartPreset(league,'scorers'):{primary,comparison};
    const model=makeChartModel(league,{...selection,mode,hidden:[...hidden],compact:width<650,touch:matchMedia('(pointer:coarse), (max-width:650px)').matches});
    model.height=width<650?270:330;
    model.width=width;
    if(!model.everyone){
      const colors=['#216c50','#aa542a'];
      let index=0;
      for(const series of model.series)if(series.key!=='baseline')series.color=colors[index++];
    }
    hidden=new Set(model.hidden.map(String));
    currentModel=model;
    renderControls(league);
    renderForm(league);
    $('#chart-title').textContent=model.title;
    $('#chart-unit').textContent=model.axisLabel;
    $('#chart-legend').innerHTML=model.legendSeries.map(series=>{
      const label=esc(series.name),mark=`<i aria-hidden="true" style="background:${series.color}" class="${series.baseline?'baseline-key':''}"></i>${label}`;
      if(model.everyone&&series.key!=='baseline'){
        const id=series.key.slice(4);
        return `<button type="button" class="chart-series-key chart-series-toggle" data-series-team="${id}" aria-pressed="${!hidden.has(id)}">${mark}</button>`;
      }
      return `<span class="chart-series-key">${mark}</span>`;
    }).join('')+(model.everyone&&hidden.size?'<button type="button" class="chart-series-key chart-series-toggle" data-show-all>Show all</button>':'');
    $('#download-chart').disabled=!renderChart||!!model.empty;
    if(renderChart){renderChart($('#chart-plot'),model);}
    else if(!rendererPromise){
      $('#chart-plot').innerHTML='<p class="chart-empty">Loading chart…</p>';
      rendererPromise=import('./chart-lib.mjs?v=1f2a2f329ba6').then(module=>{renderChart=module.renderChart;render();}).catch(()=>{rendererPromise=null;$('#chart-plot').innerHTML='<p class="chart-empty" role="status">Could not load the chart. Change a filter to try again.</p>';});
    }
  }
  function shareView(){
    const params=new URLSearchParams({view:'trend',team:primary,mode});
    if(comparison!=='none')params.set('compare',comparison);
    if(primary==='everyone'&&hidden.size)params.set('hide',[...hidden].join(','));
    history.replaceState(null,'',`#charts?${params}`);
  }
  function readView(){
    const [section,query]=location.hash.split('?');
    if(section!=='#charts')return;
    const params=new URLSearchParams(query);
    if(params.get('view')==='luck')return;
    mode=['weekly','rolling','cumulative'].includes(params.get('mode'))?params.get('mode'):'weekly';
    primary=params.get('team')||'leaders';
    if(primary==='all')primary='baseline';
    comparison=params.get('compare')||'none';
    hidden=new Set((params.get('hide')||'').split(',').filter(Boolean));
    render();
  }
  function wrapText(ctx,value,maxWidth){
    const rows=[];let row='';for(const word of String(value||'').split(/\s+/)){if(row&&ctx.measureText(row+' '+word).width>maxWidth){rows.push(row);row=word;}else row+=(row?' ':'')+word;}if(row)rows.push(row);return rows;
  }
  async function download(){
    const source=$('#chart-plot svg'),model=currentModel,league=getLeague();if(!source||model?.empty){toast('No chart data to save.');return;}
    try{
      await document.fonts.ready;
      const rect=source.getBoundingClientRect(),w=rect.width,h=rect.height,clone=source.cloneNode(true);
      clone.setAttribute('width',w);clone.setAttribute('height',h);clone.style.fontFamily='Segoe UI, Arial, sans-serif';clone.style.background='#fff';
      const svgUrl=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'})),image=new Image();
      await new Promise((ok,fail)=>{image.onload=ok;image.onerror=fail;image.src=svgUrl;});
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      ctx.font='600 23px Segoe UI';const titles=wrapText(ctx,model.title,w-40);
      ctx.font='12px Segoe UI';const subtitles=wrapText(ctx,model.subtitle,w-40),foot=[];
      if(model.kind==='line')foot.push(...wrapText(ctx,model.series.map(s=>s.name+(s.teamName?' · '+s.teamName:'')).join(' / '),w-40));
      foot.push(...wrapText(ctx,model.detail,w-40));
      const header=65+titles.length*28+subtitles.length*17+16,scale=Math.max(1.5,1800/w);
      canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil((header+h+45+foot.length*17)*scale);ctx.scale(scale,scale);
      ctx.fillStyle='#f6f6ef';ctx.fillRect(0,0,w,canvas.height/scale);ctx.fillStyle='#193e32';ctx.font='600 11px Segoe UI';
      ctx.fillText(`WG · ${league.season} · WEEKS ${league.weeks[0].week}–${league.weeks.at(-1).week}`,20,28);
      ctx.font='600 23px Segoe UI';titles.forEach((s,i)=>ctx.fillText(s,20,65+i*28));
      ctx.fillStyle='#637165';ctx.font='12px Segoe UI';subtitles.forEach((s,i)=>ctx.fillText(s,20,65+titles.length*28+i*17));
      ctx.drawImage(image,0,header,w,h);ctx.font='11px Segoe UI';foot.forEach((s,i)=>ctx.fillText(s,20,header+h+26+i*17));URL.revokeObjectURL(svgUrl);
      const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!png)throw new Error('Export failed');
      const url=URL.createObjectURL(png),a=document.createElement('a');a.href=url;a.download=`wg-scoring-week-${league.weeks.at(-1).week}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
    }catch{toast('Could not create the chart PNG. Please try again.');}
  }
  function choosePrimary(value){
    primary=value;
    comparison='none';
    hidden.clear();
    render();
    shareView();
  }
  $('#chart-team').addEventListener('change',event=>choosePrimary(event.target.value));
  $('#compare-team').addEventListener('change',event=>{comparison=event.target.value;render();shareView();});
  $('#trend-mode').addEventListener('change',event=>{mode=event.target.value;render();shareView();});
  $('#trend-form-rows').addEventListener('click',event=>{
    const button=event.target.closest('[data-trend-team]');
    if(!button)return;
    choosePrimary(button.dataset.trendTeam);
    $('#chart-team').focus();
  });
  $('#chart-legend').addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const id=button.dataset.seriesTeam;
    if(!id)hidden.clear();
    else if(hidden.has(id))hidden.delete(id);
    else hidden.add(id);
    render();shareView();
    if(id)$('#chart-legend').querySelector(`[data-series-team="${id}"]`)?.focus();
    else $('#chart-legend').querySelector('button')?.focus();
  });
  $('#download-chart').addEventListener('click',download);window.addEventListener('hashchange',readView);readView();
  const observer=new ResizeObserver(()=>{const width=$('#chart-plot').clientWidth;if(Math.abs(width-lastWidth)>2){cancelAnimationFrame(frame);frame=requestAnimationFrame(render);}});
  observer.observe($('#chart-plot'));return {render};
}
