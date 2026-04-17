// ================================================
//  AI 电商创作工作台 v2.0 — 主应用逻辑
//  Gemini API + 女装/男装真实提示词模版 + 12功能页面
// ================================================
(function(){
'use strict';

const state={
  currentPage:'image-gen', gender:'women',
  selectedTemplate:null, selectedModelId:'models/gemini-2.5-flash-image',
  apiKey:localStorage.getItem('gemini_api_key')||'',
  generationCount:1, aspectRatio:'3:4', savePath:'/outputs/images/'
};

const PAGES={
  'image-gen':renderImageGen,'video-gen':renderVideoGen,
  'reverse-prompt':renderReversePrompt,'video-upscale':renderVideoUpscale,
  'video-motion':renderVideoMotion,'digital-human':renderDigitalHuman,
  'chat':renderChat,'image-dewatermark':renderImageDewatermark,
  'video-dewatermark':renderVideoDewatermark,'batch-gen':renderBatchGen,
  'infinite-canvas':renderInfiniteCanvas,'ecommerce-detail':renderEcommerceDetail
};

function init(){
  document.querySelectorAll('.nav-item').forEach(item=>{
    item.addEventListener('click',e=>{e.preventDefault();navigateTo(item.dataset.page);});
  });
  navigateTo(state.currentPage);
}
function navigateTo(page){
  state.currentPage=page;
  document.querySelectorAll('.nav-item').forEach(i=>i.classList.toggle('active',i.dataset.page===page));
  const main=document.getElementById('main-content');main.innerHTML='';
  if(PAGES[page]){PAGES[page](main);main.classList.remove('page-fade');void main.offsetWidth;main.classList.add('page-fade');}
}
window.navigateTo_=(p)=>navigateTo(p);

/* ---- UI helpers ---- */
const H=(i,t,s)=>`<div class="page-header"><div class="page-title">${i} ${t}</div><div class="page-subtitle">${s}</div></div>`;
const FB=(l,c)=>`<div class="form-block"><div class="form-label">${l}</div>${c}</div>`;
const UZ=(id,acc,hint)=>`<div class="upload-zone"><input type="file" id="file-${id}" accept="${acc}"/><div class="upload-icon">📂</div><div class="upload-title">点击上传或拖拽文件</div><div class="upload-hint">${hint}</div><div class="upload-preview" id="preview-${id}" style="display:none"><img id="preview-img-${id}" src="" style="width:100%;border-radius:6px;margin-top:8px"/></div></div>`;
const SP=(path)=>`<div class="save-location-row"><input class="save-path-input" id="save-path" value="${path}" readonly/><button class="btn btn-secondary btn-sm" onclick="chooseSavePath()">更改</button></div>`;
window.chooseSavePath=function(){const i=document.getElementById('save-path');const p=prompt('保存路径:',i?i.value:'/outputs/');if(p&&i)i.value=p;};

function makeRatioSel(sel){
  const rs=[{v:'1:1',w:40,h:40},{v:'3:4',w:34,h:45},{v:'4:3',w:45,h:34},{v:'9:16',w:28,h:50},{v:'16:9',w:50,h:28},{v:'2:3',w:34,h:51}];
  return '<div class="ratio-grid">'+rs.map(r=>`<div class="ratio-item ${r.v===sel?'selected':''}" data-ratio="${r.v}"><svg class="ratio-visual" width="${r.w}" height="${r.h}"><rect x="0" y="0" width="${r.w}" height="${r.h}" rx="3" fill="${r.v===sel?'rgba(201,168,76,0.3)':'rgba(255,255,255,0.08)'}" stroke="${r.v===sel?'#c9a84c':'rgba(255,255,255,0.12)'}" stroke-width="1.5"/></svg><span>${r.v}</span></div>`).join('')+'</div>';
}
function makeCtr(id,val,mn,mx,lbl){return `<div class="counter-row"><button class="counter-btn" data-counter="${id}" data-op="-">−</button><input class="counter-val" id="counter-${id}" type="number" value="${val}" min="${mn}" max="${mx}"/><button class="counter-btn" data-counter="${id}" data-op="+">+</button><span class="counter-label">${lbl}</span></div>`;}

/* ---- Model selector ---- */
function makeModelSel(){
  let opts='';
  window.GEMINI_MODELS.forEach(g=>{
    opts+=`<optgroup label="${g.group}">`;
    g.models.forEach(m=>{opts+=`<option value="${m.id}" ${m.id===state.selectedModelId?'selected':''}>${m.name}</option>`;});
    opts+='</optgroup>';
  });
  return `<div class="section-card"><div class="section-card-title">🔑 API 设置</div>
<div class="form-block"><div class="form-label">Gemini API Key</div>
<div style="display:flex;gap:8px"><input class="form-input" id="api-key-input" type="password" placeholder="Alz... 开头的API Key" value="${state.apiKey}" style="flex:1;font-family:monospace;font-size:12px"/><button class="btn btn-secondary btn-sm" id="save-key-btn">保存</button></div>
<div style="font-size:11px;color:var(--text-muted);margin-top:4px">Key 仅存储在本地浏览器，不会上传</div></div>
<div class="form-block"><div class="form-label">选择模型</div>
<select class="form-select" id="model-select">${opts}</select>
<div id="model-desc" style="font-size:11px;color:var(--accent-gold);margin-top:5px"></div></div></div>`;
}

/* ---- Template library ---- */
function makeTplLib(gender){
  const tpls=gender==='women'?window.WOMEN_TEMPLATES:window.MEN_TEMPLATES;
  const other=gender==='women'?'men':'women';
  const otherLbl=gender==='women'?'切换男装':'切换女装';
  const groups={};
  tpls.forEach(t=>{if(!groups[t.category])groups[t.category]=[];groups[t.category].push(t);});
  let html=`<div class="section-card"><div class="section-card-title" style="display:flex;justify-content:space-between;align-items:center"><span>📂 提示词模版库 · ${gender==='women'?'女装':'男装'}</span><button class="btn btn-ghost btn-sm" data-switch-gender="${other}">🔄 ${otherLbl}</button></div><div id="template-library">`;
  Object.entries(groups).forEach(([cat,items])=>{
    html+=`<div style="margin-bottom:14px"><div style="font-size:11px;color:var(--text-muted);font-weight:600;letter-spacing:0.5px;text-transform:uppercase;padding:6px 0 8px;border-bottom:1px solid var(--border);margin-bottom:8px">${cat}</div><div style="display:flex;flex-direction:column;gap:6px">`;
    items.forEach(t=>{
      const isSel=state.selectedTemplate&&state.selectedTemplate.id===t.id;
      html+=`<div class="tpl-card" data-tid="${t.id}" data-tgender="${gender}" style="background:${isSel?'rgba(201,168,76,0.12)':'var(--bg-input)'};border:1px solid ${isSel?'var(--accent-gold)':'var(--border)'};border-radius:var(--radius-sm);padding:10px 12px;cursor:pointer;transition:all 0.15s"><div style="display:flex;align-items:center;gap:8px;margin-bottom:4px"><span style="font-size:16px">${t.icon}</span><span class="tpl-name" style="font-size:13px;font-weight:500;color:${isSel?'var(--accent-gold2)':'var(--text-primary)'}">${t.name}</span><span style="margin-left:auto;font-size:10px;background:var(--bg-hover);padding:2px 6px;border-radius:10px;color:var(--text-muted)">${t.ratio}</span></div><div style="font-size:11px;color:var(--text-muted)">${t.tip}</div></div>`;
    });
    html+='</div></div>';
  });
  html+='</div></div>';
  return html;
}

/* ---- Bind events ---- */
function bindEvts(){
  /* ratio */
  document.querySelectorAll('.ratio-item').forEach(item=>{
    item.addEventListener('click',()=>{
      document.querySelectorAll('.ratio-item').forEach(i=>i.classList.remove('selected'));
      item.classList.add('selected');state.aspectRatio=item.dataset.ratio;
    });
  });
  /* counter */
  document.querySelectorAll('.counter-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const id=btn.dataset.counter;const inp=document.getElementById('counter-'+id);if(!inp)return;
      let v=parseInt(inp.value)||1;const mn=parseInt(inp.min)||1;const mx=parseInt(inp.max)||99;
      v=btn.dataset.op==='+'?Math.min(v+1,mx):Math.max(v-1,mn);inp.value=v;
      if(id==='gen-count')state.generationCount=v;
    });
  });
  /* file upload preview */
  document.querySelectorAll('.upload-zone input[type=file]').forEach(inp=>{
    inp.addEventListener('change',e=>{
      const file=e.target.files[0];if(!file||!file.type.startsWith('image/'))return;
      const id=inp.id.replace('file-','');
      const prev=document.getElementById('preview-'+id);const img=document.getElementById('preview-img-'+id);
      if(prev&&img){img.src=URL.createObjectURL(file);prev.style.display='block';}
    });
  });
  /* API key save */
  const skb=document.getElementById('save-key-btn');
  if(skb){skb.addEventListener('click',()=>{const k=document.getElementById('api-key-input').value.trim();if(k){state.apiKey=k;localStorage.setItem('gemini_api_key',k);skb.textContent='✓ 已保存';setTimeout(()=>skb.textContent='保存',1500);}});}
  /* model select */
  const ms=document.getElementById('model-select');
  if(ms){
    const upd=()=>{state.selectedModelId=ms.value;const d=document.getElementById('model-desc');let f=null;window.GEMINI_MODELS.forEach(g=>g.models.forEach(m=>{if(m.id===ms.value)f=m;}));if(d&&f)d.textContent=f.desc;};
    ms.addEventListener('change',upd);upd();
  }
  /* template card click */
  document.querySelectorAll('.tpl-card').forEach(card=>{
    card.addEventListener('click',()=>{
      const id=card.dataset.tid;const gender=card.dataset.tgender;
      const tpls=gender==='women'?window.WOMEN_TEMPLATES:window.MEN_TEMPLATES;
      const t=tpls.find(x=>x.id===id);if(!t)return;
      state.selectedTemplate=t;
      document.querySelectorAll('.tpl-card').forEach(c=>{c.style.background='var(--bg-input)';c.style.borderColor='var(--border)';const n=c.querySelector('.tpl-name');if(n)n.style.color='var(--text-primary)';});
      card.style.background='rgba(201,168,76,0.12)';card.style.borderColor='var(--accent-gold)';
      const n=card.querySelector('.tpl-name');if(n)n.style.color='var(--accent-gold2)';
      const pi=document.getElementById('prompt-input');if(pi)pi.value=t.prompt;
      const ni=document.getElementById('negative-input');if(ni)ni.value=t.negative||'';
      if(t.ratio){
        document.querySelectorAll('.ratio-item').forEach(ri=>{
          const m=ri.dataset.ratio===t.ratio;ri.classList.toggle('selected',m);
          ri.querySelector('rect').setAttribute('fill',m?'rgba(201,168,76,0.3)':'rgba(255,255,255,0.08)');
          ri.querySelector('rect').setAttribute('stroke',m?'#c9a84c':'rgba(255,255,255,0.12)');
        });state.aspectRatio=t.ratio;
      }
      const tip=document.getElementById('template-tip');if(tip)tip.textContent='💡 '+t.tip;
    });
  });
  /* gender switch */
  document.querySelectorAll('[data-switch-gender]').forEach(btn=>{
    btn.addEventListener('click',()=>{state.gender=btn.dataset.switchGender;state.selectedTemplate=null;navigateTo(state.currentPage);});
  });
  /* toggle switch */
  document.querySelectorAll('.toggle-switch').forEach(sw=>{sw.addEventListener('click',()=>sw.classList.toggle('on'));});
  /* action template */
  document.querySelectorAll('.action-template').forEach(el=>{
    el.addEventListener('click',()=>{document.querySelectorAll('.action-template').forEach(e=>e.style.borderColor='var(--border)');el.style.borderColor='var(--accent-gold)';});
  });
  /* tabs */
  document.querySelectorAll('.tab-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const parent=btn.closest('.tabs-row')||btn.parentElement;
      const tabId=btn.dataset.tab||btn.dataset.panel;
      parent.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));btn.classList.add('active');
      if(btn.dataset.panel){
        document.getElementById('panel-templates').style.display=tabId==='templates'?'block':'none';
        document.getElementById('panel-results').style.display=tabId==='results'?'flex':'none';
      } else if(btn.dataset.tab){
        document.getElementById('tab-template')&&(document.getElementById('tab-template').style.display=tabId==='template'?'block':'none');
        document.getElementById('tab-replace')&&(document.getElementById('tab-replace').style.display=tabId==='replace'?'block':'none');
      }
    });
  });
}

