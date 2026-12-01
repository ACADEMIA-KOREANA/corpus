/* Pure search functions; also usable in Node.js for tests. */
(function(root){
  'use strict';
  const consonants = new Map();
  // Map modern onset and coda jamo to shared compatibility consonants.
  for(const [start,chars] of [[0x1100,'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'],[0x11a8,'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']]){
    Array.from(chars).forEach((c,i)=>consonants.set(String.fromCharCode(start+i),c));
  }
  function normalize(value,jamo=false){
    let s=String(value??'').normalize(jamo?'NFD':'NFC').toLocaleLowerCase('ko');
    if(jamo) s=Array.from(s,c=>consonants.get(c)??(c>='ᅡ'&&c<='ᅵ'?String.fromCharCode(0x314f+c.charCodeAt(0)-0x1161):c==='ㆍ'?'ᆞ':c)).join('');
    return s;
  }
  function clean(s){return String(s).replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu,'');}
  function tokenize(record){
    if(Array.isArray(record.tokens)) return record.tokens.map(t=>typeof t==='string'?{surface:t,lemmas:[]}:{surface:String(t.surface??''),lemmas:Array.isArray(t.lemmas)?t.lemmas.map(String):t.lemma?[String(t.lemma)]:[]}).filter(t=>t.surface);
    return String(record.text??'').trim().split(/\s+/u).filter(Boolean).map(surface=>({surface,lemmas:[]}));
  }
  function search(records,options){
    const {query,mode='word',jamo=false,context=20,sort='keyword'}=options;
    const q=normalize(query,jamo).trim().split(/\s+/u).filter(Boolean); if(!q.length)return [];
    const out=[];
    for(const r of records){
      const tokens=tokenize(r), surfaces=tokens.map(t=>t.surface), normalized=surfaces.map(t=>normalize(clean(t),jamo));
      for(let i=0;i<=tokens.length-q.length;i++){
        const match=q.every((part,k)=>mode==='lemma'?tokens[i+k].lemmas.some(l=>normalize(l,jamo)===part):mode==='contains'?normalized[i+k].includes(part):normalized[i+k]===part);
        if(!match)continue;
        out.push({left:surfaces.slice(Math.max(0,i-context),i).join(' '),keyword:surfaces.slice(i,i+q.length).join(' '),right:surfaces.slice(i+q.length,i+q.length+context).join(' '),year:r.year??'',source:r.source??'',id:r.id??''});
      }
    }
    const cmp=(a,b)=>String(a??'').localeCompare(String(b??''),'ko',{numeric:true});
    if(sort==='left')out.sort((a,b)=>cmp(a.left.split(' ').reverse().join(' '),b.left.split(' ').reverse().join(' ')));
    else out.sort((a,b)=>cmp(a[sort],b[sort]));
    return out;
  }
  function frequencies(records,results,group){
    const counts=new Map(); const add=x=>{x=String(x||'미상');counts.set(x,(counts.get(x)||0)+1);};
    if(results!==null){for(const r of results) add(group==='year'?r.year:r.keyword.split(/\s+/).map(clean).join(' '));}
    else for(const r of records){for(const t of tokenize(r)){const word=clean(t.surface);if(word)add(group==='year'?r.year:word);}}
    const rows=[...counts].map(([label,count])=>({label,count}));
    return rows.sort((a,b)=>group==='year'?a.label.localeCompare(b.label,'ko',{numeric:true}):b.count-a.count||a.label.localeCompare(b.label,'ko'));
  }
  function csv(results){
    const escape=v=>{let s=String(v??'');if(/^[\s]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
    return '\uFEFF'+[['왼쪽 문맥','검색어','오른쪽 문맥','연도','출처','ID'],...results.map(r=>[r.left,r.keyword,r.right,r.year,r.source,r.id])].map(row=>row.map(escape).join(',')).join('\r\n');
  }
  const api={normalize,tokenize,search,frequencies,csv}; if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CorpusSearch=api;
})(typeof window!=='undefined'?window:globalThis);
