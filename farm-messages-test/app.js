(() => {
  'use strict';
  const $=id=>document.getElementById(id), E=window.FSGMessages,A=window.FSGSupplyAgreements;
  const status=m=>$('status').textContent=m;
  const table='fsg_messages_test';
  const client=window.supabase?.createClient('https://cuioopkcmhvkwwheeikv.supabase.co','sb_publishable_d4l29QfLiltyRpNbC-CQRg_vtq0ZM6q',{auth:{storageKey:'fsg-messages-test-auth'}});
  let user=null,row=null,state=null,openId=null,busy=false,section='inbox';
  const months=window.FSGFarmSetup.months;
  months.forEach((m,i)=>$('start-month').add(new Option(m,i)));$('start-month').value='2';
  function node(tag,txt,cls){const n=document.createElement(tag);n.textContent=txt;if(cls)n.className=cls;return n;}
  function button(txt,fn){const n=node('button',txt);n.type='button';n.onclick=fn;return n;}
  function lock(value){busy=value;document.querySelectorAll('main button,main input,main select,#signout').forEach(n=>n.disabled=value);}
  async function getRow(){const {data,error}=await client.from(table).select('state,version').eq('user_id',user.id).maybeSingle();if(error)throw Error('Could not check private test access. Try again.');if(!data)throw Error('This account has not been authorised for the private test.');return data;}
  async function openAccount(){
    const auth=await client.auth.getUser();if(auth.error||!auth.data?.user)return;
    user=auth.data.user;
    try{row=await getRow();state=row.state;$('login').hidden=true;$('signout').hidden=false;status('');if(state)render();else await setupScreen();}
    catch(e){status(e.message);await client.auth.signOut({scope:'local'});user=null;}
  }
  async function save(change){
    if(busy||!user||!row)return;
    const draft=state?E.clone(state):null;
    try{
      lock(true);const next=change(draft);if(!next)return;
      const {data,error}=await client.from(table).update({state:next,version:row.version+1}).eq('user_id',user.id).eq('version',row.version).select('state,version').maybeSingle();
      if(error||!data)throw Error('Test progress was not saved. Reload before trying again.');
      row=data;state=row.state;status('Saved');render();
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
    let farm=null;lock(true);
    try{if(id){const {data,error}=await client.from('fsg_saved_farms').select('name,setup').eq('id',id).maybeSingle();if(error||!data)throw Error('Could not copy that farm.');farm=data;}}
    catch(error){status(error.message);lock(false);return;}lock(false);
    openId=null;section='inbox';await save(()=>E.create(farm,month,year));
  };
  $('cancel-reset').onclick=()=>render();
  $('restart').onclick=()=>setupScreen();
  $('advance').onclick=()=>{if(!state||busy)return;if(confirm('Advance one in-game month? Unfinished deliveries for this month will be marked missed.'))save(s=>E.advance(s));};
  $('show-inbox').onclick=()=>{section='inbox';render();};$('show-progress').onclick=()=>{section='progress';render();};$('back').onclick=()=>{openId=null;render();};
  function render(){
    if(!state||!row)return;
    $('setup').hidden=true;$('game').hidden=false;$('farm-name').textContent=state.farmName;$('calendar').textContent=E.date(state);
    $('show-inbox').setAttribute('aria-pressed',String(section==='inbox'));$('show-progress').setAttribute('aria-pressed',String(section==='progress'));
    $('progress').hidden=section!=='progress';$('inbox').hidden=section!=='inbox';$('conversation').hidden=section!=='inbox'||!openId;
    $('threads').replaceChildren();const sorted=[...state.threads].reverse();
    if(!sorted.length)$('threads').append(node('p','No new messages this month.'));
    for(const t of sorted){
      const b=button('',()=>{openId=t.id;if(t.unread)save(s=>{s.threads.find(x=>x.id===t.id).unread=false;return s;});else render();});
      b.className='thread'+(t.unread?' unread':'');const avatar=node('span',t.farmer.split(' ').map(x=>x[0]).slice(0,2).join(''),'avatar'),details=node('span','');
      details.append(node('strong',t.farmer+' · '+t.name),node('small',t.topic+' — '+t.messages.at(-1).text));b.append(avatar,details);$('threads').append(b);
    }
    const t=state.threads.find(t=>t.id===openId);
    if(t&&section==='inbox'){
      $('sender').textContent=t.farmer+' · '+t.name;$('topic').textContent=t.topic;$('chat').replaceChildren();$('replies').replaceChildren();
      for(const m of t.messages){const b=node('div',m.text,'bubble '+m.from);b.append(node('small',months[m.month%12]+' · Year '+(Math.floor(m.month/12)+1)));$('chat').append(b);}
      for(const [i,option] of E.options(state,t).entries())$('replies').append(button(option,()=>save(s=>E.reply(s,t.id,i)?s:null)));
      if(!E.options(state,t).length)$('replies').append(node('p','No reply needed.'));
    }
    $('tasks').replaceChildren();for(const task of state.tasks){
      const div=node('div','','task');div.append(node('strong',task.goods),node('p',task.farm+' · '+task.point+' · '+task.status+(task.bonus?' · £'+task.bonus+' bonus':'')));
      if(task.status==='due')div.append(button('Record completed',()=>save(s=>E.completeTask(s,task.id)?s:null)));
      if(task.status==='delivered'&&task.bonus&&!task.paid)div.append(button('Record bonus paid',()=>save(s=>E.payTask(s,task.id)?s:null)));
      if(task.paid)div.append(node('p','Bonus recorded.'));$('tasks').append(div);
    }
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