/* ---- Generation helpers ---- */
function simGen(count,onDone){
  const area=document.getElementById('result-area');if(!area)return;
  area.className='';
  area.innerHTML=`<div style="padding:20px 0"><div style="font-size:13px;color:var(--text-secondary);margin-bottom:12px">⏳ 正在生成中，请稍候…</div><div class="progress-bar" style="max-width:300px;margin-bottom:20px"><div class="progress-fill" id="gen-progress" style="width:0%"></div></div><div class="loading-grid">${Array(count).fill(0).map(()=>'<div class="skeleton-card"><div class="skeleton-img"></div><div class="skeleton-bar"></div></div>').join('')}</div></div>`;
  let p=0;const pbar=document.getElementById('gen-progress');
  const ti=setInterval(()=>{p+=Math.random()*15+5;if(pbar)pbar.style.width=Math.min(p,92)+'%';},300);
  setTimeout(()=>{clearInterval(ti);if(pbar)pbar.style.width='100%';setTimeout(()=>{if(onDone)onDone();},300);},2400);
}
function fakeResults(count,ratio){
  const area=document.getElementById('result-area');if(!area)return;
  const cols=['#2a2035','#1a2a1a','#2a1a1a','#1a1f2a','#2a2620','#1a2828'];
  area.innerHTML=`<div style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center"><div style="font-size:13px;color:var(--accent-green)">✅ 已生成 ${count} 张图片</div><button class="btn btn-secondary btn-sm">⬇ 全部下载</button></div><div class="result-grid">${Array(count).fill(0).map((_,i)=>`<div class="result-card"><div style="aspect-ratio:${ratio.replace(':','/')};background:${cols[i%cols.length]};display:flex;align-items:center;justify-content:center;font-size:32px;color:rgba(255,255,255,0.3)">🖼</div><div class="card-actions"><button class="btn btn-secondary btn-sm" style="flex:1">⬇ 下载</button><button class="btn btn-secondary btn-sm btn-icon">🔍</button></div></div>`).join('')}</div>`;
}

