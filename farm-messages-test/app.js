(() => {
  'use strict';
  const $=id=>document.getElementById(id), E=window.FSGMessages,A=window.FSGSupplyAgreements,P=window.FSGMessagesPhase,C=window.FSGConversations,X=window.FSGMessageExperience;
  const status=m=>$('status').textContent=m;
  const table='fsg_messages_test';
  const client=window.supabase?.createClient('https://cuioopkcmhvkwwheeikv.supabase.co','sb_publishable_d4l29QfLiltyRpNbC-CQRg_vtq0ZM6q',{auth:{storageKey:'fsg-messages-test-auth'}});
  let user=null,row=null,state=null,openId=null,busy=false,section='inbox',archived=false;
  const months=window.FSGFarmSetup.months;
  months.forEach((m,i)=>$('start-month').add(new Option(m,i)));$('start-month').value='2';
  function node(tag,txt,cls){const n=document.createElement(tag);n.textContent=txt;if(cls)n.className=cls;return n;}
  function button(txt,fn){const n=node('button',txt);n.type='button';n.onclick=fn;return n;}
  function lock(value){busy=value;document.querySelectorAll('main button,main input,main select,#signout').forEach(n=>{if(value){n.dataset.wasDisabled=n.disabled?'1':'0';n.disabled=true;}else if(n.dataset.wasDisabled!==undefined){n.disabled=n.dataset.wasDisabled==='1';delete n.dataset.wasDisabled;}});}
  async function getRow(){const {data,error}=await client.from(table).select('state,version').eq('user_id',user.id).maybeSingle();if(error)throw Error('Could not check private test access. Try again.');if(!data)throw Error('This account has not been authorised for the private test.');return data;}
  async function openAccount(){
    const auth=await client.auth.getUser();if(auth.error||!auth.data?.user)return;
    user=auth.data.user;
    try{row=await getRow();state=row.state;if(state&&P)C.init(state);$('login').hidden=true;$('signout').hidden=false;status('');if(state)render();else await setupScreen();}
    catch(e){status(e.message);await client.auth.signOut({scope:'local'});user=null;}
  }
  async function save(change){
    if(busy||!user||!row)return;
    const draft=state?E.clone(state):null;
    try{
      lock(true);const next=change(draft);if(!next)return;
      const {data,error}=await client.from(table).update({state:next,version:row.version+1}).eq('user_id',user.id).eq('version',row.version).select('state,version').maybeSingle();
      if(error||!data)throw Error('Test progress was not saved. Reload before trying again.');
      row=data;state=row.state;if(P)C.init(state);status('Saved');render();
    }catch(e){status(e.message);}finally{lock(false);}
  }
  async function setupScreen(){
    $('game').hidden=true;$('setup').hidden=false;$('cancel-reset').hidden=!state;
    $('farm-picker').replaceChildren(new Option('Create a new farm',''));
    try{const {data,error}=await client.from('fsg_saved_farms').select('id,name').order('name');if(error)throw error;for(const f of data)$('farm-picker').add(new Option(f.name,f.id));}
    catch{status('Farm list unavailable. You can still create a new farm.');}
  }
  $('login-form').onsubmit=async e=>{e.preventDefault();if(busy)return;if(!client){status('Sign-in could not load. Refresh and try again.');return;}lock(true);try{const {error}=await client.auth.signInWithPassword({email:e.target.email.value.trim(),password:e.target.password.value});if(error)throw Error('Sign-in failed. Use your My Farm credentials.');e.target.reset();await openAccount();}catch(error){status(error.message);}finally{lock(false);}};
  $('signout').onclick=async()=>{if(busy)return;await client.auth.signOut({scope:'local'});location.reload();};
  $('new-game').onsubmit=async e=>{
    e.preventDefault();if(busy)return;
    const month=Number($('start-month').value),year=Number($('start-year').value),id=$('farm-picker').value;
    if(!Number.isInteger(year)||year<1||year>9999||!Number.isInteger(month)||month<0||month>11)return;
    if(state&&!confirm('Restart only this private messaging test? Farm Events and My Farm are untouched.'))return;
    if(state&&P){openId=null;section='inbox';archived=false;await save(s=>P.restart(s,month,year));return;}
    let farm=null;lock(true);
    try{if(id){const {data,error}=await client.from('fsg_saved_farms').select('name,setup').eq('id',id).maybeSingle();if(error||!data)throw Error('Could not copy that farm.');farm=data;}}
    catch(error){status(error.message);lock(false);return;}lock(false);
    openId=null;section='inbox';archived=false;await save(()=>E.create(farm,month,year,{playerName:$('player-name').value,farmhandName:$('farmhand-name').value,newFarm:!id,farmName:$('new-farm-name').value.trim().slice(0,60)}));
  };
  $('settings').onclick=async()=>{if(busy)return;$('name-settings').hidden=false;$('edit-player').value=state.playerName||'';$('edit-farmhand').value=state.farmhandName||'';$('delivery-mode').value=X.prefs(state).mode;$('delivery-frequency').value=X.prefs(state).frequency;$('refresh-farm').replaceChildren(new Option('Keep current settings',''));try{const {data,error}=await client.from('fsg_saved_farms').select('id,name').order('name');if(error)throw error;for(const f of data)$('refresh-farm').add(new Option(f.name,f.id));}catch{status('Saved farm list unavailable. You can still change names.');}};
  $('cancel-settings').onclick=()=>{$('name-settings').hidden=true;};
  $('settings-form').onsubmit=async e=>{e.preventDefault();if(busy)return;let farm=null;const id=$('refresh-farm').value;lock(true);try{if(id){const {data,error}=await client.from('fsg_saved_farms').select('name,setup').eq('id',id).maybeSingle();if(error||!data)throw Error('Could not copy farm settings.');farm=data;}}catch(error){status(error.message);lock(false);return;}lock(false);await save(s=>X.settings(E.configure(s,{playerName:$('edit-player').value,farmhandName:$('edit-farmhand').value},farm),$('delivery-mode').value,$('delivery-frequency').value,false));$('name-settings').hidden=true;};
  $('cancel-reset').onclick=()=>render();
  $('restart').onclick=()=>setupScreen();
  if(P){
    $('show-records').onclick=()=>{section='records';openId=null;render();};
    $('play-delivery').onclick=()=>save(s=>{const p=X.prefs(s);return X.settings(s,p.mode,p.frequency,!p.playing);});
    $('restore-backup').onclick=()=>{if(confirm('Restore the previous private game?'))save(s=>P.restore(s));};
  }
  $('advance').onclick=()=>{if(!state||busy)return;if(confirm('Advance one in-game month? Unfinished deliveries for this month will be marked missed.')){section='inbox';openId=null;archived=false;save(s=>C.advance(s));}};
  $('show-inbox').onclick=()=>{section='inbox';openId=null;render();};$('back').onclick=()=>{openId=null;render();};
  $('active-chats').onclick=()=>{archived=false;openId=null;render();};
  $('archived-chats').onclick=()=>{archived=true;openId=null;render();};
  $('archive-thread').onclick=()=>{const id=openId;save(s=>{if(!E.archive(s,id,!archived))return null;openId=null;return s;});};
  $('contact-search').oninput=()=>render();
  const initials=t=>E.nameOf(state,t).split(' ').map(x=>x[0]).slice(0,2).join('');
  const labelMonth=m=>months[m%12]+' · Year '+(Math.floor(m/12)+1);
  function render(){
    if(!state||!row)return;
    if(P){C.init(state);state.phase.layout='phone';$('game').className='';const p=X.prefs(state);$('delivery-tools').hidden=p.mode!=='random';$('play-delivery').textContent=p.playing?'Pause messages':'Start receiving messages';$('delivery-status').textContent=p.playing?' · '+p.queue.length+' waiting this month':' · Paused';$('records').hidden=section!=='records';if(section!=='records')$('record-editor').hidden=true;$('restore-backup').hidden=!state.phase.backup;window.FSGPhaseUI.render(state,save,t=>{if(t?.id){openId=t.id;section='inbox';archived=false;}});}
    $('setup').hidden=true;$('game').hidden=false;$('farm-name').textContent=state.farmName;$('calendar').textContent=E.date(state);
    $('show-inbox').setAttribute('aria-pressed',String(section==='inbox'));
    $('inbox').hidden=section!=='inbox';$('conversation').hidden=section!=='inbox'||!openId;
    $('active-chats').setAttribute('aria-pressed',String(!archived));$('archived-chats').setAttribute('aria-pressed',String(archived));
    $('unread-count').textContent=String(E.inbox(state).filter(t=>t.unread).length||'');
    $('threads').replaceChildren();const query=$('contact-search').value.trim().toLowerCase();const sorted=E.inbox(state,archived).filter(t=>!query||(E.nameOf(state,t)+' '+t.name+' '+t.topic).toLowerCase().includes(query));
    if(!sorted.length)$('threads').append(node('p',archived?'No archived chats.':'No messages in your inbox.'));
    for(const t of sorted){
      const b=button('',()=>{openId=t.id;if(t.unread)save(s=>{s.threads.find(x=>x.id===t.id).unread=false;return s;});else render();});
      b.className='thread'+(t.unread?' unread':'');const avatar=node('span',P?P.contact(state,t).face||initials(t):initials(t),'avatar'),details=node('span','');
      details.append(node('strong',E.nameOf(state,t)+' · '+t.name),node('small',E.displayText(state,t.messages.at(-1).text)));const meta=node('span','','thread-meta');meta.append(node('small',months[t.messages.at(-1).month%12].slice(0,3)),node('span',t.unread?'●':C.actions(state,t).length?'Reply':'','thread-indicator'));b.append(avatar,details,meta);$('threads').append(b);
    }
    const t=state.threads.find(t=>t.id===openId);
    if(t&&section==='inbox'){
      $('sender').textContent=E.nameOf(state,t);$('sender-avatar').textContent=P?P.contact(state,t).face||initials(t):initials(t);$('topic').textContent=t.name+' · '+t.topic;
      $('archive-thread').hidden=E.options(state,t).length>0;$('archive-thread').textContent=t.archived?'Unarchive':'Archive';
      $('chat').replaceChildren();$('replies').replaceChildren();
      let lastMonth=null;for(const m of t.messages){if(m.month!==lastMonth){$('chat').append(node('div',labelMonth(m.month),'date-chip'));lastMonth=m.month;}const b=node('div',E.displayText(state,m.text),'bubble '+m.from);$('chat').append(b);}
      const options=C.actions(state,t);
      for(const [i,option] of options.entries()){
        if(option.amount){const amount=node('input','');amount.type='number';amount.min='0';amount.step='0.01';amount.placeholder='Actual cost (£), 0 if free';amount.setAttribute('aria-label','Actual collection cost');$('replies').append(amount,button(option.label,()=>{if(amount.value!=='')save(s=>C.apply(s,t.id,i,Number(amount.value))?s:null);}));}
        else $('replies').append(button(option.label,()=>save(s=>{if(!C.apply(s,t.id,i))return null;const updated=s.threads.find(x=>x.id===t.id);if(updated.archived)openId=null;return s;})));
      }
      if(!options.length)$('replies').append(node('p','No reply needed.','muted'));
      $('chat').scrollTop=$('chat').scrollHeight;
    }

  }
  if(typeof setInterval==='function')setInterval(()=>{if(!state||busy||!user)return;const p=X.prefs(state);if(p.mode==='random'&&p.playing&&p.queue.length&&p.nextAt!==null&&Date.now()>=p.nextAt)save(s=>X.tick(s)?s:null);},15000);
  if(client)openAccount();else status('Sign-in unavailable. Check your connection and reload.');
})();
