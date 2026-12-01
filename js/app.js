'use strict';

const SITE = {
    title: '말뭉치 용례 검색 시스템',
    corpora: [
        {id: '15c', name: '15세기', file: 'data/15c.json'},
        {id: '16c', name: '16세기', file: 'data/16c.json'},
        {id: '17c', name: '17세기', file: 'data/17c.json'},
        {id: '18c', name: '18세기', file: 'data/18c.json'},
        {id: '19c', name: '19세기', file: 'data/19c.json'}
    ]
};
const $=id=>document.getElementById(id);
const state={corpus:SITE.corpora[0],records:[],results:null,page:1,jamo:false,frequency:null,loading:false,request:0,cache:new Map(),sample:false};
const text=(tag,value,cls)=>{const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e;};
function status(message='',error=false){$('status').textContent=message;$('status').hidden=!message;$('status').classList.toggle('error',error);}
function setBusy(value){state.loading=value;for(const id of ['submit','frequency-chart','frequency-list'])$(id).disabled=value;}
function selectCorpus(id){const item=SITE.corpora.find(c=>c.id===id)||SITE.corpora[0];if(state.corpus.id===item.id && state.records.length && !state.loading)return;loadCorpus(item);}
async function loadCorpus(corpus){
  const req=++state.request;state.corpus=corpus;state.records=[];state.results=null;state.frequency=null;state.page=1;state.sample=false;
  $('corpus-title').textContent=corpus.name;for(const a of $('corpus-nav').children){if(a.dataset.id===corpus.id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  $('results').hidden=true;$('frequency').hidden=true;$('query').value='';setBusy(true);status('말뭉치를 불러오는 중입니다.');
  try{
    let data=state.cache.get(corpus.id);
    if(!data){const response=await fetch(corpus.file);if(!response.ok)throw Error('HTTP '+response.status);data=await response.json();if(!Array.isArray(data.records))throw Error('records 배열이 없습니다.');state.cache.set(corpus.id,data);}
    if(req!==state.request)return;state.records=data.records;state.sample=Boolean(data.sample);status();setBusy(false);
  }catch(e){if(req!==state.request)return;status('말뭉치를 불러오지 못했습니다. 데이터 경로를 확인하거나 로컬 HTTP 서버에서 실행하세요. ('+e.message+')',true);setBusy(true);}
}
function runSearch(e){e?.preventDefault();if(state.loading)return;const query=$('query').value.trim();if(!query){status('검색어를 입력하세요.',true);$('query').focus();return;}
  state.results=CorpusSearch.search(state.records,{query,mode:$('search-mode').value,jamo:state.jamo,context:Number($('context').value),sort:$('sort').value});state.page=1;status();renderResults();if(state.frequency)renderFrequency();}
function renderResults(){
  if(state.results===null)return;const rows=state.results,size=Number($('page-size').value),maxPage=Math.max(1,Math.ceil(rows.length/size));state.page=Math.min(maxPage,Math.max(1,state.page));const start=(state.page-1)*size;
  $('results').hidden=false;$('result-summary').textContent=`총 ${rows.length.toLocaleString('ko-KR')}건 · ${state.corpus.name}${state.sample?' · 가상 예시 데이터':''}`;$('result-body').replaceChildren();
  if(!rows.length){const tr=document.createElement('tr'),td=text('td','검색 결과가 없습니다.','empty');td.colSpan=6;tr.append(td);$('result-body').append(tr);}
  else for(const [i,r] of rows.slice(start,start+size).entries()){const tr=document.createElement('tr');for(const v of [start+i+1,r.left,r.keyword,r.right,r.year||'—',r.source||'—'])tr.append(text('td',v));$('result-body').append(tr);}
  $('download').disabled=!rows.length;const p=$('pagination');p.replaceChildren();
  function pageButton(label,page,disabled=false,current=false){const b=text('button',label);b.type='button';b.disabled=disabled;if(current)b.setAttribute('aria-current','page');b.addEventListener('click',()=>{state.page=page;renderResults();});p.append(b);}
  if(maxPage>1){pageButton('이전',state.page-1,state.page===1);const lo=Math.max(1,Math.min(state.page-2,maxPage-4));for(let i=lo;i<=Math.min(maxPage,lo+4);i++)pageButton(i,i,false,i===state.page);pageButton('다음',state.page+1,state.page===maxPage);}
}
function openFrequency(mode){if(state.loading)return;state.frequency=mode;renderFrequency();}
function renderFrequency(){
  const group=$('frequency-group').value,rows=CorpusSearch.frequencies(state.records,state.results,group),total=rows.reduce((s,r)=>s+r.count,0);$('frequency').hidden=false;$('frequency-title').textContent=state.frequency==='chart'?'빈도 차트':'빈도 목록';
  $('frequency-summary').textContent=`${state.results===null?'전체 말뭉치 어절':'검색 결과'} · 총 ${total.toLocaleString('ko-KR')}건${state.sample?' · 가상 예시 데이터':''}`;
  const panel=$('frequency-content');panel.replaceChildren();if(!rows.length){panel.append(text('p','집계할 데이터가 없습니다.','empty'));return;}
  if(state.frequency==='chart'){const shown=rows.length>50?rows.slice(0,50):rows,max=Math.max(...shown.map(r=>r.count));if(rows.length>50)panel.append(text('p','상위/앞 50개 항목 표시','muted'));for(const r of shown){const line=document.createElement('div');line.className='chart-row';const track=document.createElement('div');track.className='bar-track';const bar=document.createElement('div');bar.className='bar';bar.style.width=100*r.count/max+'%';track.append(bar);line.append(text('span',r.label),track,text('span',r.count.toLocaleString('ko-KR'),'chart-count'));panel.append(line);}}
  else{const table=document.createElement('table');table.className='frequency-table';const head=document.createElement('thead'),tr=document.createElement('tr');tr.append(text('th',group==='year'?'연도':'어절'),text('th','빈도'));head.append(tr);table.append(head);const body=document.createElement('tbody');for(const r of rows){const line=document.createElement('tr');line.append(text('td',r.label),text('td',r.count.toLocaleString('ko-KR')));body.append(line);}table.append(body);panel.append(table);}
}
function downloadCSV(){if(!state.results?.length)return;const blob=new Blob([CorpusSearch.csv(state.results)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`${state.corpus.id}-kwic.csv`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function toggleKeyboard(show){$('keyboard').hidden=!show;$('old-hangul').setAttribute('aria-expanded',String(show));}
function init(){
  document.title=SITE.title;$('brand').textContent=SITE.title;$('brand').addEventListener('click',e=>{e.preventDefault();selectCorpus(SITE.corpora[0].id);});
  for(const c of SITE.corpora){const a=text('a',c.name,'nav-link');a.href='#'+c.id;a.dataset.id=c.id;$('corpus-nav').append(a);}
  window.addEventListener('hashchange',()=>selectCorpus(location.hash.slice(1)));
  $('search-form').addEventListener('submit',runSearch);$('jamo').addEventListener('click',()=>{state.jamo=!state.jamo;$('jamo').setAttribute('aria-pressed',String(state.jamo));});$('help').addEventListener('click',()=>$('help-dialog').showModal());
  $('old-hangul').addEventListener('click',()=>toggleKeyboard($('keyboard').hidden));$('keyboard-close').addEventListener('click',()=>toggleKeyboard(false));
  for(const c of Array.from('ᄀᄂᄃᄅᄆᄇᄉᄋᄌᄎᄏᄐᄑ하ᅥᅩᅮᅳᅵᆞᆡᄝᄫᄬᄭᄮᄯᄲᄶᄼᄾᅀᅔᅕᅘᅙᇫᇰᇹ')){const b=text('button',c);b.type='button';b.title='U+'+c.codePointAt(0).toString(16).toUpperCase();b.addEventListener('mousedown',e=>e.preventDefault());b.addEventListener('click',()=>{const q=$('query'),start=q.selectionStart??q.value.length,end=q.selectionEnd??start;q.setRangeText(c,start,end,'end');q.focus();});$('keyboard-keys').append(b);}
  $('page-size').addEventListener('change',()=>{state.page=1;renderResults();});$('download').addEventListener('click',downloadCSV);$('frequency-chart').addEventListener('click',()=>openFrequency('chart'));$('frequency-list').addEventListener('click',()=>openFrequency('list'));$('frequency-group').addEventListener('change',renderFrequency);$('frequency-close').addEventListener('click',()=>{state.frequency=null;$('frequency').hidden=true;});
  loadCorpus(SITE.corpora.find(c=>c.id===location.hash.slice(1))||SITE.corpora[0]);
}
init();
