(() => {
  const id = 'chatbatch-extension-panel';
  if (document.getElementById(id)) return;
  const host = document.createElement('div');
  host.id = id;
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
  <style>
    :host {all:initial;position:fixed;right:16px;top:65px;z-index:2147483647;width:min(375px,94vw);color-scheme:light dark;pointer-events:auto}
    section {display:flex;flex-direction:column;gap:12px;padding:18px;background:light-dark(white,#212325);color:light-dark(#212325,#fafafa);font:14px/1.5 system-ui,sans-serif;border:1px solid #8885;border-radius:18px;box-shadow:0 12px 55px #0003;max-height:calc(100dvh - 130px);overflow:auto}
    header,footer,nav,label {display:flex;align-items:center;gap:8px}
    strong,output {flex:1}
    strong {font-size:17px}
    button,input {font:inherit;color:inherit;accent-color:#00846f}
    button {border:none;background:#8882;border-radius:9px;padding:7px 12px;cursor:pointer}
    button:hover,label:hover {background:#8883}
    button:disabled {opacity:.45;cursor:default}
    input[type=search] {padding:9px;border-radius:9px;background:transparent;border:1px solid #8887}
    input[type=checkbox] {width:17px;height:17px;flex:none}
    main {overflow:auto;min-height:50px;max-height:48vh;overflow-wrap:anywhere}
    label {cursor:pointer;padding:8px 4px;border-radius:7px}
    label:has(:checked) {background:#009e8420}
    small {opacity:.8;font-size:13px}
    output {overflow-wrap:anywhere}
    #go {background:#c33240;color:white}
    #files {display:flex;gap:5px;align-items:center}
    #files button {flex:1}
    #keep[aria-pressed=true] {background:#007461;color:white}
    #removeFiles[aria-pressed=true] {background:#b42332;color:white}
    #files button:disabled {opacity:1;cursor:default}
    [hidden] {display:none!important}
  </style>
  <section aria-label="批量清理对话">
    <header><strong>批量清理 · 1.3</strong><button id="reload">刷新列表</button><button id="close" aria-label="关闭">✕</button></header>
    <div id="files" role="group" aria-label="自动处理文件">关联文件
      <button id="keep" aria-pressed="true">保留文件</button>
      <button id="removeFiles" aria-pressed="false">删除文件</button>
    </div>
    <small id="hint">仅列出侧栏已加载的对话。向下滚动侧栏后可刷新列表。</small>
    <input type="search" placeholder="按标题筛选" aria-label="按标题筛选">
    <nav><button id="all">全选筛选结果</button><button id="clear">全部取消</button><button id="probe">测试菜单</button></nav>
    <main></main>
    <footer><output></output><button id="back" hidden>返回</button><button id="go">核对所选</button><button id="stop" hidden>停止</button></footer>
  </section>`;
  document.body.append(host);
  const $ = s => root.querySelector(s);
  const find = (el,s) => [...el.querySelectorAll(s)];
  const norm = s => s.replace(/\s+/g,' ').trim();
  const visible = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const say = s => $('output').textContent = s;
  const selected = new Map();
  let rows, reviewing = false, stopped = false;
  let removeFiles=false;
  function setFiles(value) {
    removeFiles=value;
    $('#keep').setAttribute('aria-pressed',String(!value));
    $('#removeFiles').setAttribute('aria-pressed',String(value));
  }
  $('#keep').onclick=()=>{if(!reviewing) setFiles(false);};
  $('#removeFiles').onclick=e=>{
    if(!reviewing && (!globalThis.chrome?.runtime?.id || e.isTrusted)) setFiles(true);
  };
  const hint = $('#hint').textContent;
  function scan() {
    const map = new Map();
    for (const a of find(document,'nav a[href],aside a[href],#history a[href],#stage-slideover-sidebar a[href]')) {
      if (a.origin !== location.origin || !visible(a) ||
          !/^\/(?:g\/[^/]+\/)?c\/[\w-]+\/?$/.test(a.pathname)) continue;
      const key = a.pathname.split('/c/')[1].replace(/\/$/,'');
      const title = norm(a.querySelector('.truncate,[dir="auto"]')?.textContent || a.innerText);
      if (title) map.set(key,{key,title,a});
    }
    return map;
  }
  const filtered = () => [...rows.values()].filter(r => r.title.toLowerCase().includes($('input').value.trim().toLowerCase()));
  function count() {
    say('已选 ' + selected.size + ' / ' + rows.size);
    $('#go').disabled = !selected.size;
  }
  function draw() {
    const list = $('main');
    list.replaceChildren();
    for (const {key,title} of reviewing ? selected.values() : filtered()) {
      const label = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = selected.has(key);
      box.disabled = reviewing;
      box.onchange = () => {
        if (box.checked) selected.set(key,{key,title});
        else selected.delete(key);
        count();
      };
      label.append(box,document.createTextNode(title));
      list.append(label);
    }
    if (!list.childElementCount) list.textContent = rows.size ? '没有匹配的标题' : '请展开 ChatGPT 左侧历史记录，再点击刷新列表。';
    for (const s of ['input[type=search]','nav','#reload']) $(s).hidden = reviewing;
    $('#back').hidden = !reviewing;
    $('#keep').disabled=$('#removeFiles').disabled=reviewing;
    $('#hint').textContent = reviewing ? (removeFiles ? '将同时删除所选对话及网页提示的关联文件。' : '将删除所选对话并保留关联文件。')+'删除无法恢复。选项不明确时会暂停。' : hint;
    $('#go').textContent = reviewing ? '确认删除 ' + selected.size + ' 条'+(removeFiles?'及文件':'') : '核对所选';
    count();
  }
  function refresh() {
    rows = scan();
    for (const [key,r] of selected) if (rows.get(key)?.title !== r.title) selected.delete(key);
    draw();
  }
  $('#close').onclick = () => host.remove();
  $('#reload').onclick = refresh;
  $('input').oninput = draw;
  $('#all').onclick = () => { for (const {key,title} of filtered()) selected.set(key,{key,title}); draw(); };
  $('#clear').onclick = () => { selected.clear(); draw(); };
  $('#back').onclick = () => { reviewing = false; draw(); };
  $('#stop').onclick = () => { stopped = true; say('正在停止，已提交的操作无法撤回'); };
  const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
  function check(ok,msg) { if (!ok) throw Error(msg); }
  function active() { check(!stopped && host.isConnected && !document.hidden,'已停止'); }
  async function wait(fn,msg) {
    for (let i=0;i<65;i++) {
      active();
      const result = fn();
      if (result) return result;
      await pause(100);
    }
    throw Error(msg);
  }
  const only = arr => arr.length === 1 && arr[0];
  const shown = s => find(document,s).filter(visible);
  const dialogs = '[role=dialog],[role=alertdialog],dialog[open]';
  const isDelete = e => /^(delete( chat| conversation)?|删除(聊天|对话)?|刪除(聊天|對話)?)$/i.test(norm(e.innerText));
  const fileWords = /\bfiles?\b|文件|檔案|附件|attachments?/i;
  const deleteFiles = /(?:also )?delete\b[^.!?]{0,90}\b(?:files?|attachments?)\b|(?:删除|刪除|移除)[^。！？]{0,70}(?:文件|檔案|附件)/i;
  const keepFiles = /^(?:keep (?:my |the |all )?files|(?:only )?delete (?:the )?(?:chat|conversation) only|delete (?:chat|conversation) without deleting files|(?:仅|只|僅)(?:删除|刪除)(?:聊天|对话|對話)|保留(?:所有|我的)?(?:文件|檔案|附件))$/i;
  const buttonsIn = d => find(d,'button,[role=button]').filter(visible);
  const keepButton = d => only(buttonsIn(d).filter(b => keepFiles.test(norm(b.innerText))));
  const eraseFiles = /^(?:delete (?:the )?files|delete (?:chat|conversation) and files|(?:同时|一并|同時|一併)?(?:删除|刪除)(?:(?:聊天|对话|對話)(?:和|及|与|與))?(?:文件|檔案|附件))$/i;
  function fileChoice(d) {
    const keep=keepButton(d);
    if (!removeFiles) return keep;
    // Only act on a file-specific choice paired with its keep alternative.
    return keep && only(buttonsIn(d).filter(b=>eraseFiles.test(norm(b.innerText))));
  }
  function fileOption(dialog) {
    const boxes = find(dialog,'input[type=checkbox],[role=checkbox],[role=switch]').filter(e =>
      e.getAttribute('aria-hidden')!=='true' && (visible(e) || e.type==='checkbox' && !e.closest('[role=checkbox],[role=switch]')));
    if (!boxes.length) {
      check(!fileWords.test(dialog.innerText),'无法确认文件选项');
      return;
    }
    const box = only(boxes);
    const label = box && norm(box.labels?.[0]?.innerText || box.closest('label')?.innerText ||
      box.getAttribute('aria-label') || (box.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>document.getElementById(id)?.innerText).join(' ').trim() ||
      box.parentElement?.innerText || '');
    check(label && !/keep|do not|don't|保留|不删|不刪/i.test(label) && deleteFiles.test(label),'无法识别确认选项');
    if (box.matches('input')) {
      check(!box.indeterminate,'文件选项状态不明');
      return box.checked!==removeFiles && box;
    }
    check(['true','false'].includes(box.getAttribute('aria-checked')),'文件选项状态不明');
    return (box.getAttribute('aria-checked') === 'true')!==removeFiles && box;
  }
  function menuButton(a) {
    // Never search across adjacent conversation rows.
    for (let el=a, depth=0; el && depth<6; depth++, el=el.parentElement) {
      if (el.matches('nav,aside,body,#history') ||
          (el!==a && only(find(el,'a[href*="/c/"]'))!==a)) break;
      const controls = find(el,'button,[role=button],[aria-haspopup],[data-testid*="options"],[data-state][tabindex]');
      const named = controls.filter(e => /options|more actions|more menu|ellipsis|更多|选项|選項|操作菜单|操作選單/i.test(
        [e.dataset.testid,e.getAttribute('aria-label'),e.title].join(' ')) || /^(⋯|…|\.\.\.)$/.test(e.textContent.trim()));
      const matches = named.length ? named : controls.filter(e=>e.matches('[aria-haspopup=menu],[aria-haspopup=true]'));
      if (matches.length) return only(matches);
    }
  }
  async function openMenu({key,title}) {
    active();
    check(!shown(dialogs+', [role=menu]').length,'请先关闭其他弹窗或菜单');
    const row = scan().get(key);
    check(row?.title === title,'侧栏内容已变化，请刷新');
    const current = () => {
      active();
      const fresh = scan().get(key);
      check(fresh?.title===title,'对话已变化');
      return fresh.a;
    };
    const a = row.a;
    a.scrollIntoView({block:'center',behavior:'instant'});
    a.focus({preventScroll:true});
    const rect=a.getBoundingClientRect();
    const pos={clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2,bubbles:true,cancelable:true,pointerType:'mouse'};
    for (const type of ['pointerover','pointerenter','mouseover','mouseenter','pointermove','mousemove']) {
      const EventType=type.startsWith('pointer') ? PointerEvent : MouseEvent;
      a.dispatchEvent(new EventType(type,pos));
    }
    await pause(120);
    const opened = () => only(shown('[role=menu]'));
    let trigger=menuButton(current());
    if (!trigger) {
      current().dispatchEvent(new MouseEvent('contextmenu',{...pos,button:2}));
      await pause(350);
      if (!opened()) {
        const target=current();
        const prior=target.style.outline;
        target.style.outline='3px solid #00a884';
        say('请把鼠标移到左侧绿框对话上，无需点击');
        try {
          trigger=await wait(()=>{
            check(!opened(),'出现其他菜单，已停止');
            return menuButton(current());
          },'未检测到菜单，请确认侧栏已展开并将鼠标移到绿框内');
        } finally { target.style.outline=prior; }
      }
    }
    if (trigger && !opened()) {
      check(menuButton(current())===trigger,'菜单所在行已变化');
      trigger.dispatchEvent(new PointerEvent('pointerdown',{...pos,button:0,buttons:1,isPrimary:true}));
      trigger.dispatchEvent(new PointerEvent('pointerup',{...pos,button:0,isPrimary:true}));
      await pause(180);
      active();
      if (!opened() && trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
    }
    const menu = await wait(opened,'已找到按钮，但菜单未打开');
    const owns = trigger?.getAttribute('aria-controls');
    check(!owns || owns === menu.id,'菜单来源不明');
    const item = only(find(menu,'[role=menuitem],button').filter(e=>visible(e) && isDelete(e)));
    check(item,'未找到唯一的删除菜单项');
    current();
    return item;
  }
  $('#probe').onclick = async () => {
    const row = selected.values().next().value || filtered()[0];
    if (!row) return say('请先展开侧栏并刷新列表');
    const buttons=find(root,'button');
    buttons.forEach(b=>b.disabled=true);
    stopped=false;
    say('正在测试菜单，不会删除');
    try {
      await openMenu(row);
      say('已识别删除选项，未执行。按 Esc 关闭菜单');
    } catch(err) { say(err.message); }
    finally { buttons.forEach(b=>b.disabled=false); $('#go').disabled=!selected.size; }
  };
  // A file prompt can replace the first dialog, even after the row disappears.
  async function settle(key, original, manualReason, answered=false) {
    let stable=0, idle=0, requested=manualReason;
    for (let tick=0;tick<1200;tick++) {
      active();
      const open=shown(dialogs);
      const d=only(open);
      if (open.length) {
        stable=0;
        if (d && fileWords.test(d.innerText) && !requested && !answered) {
          const choice=fileChoice(d);
          if (choice && !choice.disabled && choice.getAttribute('aria-disabled')!=='true') {
            answered=true;
            choice.click();
            await pause(200);
            continue;
          }
        }
        if (tick>12 && !requested && (d!==original || fileWords.test(d?.innerText||''))) requested='请核对文件弹窗';
        if (requested) say(requested+'。请手动选择「'+(removeFiles?'删除文件':'保留文件')+'」并确认，移除后自动继续。');
      } else {
        const now=scan();
        if (!now.has(key) && (now.size || rows.size===1) && !shown('[role=menu]').length) {
          if (++stable>=9) return;
        } else {
          stable=0;
          check(++idle<(requested?45:180),'未确认移除或已取消，批次停止');
        }
      }
      await pause(100);
    }
    throw Error('等待确认超时，批次停止');
  }
  async function removeOne(row) {
    const {key,title}=row;
    const item=await openMenu(row);
    active();
    item.click();
    const dialog = await wait(() => only(shown(dialogs)),'未找到删除确认框');
    const verify = () => {
      active();
      const body = norm(dialog.innerText);
      check(only(shown(dialogs)) === dialog && /delete|删除|刪除/i.test(body) &&
        (find(dialog,'strong,b,span,[dir=auto]').some(e => visible(e) && norm(e.innerText) === title) ||
        [['“','”'],['「','」'],['"','"']].some(([left,right]) => body.includes(left+title+right))),
        '无法核对待删除标题');
    };
    await pause(350);
    verify();
    let confirm=fileChoice(dialog);
    if (!confirm) {
      try {
        const option = fileOption(dialog);
        if (option) {
          option.click();
          await pause(300);
          await wait(()=>{verify(); return !fileOption(dialog);},'文件选项未生效');
        }
        verify();
        check(!fileOption(dialog),'文件选项未生效');
      } catch (err) {
        verify();
        return settle(key,dialog,err.message);
      }
      confirm=only(buttonsIn(dialog).filter(isDelete));
    }
    verify();
    if (!confirm || confirm.disabled || confirm.getAttribute('aria-disabled')==='true')
      return settle(key,dialog,'无法识别确认按钮');
    const directChoice=confirm===fileChoice(dialog);
    confirm.click();
    await settle(key,dialog,undefined,directChoice);
  }
  $('#go').onclick = async event => {
    if (globalThis.chrome?.runtime?.id && !event.isTrusted) return;
    if (!reviewing) { reviewing = true; draw(); $('main').scrollTop = 0; return; }
    stopped = false;
    $('#close').disabled = $('#go').hidden = $('#back').hidden = true;
    $('#stop').hidden = false;
    let done = 0, status = '完成';
    const batch = [...selected.values()];
    try {
      for (const row of batch) {
        say('处理中 ' + (done+1) + ' / ' + batch.length);
        await removeOne(row);
        selected.delete(row.key);
        rows.delete(row.key);
        done++;
      }
    } catch (err) { status = err.message; }
    reviewing = false;
    setFiles(false);
    $('#close').disabled = $('#go').hidden = false;
    $('#stop').hidden = true;
    refresh();
    say(status + ' · 已观察到移除 ' + done + '/' + batch.length);
  };
  refresh();
})();
