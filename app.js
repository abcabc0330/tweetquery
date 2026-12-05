/* TweetQuery — advanced search builder for X (Twitter)
   Mirrors the 7-group / 23-filter structure of a pro advanced-search form. */

const LANGS = [
  ["","Any language"],["am","Amharic"],["ar","Arabic"],["hy","Armenian"],["eu","Basque"],
  ["bn","Bengali"],["bs","Bosnian"],["bg","Bulgarian"],["my","Burmese"],["ca","Catalan"],
  ["hr","Croatian"],["cs","Czech"],["da","Danish"],["nl","Dutch"],["en","English"],
  ["et","Estonian"],["fi","Finnish"],["fr","French"],["ka","Georgian"],["de","German"],
  ["el","Greek"],["gu","Gujarati"],["ht","Haitian Creole"],["he","Hebrew"],["hi","Hindi"],
  ["hu","Hungarian"],["is","Icelandic"],["id","Indonesian"],["it","Italian"],["ja","Japanese"],
  ["kn","Kannada"],["km","Khmer"],["ko","Korean"],["lo","Lao"],["lv","Latvian"],
  ["lt","Lithuanian"],["ml","Malayalam"],["mr","Marathi"],["ne","Nepali"],["no","Norwegian"],
  ["or","Oriya"],["pa","Punjabi"],["ps","Pashto"],["fa","Persian"],["pl","Polish"],
  ["pt","Portuguese"],["ro","Romanian"],["ru","Russian"],["sr","Serbian"],["zh-CN","Simplified Chinese"],
  ["sk","Slovak"],["sl","Slovenian"],["ckb","Sorani Kurdish"],["es","Spanish"],["sv","Swedish"],
  ["tl","Tagalog"],["ta","Tamil"],["te","Telugu"],["th","Thai"],["bo","Tibetan"],
  ["zh-TW","Traditional Chinese"],["tr","Turkish"],["uk","Ukrainian"],["ur","Urdu"],["ug","Uyghur"],
  ["vi","Vietnamese"],["cy","Welsh"],
];