/* ============================================================
   PAGE 1: IMAGE GEN
   ============================================================ */
function renderImageGen(root){
  root.innerHTML=H('🖼','图片生成','选择提示词模版，上传服装图片，一键生成模特展示图')+`
<div class="page-body">
<div class="left-panel">
${makeModelSel()}
<div class="section-card"><div class="section-card-title">📷 上传图片</div>
${UZ('cloth','image/*','服装图片（必须）JPG/PNG，最大20MB')}
<div style="margin-top:10px">${UZ('face','image/*','人脸参考图（部分模版需要）')}</div></div>
<div class="section-card"><div class="section-card-title">✏️ 提示词</div>
<div id="template-tip" style="font-size:11px;color:var(--accent-gold);margin-bottom:8px;min-height:16px"></div>
${FB('正向提示词','<textarea class="form-textarea" id="prompt-input" rows="5" placeholder="从右侧模版库选择，或手动输入提示词…"></textarea>')}
${FB('反向提示词','<textarea class="form-textarea" id="negative-input" rows="2" placeholder="不希望出现的内容…"></textarea>')}
</div>
<div class="section-card"><div class="section-card-title">⚙️ 生成参数</div>
${FB('图片比例',makeRatioSel(state.aspectRatio))}
${FB('生成数量',makeCtr('gen-count',state.generationCount,1,9,'张（最多9张）'))}
${FB('保存位置',SP(state.savePath))}
</div>
<button class="btn btn-primary" id="gen-btn">✦ 开始生成</button>
</div>
<div class="right-panel" style="display:flex;flex-direction:column;gap:0;padding:0">
<div class="tabs-row" style="border-bottom:1px solid var(--border);flex-shrink:0;margin:0">
<button class="tab-btn active" data-panel="templates" style="padding:14px 20px">模版库</button>
<button class="tab-btn" data-panel="results" style="padding:14px 20px">生成结果</button>
</div>
<div id="panel-templates" style="flex:1;overflow-y:auto;padding:20px">${makeTplLib(state.gender)}</div>
<div id="panel-results" style="flex:1;overflow-y:auto;padding:20px;display:none">
<div class="result-placeholder" id="result-area"><div class="placeholder-icon">🖼</div><div class="placeholder-text">点击"开始生成"后，结果将在此处显示</div></div>
</div>
</div>
</div>`;
  bindEvts();
  document.getElementById('gen-btn').addEventListener('click',()=>{
    if(!state.apiKey){alert('请先填入 Gemini API Key！');return;}
    document.querySelectorAll('[data-panel]').forEach(b=>b.classList.toggle('active',b.dataset.panel==='results'));
    document.getElementById('panel-templates').style.display='none';
    document.getElementById('panel-results').style.display='flex';
    const cnt=parseInt(document.getElementById('counter-gen-count')?.value||state.generationCount);
    state.generationCount=cnt;
    simGen(cnt,()=>fakeResults(cnt,state.aspectRatio));
  });
}

/* ============================================================
   PAGE 2: VIDEO GEN
   ============================================================ */
function renderVideoGen(root){
  const vp=window.VIDEO_PROMPTS;
  root.innerHTML=H('🎬','视频生成','将服装图片生成为动态展示视频')+`
<div class="page-body">
<div class="left-panel">
${makeModelSel()}
${UZ('video-src','image/*,video/*','上传参考图片或视频')}
<div class="section-card"><div class="section-card-title">⚙️ 视频参数</div>
${FB('提示词','<textarea class="form-textarea" id="video-prompt" rows="3" placeholder="描述视频动作和氛围…例如：模特缓慢行走，风衣随风飘动"></textarea>')}
${FB('视频时长','<select class="form-select">'+vp.duration.map(d=>`<option>${d}</option>`).join('')+'</select>')}
${FB('帧率','<select class="form-select">'+vp.fps.map(f=>`<option>${f}</option>`).join('')+'</select>')}
${FB('镜头运动','<div style="display:flex;flex-wrap:wrap;gap:6px">'+vp.motion.map(m=>`<span class="prompt-tag">${m}</span>`).join('')+'</div>')}
${FB('视频风格','<select class="form-select">'+vp.style.map(s=>`<option>${s}</option>`).join('')+'</select>')}
${FB('生成数量',makeCtr('video-count',1,1,4,'最多4条'))}
${FB('保存位置',SP('/outputs/videos/'))}
</div>
<button class="btn btn-primary" id="video-gen-btn">✦ 生成视频</button>
</div>
<div class="right-panel"><div id="result-area" class="result-placeholder"><div class="placeholder-icon">🎬</div><div class="placeholder-text">视频生成结果将在此处显示</div></div></div>
</div>`;
  bindEvts();
  document.getElementById('video-gen-btn').addEventListener('click',()=>{
    if(!state.apiKey){alert('请先填入 Gemini API Key！');return;}
    const area=document.getElementById('result-area');area.className='';
    area.innerHTML='<div style="font-size:13px;color:var(--text-secondary);margin-bottom:10px">⏳ 视频生成中，约需 30-120 秒…</div><div class="progress-bar" style="max-width:300px"><div class="progress-fill" id="vbar" style="width:0%"></div></div>';
    let p=0;
    const ti=setInterval(()=>{p+=Math.random()*5+2;const vb=document.getElementById('vbar');if(vb)vb.style.width=Math.min(p,95)+'%';if(p>=95){clearInterval(ti);setTimeout(()=>{area.innerHTML='<div style="color:var(--accent-green);font-size:13px;margin-bottom:14px">✅ 视频生成完成</div><div class="section-card" style="padding:0;overflow:hidden;max-width:280px"><div style="aspect-ratio:9/16;background:#1a1a2a;display:flex;align-items:center;justify-content:center;font-size:48px">🎬</div><div style="padding:10px;display:flex;gap:8px"><button class="btn btn-secondary btn-sm" style="flex:1">⬇ 下载</button><button class="btn btn-secondary btn-sm">▶ 预览</button></div></div>';},400);}},600);
  });
}

