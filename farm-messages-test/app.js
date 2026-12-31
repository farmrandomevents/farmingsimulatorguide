(() => {
  'use strict';
  const $=id=>document.getElementById(id), E=window.FSGMessages,A=window.FSGSupplyAgreements,P=window.FSGMessagesPhase;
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
    try{row=await getRow();state=row.state;if(state&&P)P.init(state);$('login').hidden=true;$('signout').hidden=false;status('');if(state)render();else await setupScreen();}
    catch(e){status(e.message);await client.auth.signOut({scope:'local'});user=null;}
  }
  async function save(change){
    if(busy||!user||!row)return;
    const draft=state?E.clone(state):null;
    try{
      lock(true);const next=change(draft);if(!next)return;
      const {data,error}=await client.from(table).update({state:next,version:row.version+1}).eq('user_id',user.id).eq('version',row.version).select('state,version').maybeSingle();
      if(error||!data)throw Error('Test progress was not saved. Reload before trying again.');
      row=data;state=row.state;if(P)P.init(state);status('Saved');render();
    }catch(e){status(e.message);}finally{lock(false);}
  }
  async function setupScreen(){
    $('game').hidden=true;$('setup').hidden=false;$('cancel-reset').hidden=!state;
    $('farm-picker').replaceChildren(new Option('Sample neighbours',''));
    try{const {data,error}=await client.from('fsg_saved_farms').select('id,name').order('name');if(error)throw error;for(const f of data)$('farm-picker').add(new Option(f.name,f.id));if(data.length)$('farm-picker').value=data[0].id;}
    catch{status('Farm list unavailable. You can still use sample neighbours.');}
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
    openId=null;section='inbox';archived=false;await save(()=>E.create(farm,month,year,{playerName:$('player-name').value,farmhandName:$('farmhand-name').value}));
  };
  $('settings').onclick=async()=>{if(busy)return;$('name-settings').hidden=false;$('edit-player').value=state.playerName||'';$('edit-farmhand').value=state.farmhandName||'';$('refresh-farm').replaceChildren(new Option('Keep current settings',''));try{const {data,error}=await client.from('fsg_saved_farms').select('id,name').order('name');if(error)throw error;for(const f of data)$('refresh-farm').add(new Option(f.name,f.id));}catch{status('Saved farm list unavailable. You can still change names.');}};
  $('cancel-settings').onclick=()=>{$('name-settings').hidden=true;};
  $('settings-form').onsubmit=async e=>{e.preventDefault();if(busy)return;let farm=null;const id=$('refresh-farm').value;lock(true);try{if(id){const {data,error}=await client.from('fsg_saved_farms').select('name,setup').eq('id',id).maybeSingle();if(error||!data)throw Error('Could not copy farm settings.');farm=data;}}catch(error){status(error.message);lock(false);return;}lock(false);await save(s=>E.configure(s,{playerName:$('edit-player').value,farmhandName:$('edit-farmhand').value},farm));$('name-settings').hidden=true;};
  $('cancel-reset').onclick=()=>render();
  $('restart').onclick=()=>setupScreen();
  if(P){
    $('show-records').onclick=()=>{section='records';openId=null;render();};
    $('choose-phone').onclick=()=>save(s=>{s.phase.layout='phone';return s;});
    $('choose-office').onclick=()=>save(s=>{s.phase.layout='office';return s;});
    $('restore-backup').onclick=()=>{if(confirm('Restore the previous private game?'))save(s=>P.restore(s));};
  }
  $('advance').onclick=()=>{if(!state||busy)return;if(confirm('Advance one in-game month? Unfinished deliveries for this month will be marked missed.')){section='inbox';openId=null;archived=false;save(s=>E.advance(s));}};
  $('show-inbox').onclick=()=>{section='inbox';openId=null;render();};$('show-progress').onclick=()=>{section='progress';render();};$('back').onclick=()=>{openId=null;render();};
  $('active-chats').onclick=()=>{archived=false;openId=null;render();};
  $('archived-chats').onclick=()=>{archived=true;openId=null;render();};
  $('archive-thread').onclick=()=>{const id=openId;save(s=>{if(!E.archive(s,id,!archived))return null;openId=null;return s;});};
  const initials=t=>E.nameOf(state,t).split(' ').map(x=>x[0]).slice(0,2).join('');
  const labelMonth=m=>months[m%12]+' · Year '+(Math.floor(m/12)+1);
  function render(){
    if(!state||!row)return;
    if(P){P.init(state);$('game').className=state.phase.layout==='office'?'office':'';$('choose-phone').setAttribute('aria-pressed',String(state.phase.layout!=='office'));$('choose-office').setAttribute('aria-pressed',String(state.phase.layout==='office'));$('records').hidden=section!=='records';$('restore-backup').hidden=!state.phase.backup;window.FSGPhaseUI.render(state,save,t=>{if(t?.id){openId=t.id;section='inbox';archived=false;}});}
    $('setup').hidden=true;$('game').hidden=false;$('farm-name').textContent=state.farmName;$('calendar').textContent=E.date(state);
    $('show-inbox').setAttribute('aria-pressed',String(section==='inbox'));$('show-progress').setAttribute('aria-pressed',String(section==='progress'));
    $('progress').hidden=section!=='progress';$('inbox').hidden=section!=='inbox';$('conversation').hidden=section!=='inbox'||!openId;
    $('active-chats').setAttribute('aria-pressed',String(!archived));$('archived-chats').setAttribute('aria-pressed',String(archived));
    $('unread-count').textContent=String(E.inbox(state).filter(t=>t.unread).length||'');
    $('threads').replaceChildren();const sorted=E.inbox(state,archived);
    if(!sorted.length)$('threads').append(node('p',archived?'No archived chats.':'No messages in your inbox.'));
    for(const t of sorted){
      const b=button('',()=>{openId=t.id;if(t.unread)save(s=>{s.threads.find(x=>x.id===t.id).unread=false;return s;});else render();});
      b.className='thread'+(t.unread?' unread':'');const avatar=node('span',P?P.contact(state,t).face||initials(t):initials(t),'avatar'),details=node('span','');
      details.append(node('strong',E.nameOf(state,t)+' · '+t.name),...(P&&state.phase.layout==='office'?[node('b',t.topic,'mail-subject')]:[]),node('small',E.displayText(state,t.messages.at(-1).text)));const meta=node('span','','thread-meta');meta.append(node('small',months[t.messages.at(-1).month%12].slice(0,3)),node('span',t.unread?'●':E.options(state,t).length?'Reply':'','thread-indicator'));b.append(avatar,details,meta);$('threads').append(b);
    }
    const t=state.threads.find(t=>t.id===openId);
    if(t&&section==='inbox'){
      $('sender').textContent=E.nameOf(state,t);$('sender-avatar').textContent=P?P.contact(state,t).face||initials(t):initials(t);$('topic').textContent=t.name+' · '+t.topic;
      $('archive-thread').hidden=E.options(state,t).length>0;$('archive-thread').textContent=t.archived?'Unarchive':'Archive';
      $('chat').replaceChildren();$('replies').replaceChildren();$('conversation-details').replaceChildren();
      let lastMonth=null;for(const m of t.messages){if(m.month!==lastMonth){$('chat').append(node('div',labelMonth(m.month),'date-chip'));lastMonth=m.month;}const b=node('div',E.displayText(state,m.text),'bubble '+m.from);$('chat').append(b);}
      const offer=t.kind==='supply'&&A.pending(state)?.id===t.offerId?A.pending(state):null;
      if(offer){const details=node('div','','offer-summary');details.append(node('strong','Proposed agreement'),node('p',offer.quantity+' monthly · '+offer.months+' months'),node('small',offer.farm+' · '+offer.point),node('p','£'+offer.bonus.toLocaleString('en-GB')+' per delivery · £'+offer.completion.toLocaleString('en-GB')+' on completion'));$('conversation-details').append(details);}
      if((t.kind==='shared'||t.kind==='phase')&&E.options(state,t).length){const e=t.event,details=node('div','','offer-summary');details.append(node('strong',e.neighbour?'Proposed job':'Farmhand report · simulated'),node('p',e.action.replace(/£[\d,]+/,e.bonus&&t.negotiatedBonus?'£'+t.negotiatedBonus:e.action.match(/£[\d,]+/)?.[0]||'')));if(e.collection)details.append(node('small',e.free?'Use a suitable buying facility; recover actual cost once if charged.':'Use a suitable neighbour buying facility; discount depends on the mod.'));$('conversation-details').append(details);}
      if(t.storyId==='straw'||t.storyId==='slurry')$('conversation-details').append(node('p',t.storyId==='straw'?'Collection: use a suitable neighbour buying facility; pay its actual rate.':'Collection: use a suitable neighbour buying facility. If charged, recover only the actual cost once.','chat-note'));
      const task=state.tasks.find(x=>x.threadId===t.id&&(x.status==='due'||x.status==='borrowed'||x.status==='started'||x.status==='waiting'));if(task){const details=node('div','','offer-summary');details.append(node('strong','In progress'),node('p',task.goods),node('small',task.restriction?'Simulated restriction · follow the stated duration':task.farm+' · '+task.point));if(task.equipmentName)details.append(node('small',task.equipmentName+' · out of service'));if(task.fieldNumber)details.append(node('small','Field '+task.fieldNumber+' · '+(task.fieldCrop||'')));details.append(button('View in progress',()=>{section='progress';render();}));$('conversation-details').append(details);}
      if(t.kind==='supply'&&A.book(state).records.some(a=>a.id===t.offerId))$('conversation-details').append(button('View agreement in progress',()=>{section='progress';render();}));
      for(const [i,option] of E.options(state,t).entries())$('replies').append(button(option,()=>save(s=>{if(!E.reply(s,t.id,i))return null;const updated=s.threads.find(x=>x.id===t.id);updated.unread=false;if(updated.archived)openId=null;return s;})));
      if(!E.options(state,t).length)$('replies').append(node('p','No reply needed.','muted'));
      $('chat').scrollTop=$('chat').scrollHeight;
    }
    $('tasks').replaceChildren();const old=node('details','');old.append(node('summary','Completed and missed work'));for(const task of state.tasks){
      const div=node('div','','task');div.append(node('strong',task.goods),node('p',task.farm+' · '+task.point+' · '+(task.status==='expired'?'Month ended':task.status)+(task.bonus?' · £'+task.bonus+' bonus':'')));
      if(task.afterHarvest&&task.status==='due')div.append(node('small','Complete after the next harvest, before planting.'));if(task.cost&&task.status==='due')div.append(node('small','Record completed only after paying the stated cost in your game.'));if(task.compulsory&&P){if(task.equipmentName)div.append(node('p',task.equipmentName+' · '+(P.active(task)?'Out of service':'Available')));if(task.fieldNumber)div.append(node('p','Field '+task.fieldNumber+' · '+(task.fieldCrop||'')));if(task.status==='due'&&task.costs.length)for(const amount of task.costs)div.append(button('Record payment £'+amount.toLocaleString('en-GB'),()=>{if(confirm('Confirm this amount has been paid in Farming Simulator.'))save(s=>P.payIncident(s,task.id,amount)?s:null);}));if(task.expensePaid!==undefined)div.append(node('p','Paid £'+task.expensePaid.toLocaleString('en-GB')));if(task.status==='waiting'||task.status==='due'&&!task.costs.length)div.append(button(task.restriction?'Confirm stated downtime observed':'Confirm work completed',()=>save(s=>P.finishIncident(s,task.id)?s:null)));}
      else if(task.phaseKind&&P){if(P.active(task)){if(task.steps.length){for(const [i,step] of task.steps.entries()){const b=button((step.done?'Done: ':'Confirm: ')+step.label,()=>save(s=>P.step(s,task.id,i)?s:null));b.disabled=step.done||task.steps.slice(0,i).some(x=>!x.done);div.append(b);}}else{div.append(button('Record completed',()=>save(s=>P.finish(s,s.tasks.find(t=>t.id===task.id))?s:null)));if(task.phaseKind==='contract')div.append(button('No contract available',()=>save(s=>P.release(s,task.id)?s:null)));}}}
      else if(task.status==='due')div.append(button(task.restriction?'Record restriction observed':'Record completed',()=>save(s=>E.completeTask(s,task.id)?s:null)));
      if(task.status==='delivered'&&task.bonus&&!task.paid)div.append(button('Record bonus paid',()=>save(s=>E.payTask(s,task.id)?s:null)));
      if(task.paid)div.append(node('p','Bonus recorded.'));
      if(task.free&&!task.freeSilo&&task.status==='delivered'&&task.reimbursed===undefined){const amount=node('input','');amount.type='number';amount.min='0';amount.step='0.01';amount.placeholder='Actual cost (£), 0 if free';amount.setAttribute('aria-label','Actual collection cost');div.append(amount,button('Record reimbursement',()=>{if(amount.value!==''&&Number(amount.value)>=0)save(s=>E.reimburse(s,task.id,Number(amount.value))?s:null);}));}
      if(task.reimbursed!==undefined)div.append(node('p','Reimbursement recorded: £'+task.reimbursed));
      if(task.status==='waiting'||task.status==='borrowed'||task.status==='started'||task.status==='due'||task.status==='delivered'&&((task.bonus&&!task.paid)||(task.free&&task.reimbursed===undefined)))$('tasks').append(div);else old.append(div);
    }
    if(old.children.length>1)$('tasks').append(old);
    $('agreements').replaceChildren();
    // Existing renderer mutates its provided model. Give it a clone and only
    // persist the clone after a successful action; failed requests never alter live state.
    const agreementDraft=E.clone(state), renderedVersion=row.version;
    const saveAgreement=()=>save(()=>row.version===renderedVersion?agreementDraft:null);
    A.renderProgress(agreementDraft,$('agreements'),saveAgreement,n=>'£'+n.toLocaleString('en-GB'));
    const history=node('details','');history.append(node('summary','Agreement history'));const historyBody=node('div','');history.append(historyBody);A.renderProgress(agreementDraft,historyBody,saveAgreement,n=>'£'+n.toLocaleString('en-GB'),true);if(historyBody.children.length)$('agreements').append(history);
    if(!state.tasks.length&&!A.visibleProgress(state).length)$('tasks').append(node('p','No open commitments.'));
  }
  if(client)openAccount();else status('Sign-in unavailable. Check your connection and reload.');
})();