/* Each group: title, hint, fields. Field types: text, number, date, select, checks. */
const GROUPS = [
  {
    title:"Words", hint:"Match all, an exact phrase, any of a list, or exclude terms.",
    fields:[
      {id:"all", label:"Include all of these words", type:"text", ph:"term1 term2", op: v=>v},
      {id:"phrase", label:"Include this exact phrase", type:"text", ph:'"exact phrase"', op: v=>`"${v}"`},
      {id:"any", label:"Include any of these words", type:"text", ph:"one two three", op: v=>`(${v.split(/[\s,]+/).filter(Boolean).join(" OR ")})`},
      {id:"exclude", label:"Exclude these words", type:"text", ph:"term", op: v=>v.split(/[\s,]+/).filter(Boolean).map(t=>"-"+t).join(" ")},
      {id:"hashtags", label:"Hashtags", type:"text", ph:"topic", op: v=>v.split(/[\s,]+/).filter(Boolean).map(t=>"#"+t.replace(/^#/,"")).join(" ")},
      {id:"lang", label:"Language", type:"select", options:LANGS, op: v=>`lang:${v}`},
    ]
  },
  {
    title:"Accounts", hint:"Posts from, to, or mentioning an account. @ optional.",
    fields:[
      {id:"from", label:"From these accounts", type:"text", ph:"handle", op: v=>v.split(/[\s,]+/).filter(Boolean).map(h=>`from:${h.replace(/^@/,"")}`).join(" ")},
      {id:"to", label:"To these accounts", type:"text", ph:"handle", op: v=>v.split(/[\s,]+/).filter(Boolean).map(h=>`to:${h.replace(/^@/,"")}`).join(" ")},
      {id:"mention", label:"Mentioning these accounts", type:"text", ph:"handle", op: v=>v.split(/[\s,]+/).filter(Boolean).map(h=>"@"+h.replace(/^@/,"")).join(" ")},
    ]
  },
  {
    title:"Engagement", hint:"Set a floor to skip the long tail.",
    fields:[
      {id:"minfaves", label:"Min likes", type:"number", ph:"500", op: v=>`min_faves:${v}`},
      {id:"minreplies", label:"Min replies", type:"number", ph:"10", op: v=>`min_replies:${v}`},
      {id:"minrts", label:"Min retweets", type:"number", ph:"20", op: v=>`min_retweets:${v}`},
    ]
  },
  {
    title:"Filters", hint:"Narrow by post type, media, and links.",
    fields:[
      {id:"type", label:"Tweet type", type:"select", options:[
        ["","Show all"],["original","Original tweet only"],["replies","Only show replies"],
        ["retweets","Only show retweets"],["quote","Only show quotes"]],
        op: v=>({original:"-filter:replies -filter:retweets -filter:quote",replies:"filter:replies",retweets:"filter:retweets",quote:"filter:quote"}[v])},
      {id:"media", label:"Media", type:"select", options:[
        ["","Show all"],["images","Only show images"],["videos","Only show videos"],["gifs","Only show GIFs"]],
        op: v=>({images:"filter:images",videos:"filter:videos",gifs:"filter:gifs"}[v])},
      {id:"links", label:"Links", type:"select", options:[
        ["","Include tweets with links"],["with","Only show tweets with links"],["without","Don't show tweets with links"]],
        op: v=>({with:"filter:links",without:"-filter:links"}[v])},
    ]
  },
  {
    title:"Dates", hint:"Pick a start, an end, or both.",
    fields:[
      {id:"since", label:"From date", type:"date", op: v=>`since:${v}`},
      {id:"until", label:"To date", type:"date", op: v=>`until:${v}`},
    ]
  },
  {
    title:"Location", hint:"Narrow to posts near a place.",
    fields:[
      {id:"near", label:"Location", type:"text", ph:'"San Francisco"', op: v=>`near:"${v.replace(/^"|"$/g,"")}"`},
      {id:"within", label:"Distance (miles)", type:"text", ph:"15", op: v=>`within:${v}mi`},
    ]
  },
  {
    title:"Sources & verification", hint:"Limit to a domain or verified accounts.",
    fields:[
      {id:"url", label:"Target domains", type:"text", ph:"example.com", op: v=>v.split(/[\s,]+/).filter(Boolean).map(d=>`url:${d}`).join(" ")},
      {id:"verified", label:"Verified accounts only", type:"check", op: ()=>`filter:verified`},
    ]
  },
];

const state = {};
const groupsEl = document.getElementById("groups");
const queryEl = document.getElementById("query");
const countsEl = document.getElementById("counts");

function buildForm(){
  GROUPS.forEach(g=>{
    const div=document.createElement("div");
    div.className="group";
    div.innerHTML=`<h3>${g.title}</h3><p class="hint">${g.hint}</p>`;
    g.fields.forEach(f=>{
      const wrap=document.createElement("div");
      wrap.className="field";
      if(f.type==="check"){
        wrap.innerHTML=`<label class="chk"><input type="checkbox" id="${f.id}"> ${f.label}</label>`;
      }else if(f.type==="select"){
        wrap.innerHTML=`<label for="${f.id}">${f.label}</label><select id="${f.id}">${
          f.options.map(([v,t])=>`<option value="${v}">${t}</option>`).join("")}</select>`;
      }else{
        wrap.innerHTML=`<label for="${f.id}">${f.label}</label><input type="${f.type}" id="${f.id}" placeholder="${f.ph||""}">`;
      }
      div.appendChild(wrap);
      const el=wrap.querySelector("input,select");
      state[f.id]="";
      el.addEventListener("input",()=>{state[f.id]=el.type==="checkbox"?el.checked:el.value.trim();render();});
      el.addEventListener("change",()=>{state[f.id]=el.type==="checkbox"?el.checked:el.value.trim();render();});
    });
    groupsEl.appendChild(div);
  });
}

function operators(){
  const out=[];
  GROUPS.forEach(g=>g.fields.forEach(f=>{
    const v=state[f.id];
    if(v===true){out.push(f.op());}
    else if(typeof v==="string"&&v){const r=f.op(v);if(r)out.push(r);}
  }));
  return out;
}

function render(){
  const ops=operators();
  const q=ops.join(" ");
  if(q){queryEl.textContent=q;queryEl.classList.remove("empty");}
  else{queryEl.textContent="Start adding filters — your query appears here.";queryEl.classList.add("empty");}
  countsEl.textContent=`${ops.length} operator${ops.length===1?"":"s"}`;
}

function searchOnX(){
  const q=operators().join(" ");
  const url="https://x.com/search?q="+encodeURIComponent(q)+"&f=live";
  window.open(url,"_blank","noopener");
}

function resetAll(){
  GROUPS.forEach(g=>g.fields.forEach(f=>{
    const el=document.getElementById(f.id);
    state[f.id]= el && el.type==="checkbox" ? false : "";
    if(el){ if(el.type==="checkbox") el.checked=false; else el.value=""; }
  }));
  render();
}

function copyQuery(){
  const q=operators().join(" ");
  if(!q)return;
  navigator.clipboard.writeText(q).then(()=>{
    const b=document.getElementById("copy");const t=b.textContent;
    b.textContent="Copied!";setTimeout(()=>b.textContent=t,1200);
  });
}

document.addEventListener("DOMContentLoaded",()=>{
  buildForm();render();
  document.getElementById("search").addEventListener("click",searchOnX);
  document.getElementById("reset").addEventListener("click",resetAll);
  document.getElementById("copy").addEventListener("click",copyQuery);
});