/* ============================================================
   PAGE 3: REVERSE PROMPT
   ============================================================ */
function renderReversePrompt(root){
  root.innerHTML=H('🔍','反推提示词','上传图片，AI 自动分析并生成对应提示词')+`
<div class="page-body">
<div class="left-panel">
${makeModelSel()}
${UZ('reverse','image/*','上传要分析的图片')}
<div class="section-card"><div class="section-card-title">⚙️ 分析设置</div>
${['服装风格与品类','模特特征','场景环境','光线效果','色彩搭配','图像质量描述'].map(d=>`<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;color:var(--text-secondary);margin-bottom:8px"><input type="checkbox" checked style="accent-color:var(--accent-gold)"> ${d}</label>`).join('')}
${FB('输出语言','<select class="form-select"><option>中英双语</option><option>中文提示词</option><option>English Prompts</option></select>')}
</div>
<button class="btn btn-primary" id="reverse-btn">✦ 开始分析</button>
</div>
<div class="right-panel"><div id="result-area" class="result-placeholder"><div class="placeholder-icon">🔍</div><div class="placeholder-text">分析结果将在此处显示</div></div></div>
</div>`;
  bindEvts();
  document.getElementById('reverse-btn').addEventListener('click',()=>{
    const area=document.getElementById('result-area');area.className='';
    area.innerHTML='<div style="font-size:13px;color:var(--text-secondary)">🔍 AI 正在分析图片…</div>';
    setTimeout(()=>{
      const r={'风格':'时尚大片风, 欧美高端女装, 棚拍专业摄影','服装':'白色雪纺连衣裙, V领, 腰部收腰版型','模特':'高挑身材, 优雅姿势, 侧身展示','场景':'纯白背景, 极简主义棚拍风格','光线':'柔光打光, 正面补光, 阴影自然','色彩':'纯净白色调, 高亮度, 低饱和度','品质':'8K超清, 商业摄影级, 细节锐利'};
      area.innerHTML=`<div class="section-card"><div class="section-card-title">分析结果</div>${Object.entries(r).map(([k,v])=>`<div style="margin-bottom:12px"><div style="font-size:11px;color:var(--text-muted);margin-bottom:4px">${k}</div><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div style="font-size:13px;color:var(--text-primary);flex:1">${v}</div><button class="btn btn-ghost btn-sm" onclick="navigator.clipboard.writeText('${v}');this.textContent='✓';setTimeout(()=>this.textContent='复制',1200)">复制</button></div></div>`).join('')}</div>
<div class="section-card" style="margin-top:14px"><div class="section-card-title">完整提示词</div>
<div style="font-size:12px;color:var(--text-primary);line-height:1.8;background:var(--bg-input);padding:14px;border-radius:var(--radius-sm)" id="full-prompt">${Object.values(r).join(', ')}</div>
<div style="display:flex;gap:8px;margin-top:10px">
<button class="btn btn-secondary btn-sm" onclick="navigator.clipboard.writeText(document.getElementById('full-prompt').textContent.trim())">复制完整提示词</button>
<button class="btn btn-secondary btn-sm" onclick="navigateTo_('image-gen')">用于图片生成 →</button>
</div></div>`;
    },1800);
  });
}

/* ============================================================
   PAGE 4: VIDEO UPSCALE
   ============================================================ */
function renderVideoUpscale(root){
  root.innerHTML=H('📐','视频高清放大','AI超分辨率放大，最高支持4K输出')+`
<div class="page-body">
<div class="left-panel">
${makeModelSel()}
${UZ('upscale','video/*','上传视频文件，支持 MP4 / MOV')}
<div class="section-card"><div class="section-card-title">⚙️ 放大参数</div>
${FB('放大倍数','<div class="ratio-grid" style="grid-template-columns:repeat(3,1fr)"><div class="ratio-item selected" style="font-size:15px;font-weight:700;padding:12px">2x</div><div class="ratio-item" style="font-size:15px;font-weight:700;padding:12px">3x</div><div class="ratio-item" style="font-size:15px;font-weight:700;padding:12px">4x</div></div>')}
${FB('目标分辨率','<select class="form-select"><option>1080p (1920×1080)</option><option>2K (2560×1440)</option><option>4K (3840×2160)</option></select>')}
${FB('降噪强度','<input type="range" min="0" max="100" value="50" style="width:100%;accent-color:var(--accent-gold)">')}
${FB('帧插值','<div class="toggle-row"><div><div class="toggle-label">开启帧插值</div><div class="toggle-desc">提升视频流畅度</div></div><div class="toggle-switch"></div></div>')}
${FB('保存位置',SP('/outputs/upscaled/'))}
</div>
<button class="btn btn-primary" id="upscale-btn">✦ 开始放大</button>
</div>
<div class="right-panel"><div id="result-area" class="result-placeholder"><div class="placeholder-icon">📐</div><div class="placeholder-text">放大后的视频将在此处显示</div></div></div>
</div>`;
  bindEvts();
  document.getElementById('upscale-btn').addEventListener('click',()=>{simGen(1,()=>{document.getElementById('result-area').innerHTML='<div style="color:var(--accent-green);font-size:13px;margin-bottom:14px">✅ 视频放大完成</div><div class="section-card"><div style="display:flex;justify-content:space-between;margin-bottom:10px"><div style="font-size:13px"><div style="color:var(--text-secondary)">原始：1280×720 · 24fps</div><div style="color:var(--accent-gold2)">输出：3840×2160 (4K) · 24fps</div></div><button class="btn btn-secondary btn-sm">⬇ 下载</button></div><div style="aspect-ratio:16/9;background:#1a1a2a;border-radius:var(--radius-sm);display:flex;align-items:center;justify-content:center;font-size:48px">🎬</div></div>';});});
}

/* ============================================================
   PAGE 5: VIDEO MOTION
   ============================================================ */
function renderVideoMotion(root){
  const vp=window.VIDEO_PROMPTS;const at=window.ACTION_TEMPLATES;
  root.innerHTML=H('🕺','动作模版 / 人物替换','选择动作模板或上传参考视频，替换为指定人物模特')+`
<div class="page-body">
<div class="left-panel">
<div class="tabs-row"><button class="tab-btn active" data-tab="template">动作模版</button><button class="tab-btn" data-tab="replace">人物替换</button></div>
<div id="tab-template">
${FB('选择动作模版','<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px">'+at.map(t=>`<div class="section-card action-template" data-id="${t.id}" style="cursor:pointer;text-align:center;padding:14px"><div style="font-size:28px;margin-bottom:6px">${t.icon}</div><div style="font-size:13px;font-weight:500;margin-bottom:2px">${t.name}</div><div style="font-size:11px;color:var(--text-muted)">${t.desc}</div></div>`).join('')+'</div>')}
${UZ('motion-cloth','image/*','上传服装图片')}
<div style="margin-top:10px">${UZ('motion-model','image/*','上传模特参考图（可选）')}</div>
${FB('视频时长','<select class="form-select">'+vp.duration.map(d=>`<option>${d}</option>`).join('')+'</select>')}
${FB('保存位置',SP('/outputs/motion/'))}
<button class="btn btn-primary" id="motion-gen-btn" style="margin-top:14px">✦ 生成动作视频</button>
</div>
<div id="tab-replace" style="display:none">
${UZ('orig-video','video/*','上传原始视频（含人物）')}
<div style="margin-top:10px">${UZ('target-face','image/*','上传目标人物/模特图片')}</div>
${FB('保持服装','<div class="toggle-row"><div class="toggle-label">保留原视频服装</div><div class="toggle-switch on"></div></div>')}
${FB('保存位置',SP('/outputs/replace/'))}
<button class="btn btn-primary" id="replace-btn" style="margin-top:14px">✦ 替换人物</button>
</div>
</div>
<div class="right-panel"><div id="result-area" class="result-placeholder"><div class="placeholder-icon">🕺</div><div class="placeholder-text">生成结果将在此处显示</div></div></div>
</div>`;
  bindEvts();
  ['motion-gen-btn','replace-btn'].forEach(id=>{
    const btn=document.getElementById(id);
    if(btn)btn.addEventListener('click',()=>{simGen(1,()=>{document.getElementById('result-area').innerHTML='<div style="color:var(--accent-green);font-size:13px;margin-bottom:14px">✅ 视频生成完成</div><div class="section-card" style="padding:0;overflow:hidden;max-width:280px"><div style="aspect-ratio:9/16;background:#1a2535;display:flex;align-items:center;justify-content:center;font-size:48px">🕺</div><div style="padding:10px;display:flex;gap:8px"><button class="btn btn-secondary btn-sm" style="flex:1">⬇ 下载</button><button class="btn btn-secondary btn-sm">▶ 预览</button></div></div>';});});
  });
}

/* ============================================================
   PAGE 6: DIGITAL HUMAN
   ============================================================ */
function renderDigitalHuman(root){
  const vp=window.VIDEO_PROMPTS;const dv=window.DIGITAL_HUMAN_VOICES;
  root.innerHTML=H('🧑‍💻','数字人','创建品牌数字代言人，生成真人感视频讲解内容')+`
<div class="page-body">
<div class="left-panel">
${makeModelSel()}
${UZ('dh-face','image/*','上传人物照片生成数字人')}
<div class="section-card"><div class="section-card-title">🎙 数字人音色</div>
${dv.map((v,i)=>`<label style="display:flex;align-items:center;gap:10px;padding:10px;background:var(--bg-input);border-radius:var(--radius-sm);border:1px solid var(--border);cursor:pointer;margin-bottom:6px"><input type="radio" name="dh-voice" value="${v.id}" ${i===0?'checked':''} style="accent-color:var(--accent-gold)"><div style="flex:1"><div style="font-size:13px;color:var(--text-primary)">${v.name}</div><div style="font-size:11px;color:var(--text-muted)">${v.gender} · ${v.style}</div></div><button class="btn btn-ghost btn-sm">▶ 试听</button></label>`).join('')}
</div>
<div class="section-card"><div class="section-card-title">📝 讲解设置</div>
${FB('讲解文案','<textarea class="form-textarea" rows="5" placeholder="输入数字人要播报的文案内容…&#10;例如：大家好，今天为大家介绍这款新品连衣裙，采用优质雪纺面料…"></textarea>')}
${FB('背景设置','<select class="form-select"><option>虚化品牌背景</option><option>纯色背景</option><option>绿幕（透明）</option><option>服装展示间</option><option>电商直播风</option></select>')}
${FB('视频时长','<select class="form-select">'+vp.duration.map(d=>`<option>${d}</option>`).join('')+'</select>')}
${FB('保存位置',SP('/outputs/digital-human/'))}
</div>
<button class="btn btn-primary" id="dh-btn">✦ 生成数字人视频</button>
</div>
<div class="right-panel"><div id="result-area" class="result-placeholder"><div class="placeholder-icon">🧑‍💻</div><div class="placeholder-text">数字人视频将在此处显示</div></div></div>
</div>`;
  bindEvts();
  document.getElementById('dh-btn').addEventListener('click',()=>{simGen(1,()=>{document.getElementById('result-area').innerHTML='<div style="color:var(--accent-green);font-size:13px;margin-bottom:14px">✅ 数字人视频已生成</div><div class="section-card" style="padding:0;overflow:hidden;max-width:300px"><div style="aspect-ratio:9/16;background:linear-gradient(180deg,#1a1a35,#0d1a2a);display:flex;align-items:center;justify-content:center"><div style="text-align:center"><div style="font-size:64px">🧑‍💻</div><div style="font-size:12px;color:rgba(255,255,255,0.4);margin-top:8px">数字人讲解视频</div></div></div><div style="padding:10px;display:flex;gap:8px"><button class="btn btn-secondary btn-sm" style="flex:1">⬇ 下载</button><button class="btn btn-secondary btn-sm">▶ 预览</button></div></div>';});});
}

/* ============================================================
   PAGE 7: CHAT
   ============================================================ */
function renderChat(root){
  root.innerHTML=H('💬','AI 对话','与 AI 助手交流，获取创作建议、提示词优化')+`
<div class="chat-container">
<div class="chat-messages" id="chat-msgs">
<div class="chat-msg assistant"><div class="chat-avatar">✦</div>
<div class="chat-bubble">你好！我是 AI 创作助手 ✨<br>可以帮你：<br>• 优化图片生成提示词<br>• 规划服装拍摄方案<br>• 分析电商图片风格<br>• 解答创作中的问题<br><br>请问有什么可以帮到你？</div></div>
</div>
<div class="chat-input-area">
<textarea class="chat-input" id="chat-input" placeholder="输入问题，例如：帮我生成一套适合夏季连衣裙的提示词" rows="1"></textarea>
<button class="chat-send-btn" id="chat-send">➤</button>
</div>
</div>`;
  const inp=document.getElementById('chat-input');
  const sb=document.getElementById('chat-send');
  function ar(){inp.style.height='auto';inp.style.height=Math.min(inp.scrollHeight,140)+'px';}
  inp.addEventListener('input',ar);
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}});
  sb.addEventListener('click',send);
  function send(){const t=inp.value.trim();if(!t)return;addMsg('user',t);inp.value='';ar();setTimeout(()=>addMsg('assistant',reply(t)),700+Math.random()*400);}
  function addMsg(role,text){
    const msgs=document.getElementById('chat-msgs');
    const d=document.createElement('div');d.className='chat-msg '+role;
    d.innerHTML=`<div class="chat-avatar">${role==='user'?'👤':'✦'}</div><div class="chat-bubble">${text.replace(/\n/g,'<br>')}</div>`;
    msgs.appendChild(d);msgs.scrollTop=msgs.scrollHeight;
  }
  function reply(q){
    if(q.includes('提示词')||q.includes('prompt'))return '工具已内置真实爆款提示词模版！\n\n女装11个模版（INS对镜自拍、暖光卧室、街头风等）\n男装16个模版（白底幽灵图、对镜自拍戴口罩、日照金山、故宫等）\n\n直接去「图片生成」页面右侧模版库选择就好 →';
    if(q.includes('连衣裙')||q.includes('夏季'))return '夏季连衣裙拍摄建议 ☀️\n\n推荐模版：清新元气风（花墙园林） / 冬日街头温柔松弛感\n\n核心提示词：\n• natural fresh beauty, young asian woman\n• garden wall, blooming flowers, bright sunlight\n• 8k resolution, photorealistic, raw photo quality\n\n在模版库点击即可自动填入！';
    if(q.includes('模型')||q.includes('gemini'))return 'Gemini 模型推荐：\n\n🖼 图像生成：Gemini 2.5 Flash Image / Imagen 4 Ultra\n🎬 视频生成：Veo 3.1 / Veo 3.0\n💬 对话分析：Gemini 2.5 Pro ⭐\n\n在每个页面顶部的「API 设置」中选择对应模型即可！';
    return '明白你的需求！基于服装电商特点建议：\n\n1. 产品清晰度 — 确保服装细节可见\n2. 模特与服装协调 — 选合适背景\n3. 场景匹配品牌调性 — 高端品牌用极简风\n\n有更具体的问题告诉我！';
  }
}

/* ============================================================
   PAGE 8: IMAGE DEWATERMARK
   ============================================================ */
function renderImageDewatermark(root){
  root.innerHTML=H('🗑','图片去水印','AI 智能识别并去除图片中的水印')+`
<div class="page-body">
<div class="left-panel">
${makeModelSel()}
${UZ('dw-img','image/*','上传含水印的图片')}
<div class="section-card"><div class="section-card-title">⚙️ 去水印设置</div>
${FB('水印类型','<select class="form-select"><option>自动识别</option><option>文字水印</option><option>图案水印</option><option>半透明水印</option><option>角落水印</option></select>')}
${FB('修复强度','<input type="range" min="0" max="100" value="80" style="width:100%;accent-color:var(--accent-gold)">')}
<div class="toggle-row" style="margin:8px 0"><div><div class="toggle-label">去除后 AI 超清增强</div><div class="toggle-desc">自动提升分辨率</div></div><div class="toggle-switch on"></div></div>
<div class="toggle-row"><div><div class="toggle-label">批量模式</div><div class="toggle-desc">可上传多张同时处理</div></div><div class="toggle-switch"></div></div>
${FB('保存位置',SP('/outputs/dewatermark/'))}
</div>
<button class="btn btn-primary" id="dw-btn">✦ 去除水印</button>
</div>
<div class="right-panel"><div id="result-area" class="result-placeholder"><div class="placeholder-icon">🗑</div><div class="placeholder-text">处理结果将在此处显示</div></div></div>
</div>`;
  bindEvts();
  document.getElementById('dw-btn').addEventListener('click',()=>{simGen(1,()=>{document.getElementById('result-area').innerHTML='<div style="color:var(--accent-green);font-size:13px;margin-bottom:14px">✅ 水印已成功去除</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:14px"><div class="section-card" style="padding:0;overflow:hidden"><div style="padding:8px;font-size:11px;color:var(--text-muted);background:var(--bg-hover)">处理前</div><div style="aspect-ratio:1;background:#2a2020;display:flex;align-items:center;justify-content:center;font-size:20px;color:rgba(255,255,255,0.2)">🖼 WATERMARK</div></div><div class="section-card" style="padding:0;overflow:hidden"><div style="padding:8px;font-size:11px;color:var(--accent-green);background:var(--bg-hover)">处理后 ✓</div><div style="aspect-ratio:1;background:#1a2a20;display:flex;align-items:center;justify-content:center;font-size:24px">🖼</div></div></div><button class="btn btn-secondary" style="margin-top:12px;width:100%">⬇ 下载处理后图片</button>';});});
}

/* ============================================================
   PAGE 9: VIDEO DEWATERMARK
   ============================================================ */
function renderVideoDewatermark(root){
  root.innerHTML=H('✂️','视频去水印','AI 智能识别并去除视频中的水印、台标、字幕等')+`
<div class="page-body">
<div class="left-panel">
${makeModelSel()}
${UZ('vdw','video/*','上传含水印的视频')}
<div class="section-card"><div class="section-card-title">⚙️ 去水印设置</div>
${FB('水印类型','<select class="form-select"><option>全自动检测</option><option>固定位置水印</option><option>动态水印</option><option>台标 Logo</option><option>字幕文字</option></select>')}
${FB('输出格式','<select class="form-select"><option>MP4 H.264</option><option>MP4 H.265</option><option>MOV</option><option>保持原格式</option></select>')}
${FB('保存位置',SP('/outputs/video-dw/'))}
</div>
<button class="btn btn-primary" id="vdw-btn">✦ 去除视频水印</button>
</div>
<div class="right-panel"><div id="result-area" class="result-placeholder"><div class="placeholder-icon">✂️</div><div class="placeholder-text">处理结果将在此处显示</div></div></div>
</div>`;
  bindEvts();
  document.getElementById('vdw-btn').addEventListener('click',()=>{simGen(1,()=>{document.getElementById('result-area').innerHTML='<div style="color:var(--accent-green);font-size:13px;margin-bottom:14px">✅ 视频水印去除完成</div><div class="section-card" style="padding:0;overflow:hidden;max-width:300px"><div style="aspect-ratio:16/9;background:#1a2028;display:flex;align-items:center;justify-content:center;font-size:48px">🎬</div><div style="padding:10px;display:flex;gap:8px"><button class="btn btn-secondary btn-sm" style="flex:1">⬇ 下载</button><button class="btn btn-secondary btn-sm">▶ 预览</button></div></div>';});});
}

/* ============================================================
   PAGE 10: BATCH GEN
   ============================================================ */
function renderBatchGen(root){
  const jobs=[
    {name:'春季连衣裙主图',type:'图片',count:9,status:'done',time:'2min 14s'},
    {name:'男装西装系列',type:'图片',count:6,status:'done',time:'1min 58s'},
    {name:'夏款T恤动态视频',type:'视频',count:3,status:'running',time:'--'},
    {name:'外套详情页',type:'图片',count:12,status:'pending',time:'--'},
  ];
  const statusMap={done:'✅ 完成',running:'⏳ 进行中',pending:'🕐 待处理',failed:'❌ 失败'};
  root.innerHTML=H('⚡','批量生成','批量导入服装图片，一键生成所有模特展示图')+`
<div class="page-body">
<div class="left-panel">
<div class="section-card"><div class="section-card-title">创建批量任务</div>
${FB('任务名称','<input class="form-input" placeholder="输入任务名称…"/>')}
${FB('批量上传图片','<div class="upload-zone"><input type="file" accept="image/*" multiple/><div class="upload-icon">📂</div><div class="upload-title">批量上传服装图片</div><div class="upload-hint">支持多选，最多100张</div></div>')}
${FB('生成类型','<select class="form-select"><option>图片生成</option><option>视频生成</option></select>')}
${FB('提示词模版','<select class="form-select"><option>女装 — INS风玄关对镜自拍</option><option>女装 — 暖光卧室他拍</option><option>女装 — 明亮街景KPop风</option><option>女装 — 清新元气风</option><option>男装 — 电商白底幽灵图</option><option>男装 — 暖光室内对镜自拍（戴口罩）</option><option>男装 — 机场出行街拍</option><option>男装 — 日照金山旅拍</option><option>自定义模版</option></select>')}
${FB('图片比例',makeRatioSel(state.aspectRatio))}
${FB('每图生成数',makeCtr('batch-count',3,1,9,'张'))}
${FB('保存位置',SP('/outputs/batch/'))}
</div>
<button class="btn btn-primary">⚡ 加入队列</button>
</div>
<div class="right-panel">
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
<div style="font-size:14px;font-weight:500">任务队列</div>
<button class="btn btn-secondary btn-sm">清空已完成</button>
</div>
<div style="overflow:auto;border-radius:var(--radius-md);border:1px solid var(--border)">
<table class="batch-table"><thead><tr><th>任务名称</th><th>类型</th><th>数量</th><th>状态</th><th>耗时</th><th>操作</th></tr></thead>
<tbody>${jobs.map(j=>`<tr><td style="color:var(--text-primary)">${j.name}</td><td style="color:var(--text-muted)">${j.type}</td><td>${j.count}张</td><td><span class="status-badge status-${j.status}">${statusMap[j.status]}</span></td><td style="color:var(--text-muted);font-size:12px">${j.time}</td><td>${j.status==='done'?'<button class="btn btn-ghost btn-sm">查看</button>':''}${j.status==='running'?'<button class="btn btn-ghost btn-sm">暂停</button>':''}<button class="btn btn-ghost btn-sm">删除</button></td></tr>`).join('')}</tbody>
</table>
</div>
<div class="section-card" style="margin-top:20px"><div class="section-card-title">整体进度</div>
<div style="display:flex;gap:20px;margin-bottom:12px">
<div style="text-align:center"><div style="font-size:24px;font-weight:700;color:var(--accent-green)">2</div><div style="font-size:11px;color:var(--text-muted)">已完成</div></div>
<div style="text-align:center"><div style="font-size:24px;font-weight:700;color:var(--accent-blue)">1</div><div style="font-size:11px;color:var(--text-muted)">进行中</div></div>
<div style="text-align:center"><div style="font-size:24px;font-weight:700;color:var(--text-muted)">1</div><div style="font-size:11px;color:var(--text-muted)">待处理</div></div>
</div>
<div class="progress-bar"><div class="progress-fill" style="width:55%"></div></div>
</div>
</div>
</div>`;
  bindEvts();
}

/* ============================================================
   PAGE 11: INFINITE CANVAS
   ============================================================ */
function renderInfiniteCanvas(root){
  root.innerHTML=H('🗺','无限画布','服装模特工作流设计 — 可视化节点编排')+`
<div style="flex:1;position:relative;overflow:hidden">
<div class="canvas-toolbar">
<button class="canvas-tool active">🖱 选择</button>
<button class="canvas-tool">📝 文本</button>
<button class="canvas-tool">🖼 图片</button>
<button class="canvas-tool">⬛ 卡片</button>
<button class="canvas-tool">➡ 连线</button>
<div style="width:1px;background:var(--border);height:20px;margin:0 4px"></div>
<button class="canvas-tool">➕ 添加节点</button>
<div style="width:1px;background:var(--border);height:20px;margin:0 4px"></div>
<button class="canvas-tool">💾 保存</button>
<button class="canvas-tool">▶ 运行</button>
</div>
<div class="canvas-workspace" id="canvas">
<div class="canvas-grid"></div>
${buildCanvasNodes()}
</div>
</div>`;
  initCanvas();
  document.querySelectorAll('.canvas-tool').forEach(btn=>{btn.addEventListener('click',()=>{document.querySelectorAll('.canvas-tool').forEach(b=>b.classList.remove('active'));btn.classList.add('active');});});
}
function buildCanvasNodes(){
  const nodes=[
    {id:'n1',x:80,y:80,title:'📂 上传服装图',type:'input',w:180,color:'#1a2535'},
    {id:'n2',x:340,y:60,title:'🎨 选择模版',type:'config',w:180,color:'#2a1a35'},
    {id:'n3',x:600,y:80,title:'🖼 图片生成',type:'process',w:180,color:'#1a3525'},
    {id:'n4',x:860,y:60,title:'🔍 质量筛选',type:'filter',w:180,color:'#352a1a'},
    {id:'n5',x:340,y:220,title:'⚙ 参数设置',type:'config',w:180,color:'#2a1a35'},
    {id:'n6',x:600,y:230,title:'🔄 批量处理',type:'process',w:180,color:'#1a3525'},
    {id:'n7',x:860,y:220,title:'💾 输出保存',type:'output',w:180,color:'#1a1a35'},
  ];
  const lines=[['n1','n3',170,120,600,120],['n2','n3',520,100,600,120],['n3','n4',780,120,860,100],['n4','n7',1040,100,860,260],['n5','n6',520,260,600,270],['n6','n7',780,270,860,260]];
  const svg=`<svg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1"><defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="rgba(201,168,76,0.5)"/></marker></defs>${lines.map(([,,x1,y1,x2,y2])=>`<path d="M${x1},${y1} C${(x1+x2)/2},${y1} ${(x1+x2)/2},${y2} ${x2},${y2}" stroke="rgba(201,168,76,0.35)" stroke-width="1.5" fill="none" marker-end="url(#arr)"/>`).join('')}</svg>`;
  return svg+nodes.map(n=>`<div class="canvas-node" id="${n.id}" style="position:absolute;left:${n.x}px;top:${n.y}px;width:${n.w}px;background:${n.color};border:1px solid rgba(255,255,255,0.1);border-radius:var(--radius-md);padding:14px;cursor:move;z-index:2;box-shadow:var(--shadow-card);user-select:none"><div style="font-size:13px;font-weight:600;margin-bottom:8px;color:var(--text-primary)">${n.title}</div><div style="font-size:11px;color:var(--text-muted)">双击编辑节点配置</div><div style="margin-top:8px;display:flex;gap:4px"><div style="width:8px;height:8px;border-radius:50%;background:${n.type==='output'?'var(--accent-green)':n.type==='input'?'var(--accent-blue)':'var(--accent-gold)'}"></div><span style="font-size:10px;color:var(--text-muted)">${n.type}</span></div></div>`).join('');
}
function initCanvas(){
  const canvas=document.getElementById('canvas');if(!canvas)return;
  let pan=false,sx,sy,sl,st;
  canvas.addEventListener('mousedown',e=>{if(e.target===canvas||e.target.classList.contains('canvas-grid')){pan=true;sx=e.pageX;sy=e.pageY;sl=canvas.scrollLeft;st=canvas.scrollTop;}});
  document.addEventListener('mousemove',e=>{if(!pan)return;canvas.scrollLeft=sl-(e.pageX-sx);canvas.scrollTop=st-(e.pageY-sy);});
  document.addEventListener('mouseup',()=>pan=false);
  document.querySelectorAll('.canvas-node').forEach(node=>{
    let drag=false,ox,oy;
    node.addEventListener('mousedown',e=>{e.stopPropagation();drag=true;ox=e.clientX-node.offsetLeft;oy=e.clientY-node.offsetTop;});
    document.addEventListener('mousemove',e=>{if(!drag)return;node.style.left=(e.clientX-ox)+'px';node.style.top=(e.clientY-oy)+'px';});
    document.addEventListener('mouseup',()=>drag=false);
  });
}

/* ============================================================
   PAGE 12: ECOMMERCE DETAIL
   ============================================================ */
function renderEcommerceDetail(root){
  root.innerHTML=H('🛒','电商详情页生成','一键生成完整电商产品详情页，包含主图、细节图、尺码表')+`
<div class="page-body">
<div class="left-panel">
<div class="section-card"><div class="section-card-title">商品信息</div>
${FB('商品名称','<input class="form-input" placeholder="例如：2025春季新款雪纺连衣裙"/>')}
${FB('商品卖点','<textarea class="form-textarea" rows="3" placeholder="核心卖点，每行一条&#10;例如：高级雪纺面料，飘逸舒适&#10;收腰版型，显瘦显高"></textarea>')}
${FB('价格区间','<input class="form-input" placeholder="例如：128-368元"/>')}
${FB('目标人群','<select class="form-select"><option>18-25岁年轻女性</option><option>25-35岁职场女性</option><option>35岁以上成熟女性</option><option>全年龄段</option></select>')}
</div>
<div class="section-card"><div class="section-card-title">图片素材</div>
${UZ('detail-main','image/*','主图（服装平铺/模特图）')}
<div style="margin-top:10px">${UZ('detail-extra','image/*','细节图（领口、版型、面料等，最多8张）')}</div>
</div>
<div class="section-card"><div class="section-card-title">页面设置</div>
${FB('详情页风格','<select class="form-select"><option>轻奢高端风</option><option>简约清新风</option><option>国潮复古风</option><option>少女粉嫩风</option><option>商务极简风</option></select>')}
${FB('平台适配','<select class="form-select"><option>淘宝 / 天猫</option><option>京东</option><option>拼多多</option><option>抖音小店</option><option>通用</option></select>')}
${FB('包含模块','<div style="display:flex;flex-direction:column;gap:6px">'+['主图轮播','产品卖点','细节展示','尺码对照表','模特展示','买家评价区','搭配推荐'].map(m=>`<label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text-secondary);cursor:pointer"><input type="checkbox" checked style="accent-color:var(--accent-gold)"> ${m}</label>`).join('')+'</div>')}
${FB('保存位置',SP('/outputs/ecommerce/'))}
</div>
<button class="btn btn-primary" id="detail-btn">✦ 生成详情页</button>
</div>
<div class="right-panel"><div id="result-area" class="result-placeholder"><div class="placeholder-icon">🛒</div><div class="placeholder-text">电商详情页将在此处预览</div></div></div>
</div>`;
  bindEvts();
  document.getElementById('detail-btn').addEventListener('click',()=>{
    simGen(1,()=>{
      document.getElementById('result-area').innerHTML=`
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
<div style="color:var(--accent-green);font-size:13px">✅ 详情页生成完成</div>
<div style="display:flex;gap:8px"><button class="btn btn-secondary btn-sm">⬇ 下载 HTML</button><button class="btn btn-secondary btn-sm">⬇ 下载图片包</button></div>
</div>
<div style="border:1px solid var(--border);border-radius:var(--radius-md);overflow:hidden;background:#fff">
<div style="padding:8px 12px;background:var(--bg-card);font-size:11px;color:var(--text-muted);display:flex;justify-content:space-between"><span>预览 · 电商详情页</span><span>轻奢高端风 · 淘宝/天猫</span></div>
<div style="overflow-y:auto;max-height:600px">
${[['#f8f5f0',280,'🖼 主图轮播区'],['#fff',180,'✨ 产品卖点区'],['#faf9f7',220,'🔍 细节展示区'],['#fff',160,'📏 尺码对照表'],['#f8f5f0',200,'👗 模特展示区']].map(([bg,h,label])=>`<div style="background:${bg};height:${h}px;display:flex;align-items:center;justify-content:center;border-bottom:1px solid #eee"><div style="font-size:14px;color:#8b7355;opacity:0.5">${label}</div></div>`).join('')}
</div>
</div>`;
    });
  });
}

/* ---- Start ---- */
document.addEventListener('DOMContentLoaded',init);
})();
