/* Rythu Seva shared customer account + crop marketplace integration.
 * Requires the Supabase migrations to have been applied and RLS enabled.
 * This file intentionally uses only the publishable browser key.
 */
(() => {
  const sb = window.rythuSupabase;
  const $ = id => document.getElementById(id);
  let currentUser = null;
  let remoteListings = [];
  // Do not display browser-only demo counts as if they were shared database totals.
  ['statListings','statMachines','statOrders'].forEach(id => { if($(id)) $(id).textContent='—'; });

  // Keep authentication controls in the page shell so they remain visible
  // even if the Supabase SDK fails to load.
  const auth = $('rsAuthBar') || (() => {
    const bar = document.createElement('div');
    bar.id = 'rsAuthBar';
    bar.style.cssText = 'max-width:1180px;margin:12px auto 0;padding:0 17px;display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap';
    bar.innerHTML = `
      <span id="rsAuthState" class="muted">Not signed in</span>
      <button class="btn outline" id="rsSignIn">Sign in</button>
      <button class="btn" id="rsSignUp">Create account</button>
      <button class="btn danger" id="rsSignOut" style="display:none">Sign out</button>`;
    document.querySelector('header')?.insertAdjacentElement('afterend', bar);
    return bar;
  })();

  if (!sb) {
    const state = $('rsAuthState');
    if (state) state.textContent = 'Sign-in unavailable: Supabase connection did not initialize.';
    ['rsSignIn','rsSignUp','rsSignOut'].forEach(id => { const button=$(id); if(button) button.disabled=true; });
    console.error('Rythu Seva authentication unavailable: Supabase client is missing.');
    return;
  }

  function authDialog() {
    let mode = 'phone-signin';
    const form = document.createElement('form');
    function render() {
      const isPhone = mode !== 'admin-email';
      const isSignup = mode === 'phone-signup';
      form.innerHTML = isPhone ? `
        <p class="muted">Sign in using your mobile number and password. No OTP or SMS is used.</p>
        <div class="field"><label>Mobile number / మొబైల్ నంబర్</label><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="10-digit Indian mobile number" maxlength="14" required></div>
        ${isSignup ? '<div class="field"><label>Your name / మీ పేరు</label><input name="full_name" autocomplete="name" placeholder="Enter your name" required></div>' : ''}
        <div class="field"><label>Password / పాస్‌వర్డ్</label><input name="password" type="password" autocomplete="${isSignup ? 'new-password' : 'current-password'}" minlength="8" placeholder="At least 8 characters" required></div>
        <button class="btn" style="width:100%">${isSignup ? 'Create account / ఖాతా సృష్టించండి' : 'Sign in / లాగిన్'}</button>
        <p class="muted">${isSignup ? 'Create a farmer or buyer account with your phone number.' : 'New to Rythu Seva?'} <a href="#" id="rsTogglePhoneMode">${isSignup ? 'Already registered? Sign in' : 'Create account'}</a></p>
        <p class="muted">Existing administrator? <a href="#" id="rsAdminEmailMode">Use existing admin login</a></p>
      ` : `
        <p class="muted">Use your existing administrator email and password. New email registrations are disabled.</p>
        <div class="field"><label>Admin email</label><input name="email" type="email" autocomplete="username" required></div>
        <div class="field"><label>Password</label><input name="password" type="password" autocomplete="current-password" required></div>
        <button class="btn" style="width:100%">Admin sign in</button>
        <p class="muted"><a href="#" id="rsBackToPhone">Back to phone login</a></p>
      `;
      $('modalTitle').textContent = isPhone ? 'Phone number login' : 'Existing administrator login';
      const toggle = form.querySelector('#rsTogglePhoneMode');
      if (toggle) toggle.onclick = e => { e.preventDefault(); mode = isSignup ? 'phone-signin' : 'phone-signup'; render(); };
      const admin = form.querySelector('#rsAdminEmailMode');
      if (admin) admin.onclick = e => { e.preventDefault(); mode = 'admin-email'; render(); };
      const back = form.querySelector('#rsBackToPhone');
      if (back) back.onclick = e => { e.preventDefault(); mode = 'phone-signin'; render(); };
    }
    render();
    $('entryForm').replaceWith(form); form.id = 'entryForm';
    form.onsubmit = async e => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(form));
      const btn = form.querySelector('button[type="submit"],button:not([type])');
      if (btn) { btn.disabled = true; btn.textContent = 'Please wait…'; }
      try {
        let result;
        if (mode === 'admin-email') {
          result = await sb.auth.signInWithPassword({ email: String(v.email || '').trim(), password: String(v.password || '') });
        } else {
          const digits = String(v.phone || '').replace(/\\D/g, '');
          const phone = digits.length === 10 ? '+91' + digits : (digits.length === 12 && digits.startsWith('91') ? '+' + digits : (String(v.phone || '').trim().startsWith('+') ? '+' + digits : ''));
          if (!/^\\+[1-9]\\d{7,14}$/.test(phone)) throw new Error('Enter a valid mobile number with country code, or a 10-digit Indian number.');
          if (mode === 'phone-signup') {
            if (String(v.password || '').length < 8) throw new Error('Password must contain at least 8 characters.');
            result = await sb.auth.signUp({ phone, password: String(v.password), options: { data: { full_name: String(v.full_name || '').trim(), preferred_language: 'te' } } });
            if (!result.error && !result.data?.session) {
              throw new Error('Phone confirmation is still enabled in Supabase. To use login without OTP, disable phone confirmations in Supabase Authentication settings, then try registration again. No SMS was sent by this website.');
            }
          } else {
            result = await sb.auth.signInWithPassword({ phone, password: String(v.password || '') });
          }
        }
        if (result.error) throw result.error;
        $('modal').classList.remove('open');
        notify(mode === 'admin-email' ? 'Administrator signed in.' : 'Signed in successfully.');
      } catch (err) {
        notify(err.message || 'Could not sign in. Please check your details and try again.');
        if (btn) { btn.disabled = false; btn.textContent = mode === 'admin-email' ? 'Admin sign in' : (mode === 'phone-signup' ? 'Create account / ఖాతా సృష్టించండి' : 'Sign in / లాగిన్'); }
      }
    };
    $('modal').classList.add('open');
  }
  function notify(message) {
    const t=$('toast'); t.textContent=message; t.style.display='block';
    clearTimeout(notify.timer); notify.timer=setTimeout(()=>t.style.display='none',3500);
  }
  $('rsSignIn').onclick=()=>authDialog();
  $('rsSignOut').onclick=async()=>{const {error}=await sb.auth.signOut(); if(error)notify(error.message);};
  function showAuth(user) {
    currentUser=user;
    $('rsAuthState').textContent=user ? (user.phone || user.email || 'Signed in') : 'Not signed in';
    $('rsSignIn').style.display=user?'none':'inline-block';
    if($('rsSignUp')) $('rsSignUp').style.display='none';
    $('rsSignOut').style.display=user?'inline-block':'none';
  }
  async function loadRemoteListings() {
    const listingHost=$('listingList');
    if(listingHost) listingHost.innerHTML='<div class="empty">Loading approved shared crop listings…</div>';
    try {
      const {data,error}=await sb.from('crop_listings').select('id,crop,variety,quantity,unit,expected_price,village,mandal,notes,status,created_at,farmer_id').in('status',['approved']).order('created_at',{ascending:false});
      if(error) throw error;
      remoteListings=data||[];
      if($('statListings')) $('statListings').textContent=remoteListings.length;
      const host=$('listingList');
      if(!host) return;
      const demoNotice='<div class="notice">Only approved customer listings from the shared database are shown here. Listings you create are reviewed before publication.</div>';
      host.innerHTML=demoNotice+(remoteListings.length?remoteListings.map(x=>`
        <div class="card"><span class="tag">Verified listing status: approved</span><h3>🌾 ${escapeHtml(x.crop)}</h3>
        <p>${escapeHtml(x.quantity)} ${escapeHtml(x.unit)} · ${escapeHtml(x.village)}, ${escapeHtml(x.mandal)}<br>
        ${escapeHtml(x.notes||'')}<br><span class="price">${x.expected_price?'₹'+Number(x.expected_price).toLocaleString('en-IN')+' / '+escapeHtml(x.unit):'Price negotiable'}</span></p>
        <button class="btn" data-offer-id="${x.id}">Make an offer</button></div>`).join(''):'<div class="empty">No approved customer crop listings yet. Sign in to submit a listing for admin review.</div>');
      host.querySelectorAll('[data-offer-id]').forEach(b=>b.onclick=()=>submitOffer(b.dataset.offerId));
    } catch(e) {
      remoteListings=[];
      if(listingHost) listingHost.innerHTML='<div class="notice">Shared crop listings are temporarily unavailable. Demo listings are hidden until the database connection is restored.</div>';
      notify('Could not load shared crop listings: '+e.message);
    }
  }
  function escapeHtml(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  async function submitOffer(listingId) {
    if(!currentUser){authDialog();return;}
    const listing=remoteListings.find(x=>x.id===listingId); if(!listing)return;
    const price=prompt('Enter your offer price per '+listing.unit+':'); if(price===null)return;
    const qty=prompt('Quantity wanted (maximum '+listing.quantity+' '+listing.unit+'):',String(listing.quantity)); if(qty===null)return;
    const offer_price=Number(price), quantity=Number(qty);
    if(!(offer_price>0&&quantity>0&&quantity<=Number(listing.quantity))){notify('Enter a valid price and quantity.');return;}
    const message=prompt('Optional message to farmer:')||'';
    const {error}=await sb.from('buyer_offers').insert({listing_id:listingId,buyer_id:currentUser.id,offer_price,quantity,message});
    if(error)notify('Offer could not be submitted: '+error.message); else notify('Offer submitted to the shared database.');
  }
  function showSubmissionReceipt(title, id, detail) {
    const shortId=String(id||'').slice(0,8).toUpperCase();
    $('modalTitle').textContent='Submission received';
    const receipt=document.createElement('div');
    receipt.id='entryForm';
    receipt.innerHTML='<div class="notice success"><h3 style="margin-top:0">✓ '+escapeHtml(title)+'</h3><p>'+escapeHtml(detail)+'</p><p><b>Reference:</b> RS-'+escapeHtml(shortId)+'</p><p>Our team will review it. You can check the status under My activity.</p></div><div class="actions"><button type="button" class="btn" id="rsReceiptActivity">View my activity</button><button type="button" class="btn outline" id="rsReceiptClose">Close</button></div>';
    $('entryForm').replaceWith(receipt);
    $('rsReceiptActivity').onclick=()=>{$('modal').classList.remove('open');window.showPage('orders');};
    $('rsReceiptClose').onclick=()=>$('modal').classList.remove('open');
    $('modal').classList.add('open');
  }
  function openSharedListingForm() {
    if(!currentUser){authDialog('signin');return;}
    const form=document.createElement('form');
    form.innerHTML=`
      <p class="muted">Step 1 of 1 · Tell buyers what crop you have.</p>
      <div class="field"><label>1. Select your crop / మీ పంట</label><select name="crop" required><option>Paddy</option><option>Bengal gram</option><option>Jowar</option><option>Maize</option></select></div>
      <div class="field"><label>2. How much crop? / ఎంత పంట ఉంది?</label><div style="display:flex;gap:8px"><input name="quantity" type="number" inputmode="decimal" min="0.1" step="0.1" placeholder="Example: 25" required style="flex:1"><select name="unit" aria-label="Quantity unit" style="width:130px"><option>Quintal</option><option>Kg</option><option>Tonne</option></select></div></div>
      <div class="field"><label>3. Your village / మీ గ్రామం</label><input name="village" autocomplete="address-level2" placeholder="Enter village name" required></div>
      <div class="field"><label>4. Mandal / మండలం</label><select name="mandal" required><option>Srivella</option><option>Allagadda</option></select></div>
      <button class="btn" style="width:100%">Submit crop / పంట వివరాలు పంపండి</button>
      <p class="muted">No fee is charged to submit. Your listing appears to buyers only after admin approval. Expected price can be discussed with buyers later.</p>
      <p class="muted">Need help? Call 96406 21373 or use WhatsApp.</p>`;
    $('modalTitle').textContent='Sell my crop to buyers';
    $('entryForm').replaceWith(form);form.id='entryForm';
    form.onsubmit=async e=>{
      e.preventDefault();const v=Object.fromEntries(new FormData(form));
      const quantity=Number(v.quantity);
      if(!(quantity>0)){notify('Please enter a valid crop quantity.');return;}
      const btn=form.querySelector('button');btn.disabled=true;btn.textContent='Submitting…';
      const {data,error}=await sb.from('crop_listings').insert({farmer_id:currentUser.id,crop:v.crop,quantity,unit:v.unit,village:v.village.trim(),mandal:v.mandal,status:'pending'}).select('id').single();
      if(error){btn.disabled=false;btn.textContent='Submit crop / పంట వివరాలు పంపండి';notify('Listing submission failed: '+error.message);return;}
      showSubmissionReceipt('Crop details submitted',data.id,'Your crop listing is waiting for admin approval.');
    };
    $('modal').classList.add('open');
  }
  // Replace the local-only listing creation and buyer-offer paths with shared database operations.
  const originalOpenForm=window.openForm;
  window.openForm=function(type){if(type==='listing')return openSharedListingForm();if(type==='machine')return machineForm();if(type==='procurement')return procurementForm();return originalOpenForm(type);};
  window.makeOffer=function(){notify('Please select an approved shared listing to make an offer.');};
  $('cropSearch').addEventListener('input',()=>{});
  $('cropFilter').addEventListener('change',()=>{});
  sb.auth.onAuthStateChange((_event,session)=>{showAuth(session?.user||null);});
  sb.auth.getSession().then(({data})=>{showAuth(data.session?.user||null);});
  const originalShowPage=window.showPage;
  window.showPage=function(id){originalShowPage(id);if(id==='market')loadRemoteListings();};
  loadRemoteListings();
  window.addEventListener('focus',loadRemoteListings);
  console.info('Rythu Seva shared crop marketplace integration loaded.');

  async function requireUser(){if(currentUser)return true;authDialog('signin');return false;}
  function modalForm(title,html,onSubmit){
    const form=document.createElement('form');form.innerHTML=html;
    $('modalTitle').textContent=title;$('entryForm').replaceWith(form);form.id='entryForm';
    form.onsubmit=onSubmit;$('modal').classList.add('open');
  }
  async function loadMachines(){
    const host=$('machineList');if(!host)return;
    host.innerHTML='<div class="empty">Loading approved harvester registrations…</div>';
    const {data,error}=await sb.from('harvester_machines').select('id,owner_name,machine_name,crops,village,mandal,rate_per_acre').eq('status','active').order('created_at',{ascending:false});
    if(error){host.innerHTML='<div class="empty">Could not load machines: '+escapeHtml(error.message)+'</div>';return;}
    if($('statMachines')) $('statMachines').textContent=(data||[]).length;
    host.innerHTML=(data||[]).map(m=>'<div class="card"><span class="tag">Approved machine</span><h3>🚜 '+escapeHtml(m.machine_name)+'</h3><p>'+escapeHtml(m.owner_name)+'<br>'+escapeHtml((m.crops||[]).join(', '))+'<br>'+escapeHtml(m.village)+', '+escapeHtml(m.mandal)+'<br><b>₹'+Number(m.rate_per_acre||0).toLocaleString('en-IN')+'/acre</b></p><button class="btn" data-book="'+m.id+'">Request booking</button></div>').join('')||'<div class="empty">No approved harvesters are listed yet.</div>';
    host.querySelectorAll('[data-book]').forEach(b=>b.onclick=()=>bookingForm(b.dataset.book));
  }
  function machineForm(){
    if(!requireUser())return;
    modalForm('Register my machine / యంత్రం నమోదు',`
      <p class="muted">Register your tractor or harvesting machine so nearby farmers can contact you.</p>
      <div class="field"><label>1. Owner name / యజమాని పేరు</label><input name="owner_name" autocomplete="name" value="${escapeHtml(currentUser.user_metadata?.full_name||'')}" required></div>
      <div class="field"><label>2. Machine type / యంత్రం</label><select name="machine_name" required><option value="Paddy harvester">Paddy harvester</option><option value="Tractor">Tractor</option><option value="Rotavator">Rotavator</option><option value="Cultivator">Cultivator</option><option value="Other farm machine">Other farm machine</option></select></div>
      <div class="field"><label>3. Crops supported / ఏ పంటలకు?</label><input name="crops" placeholder="Paddy, Maize" required></div>
      <div class="field"><label>4. Your village / గ్రామం</label><input name="village" required></div>
      <div class="field"><label>5. Mandal / మండలం</label><select name="mandal"><option>Srivella</option><option>Allagadda</option></select></div>
      <div class="field"><label>6. Rate per acre (₹) / ఎకరాకు ధర</label><input name="rate_per_acre" type="number" inputmode="decimal" min="1" step=".01" placeholder="Example: 2500" required></div>
      <div class="field"><label>Phone number / ఫోన్ నంబర్</label><input name="contact_phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Your contact number"></div>
      <button class="btn" style="width:100%">Submit for approval / నమోదు పంపండి</button>
      <p class="muted">After submitting, send a machine photo on WhatsApp so farmers can identify it. Approval is required before it appears to farmers.</p>`,async e=>{
        e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));
        const btn=e.currentTarget.querySelector('button');btn.disabled=true;btn.textContent='Submitting…';
        const {data,error}=await sb.from('harvester_machines').insert({owner_id:currentUser.id,owner_name:v.owner_name.trim(),machine_name:v.machine_name,crops:v.crops.split(',').map(x=>x.trim()).filter(Boolean),village:v.village.trim(),mandal:v.mandal,rate_per_acre:Number(v.rate_per_acre),contact_phone:v.contact_phone||null,status:'pending'}).select('id').single();
        if(error){btn.disabled=false;btn.textContent='Submit for approval / నమోదు పంపండి';notify('Machine registration failed: '+error.message);return;}
        showSubmissionReceipt('Machine registration submitted',data.id,'Your machine is pending admin approval. Please send its photo to Rythu Seva on WhatsApp.');
        const wa=document.createElement('p');wa.innerHTML='<a href="https://wa.me/919640621373?text=Namaskaram%2C%20I%20have%20submitted%20my%20machine%20registration%20(RS-'+encodeURIComponent(String(data.id).slice(0,8).toUpperCase())+').%20I%20am%20sending%20the%20machine%20photo." target="_blank" rel="noopener">Send machine photo on WhatsApp</a>';
        $('entryForm').appendChild(wa);
      });
  }
  function bookingForm(machineId){
    if(!requireUser())return;
    modalForm('Request harvester booking',`
      <div class="field"><label>Crop</label><select name="crop"><option>Paddy</option><option>Bengal gram</option><option>Jowar</option><option>Maize</option></select></div>
      <div class="field"><label>Area (acres)</label><input name="acres" type="number" min=".1" step=".1" required></div>
      <div class="field"><label>Village / field location</label><input name="village" required></div>
      <div class="field"><label>Preferred date</label><input name="requested_date" type="date"></div>
      <div class="field"><label>Notes</label><textarea name="notes"></textarea></div>
      <button class="btn" style="width:100%">Send booking request</button>`,async e=>{
        e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));
        const {error}=await sb.from('harvester_bookings').insert({machine_id:machineId,farmer_id:currentUser.id,crop:v.crop,acres:Number(v.acres),village:v.village,requested_date:v.requested_date||null,notes:v.notes||null,status:'requested'});
        if(error)notify('Booking failed: '+error.message);else{$('modal').classList.remove('open');notify('Booking request sent.');}
      });
  }
  function procurementForm(){
    if(!requireUser())return;
    modalForm('Sell my crop to Rythu Seva',`
      <p class="muted">Only 4 details needed. We will call you to arrange inspection.</p>
      <div class="field"><label>1. Crop / పంట</label><select name="crop"><option>Paddy</option><option>Bengal gram</option><option>Jowar</option><option>Maize</option></select></div>
      <div class="field"><label>2. Quantity / పరిమాణం</label><div style="display:flex;gap:8px"><input name="quantity" type="number" inputmode="decimal" min=".1" step=".1" placeholder="Example: 25" required style="flex:1"><select name="unit" style="width:130px"><option>Quintal</option><option>Kg</option><option>Tonne</option></select></div></div>
      <div class="field"><label>3. Village / గ్రామం</label><input name="village" placeholder="Enter village name" required></div>
      <div class="field"><label>4. Mandal / మండలం</label><select name="mandal"><option>Srivella</option><option>Allagadda</option></select></div>
      <button class="btn" style="width:100%">Send request / అభ్యర్థన పంపండి</button>
      <p class="muted">Submitting is not a confirmed purchase. We will inspect the crop and discuss the final rate before purchase.</p>`,async e=>{
        e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));
        const btn=e.currentTarget.querySelector('button');btn.disabled=true;btn.textContent='Submitting…';
        const {data,error}=await sb.from('procurement_requests').insert({farmer_id:currentUser.id,crop:v.crop,quantity:Number(v.quantity),unit:v.unit,village:v.village.trim(),mandal:v.mandal,status:'submitted'}).select('id').single();
        if(error){btn.disabled=false;btn.textContent='Send request / అభ్యర్థన పంపండి';notify('Request failed: '+error.message);return;}
        showSubmissionReceipt('Crop request sent to Rythu Seva',data.id,'Your request is submitted. Our team will contact you for inspection and rate discussion.');
      });
  }
  async function loadMyActivity(){
    const host=$('activityList');if(!host)return;
    if(!currentUser){host.innerHTML='<div class="empty">Sign in to view your shared bookings, offers and crop requests.</div>';return;}
    const specs=[['crop_listings','farmer_id','My crop listings'],['buyer_offers','buyer_id','My buyer offers'],['harvester_machines','owner_id','My harvester registrations'],['harvester_bookings','farmer_id','My harvester bookings'],['procurement_requests','farmer_id','My procurement requests'],['resale_orders','customer_id','My resale requests']];
    let html='';
    for(const [table,key,label] of specs){
      const {data,error}=await sb.from(table).select('*').eq(key,currentUser.id).order('created_at',{ascending:false}).limit(30);
      if(error){html+='<div class="panel"><b>'+label+'</b><p class="muted">Could not load: '+escapeHtml(error.message)+'</p></div>';continue;}
      html+='<div class="panel"><h3>'+label+'</h3>'+(data?.length?'<div class="tablewrap"><table><thead><tr>'+Object.keys(data[0]).filter(k=>['crop','quantity','unit','status','village','mandal','offer_price','rate_per_acre','acres','created_at'].includes(k)).map(k=>'<th>'+escapeHtml(k)+'</th>').join('')+'</tr></thead><tbody>'+data.map(row=>'<tr>'+Object.keys(row).filter(k=>['crop','quantity','unit','status','village','mandal','offer_price','rate_per_acre','acres','created_at'].includes(k)).map(k=>'<td>'+escapeHtml(row[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="muted">No records yet.</p>')+'</div>';
    }
    // Show offers received on this user's own crop listings (farmer view).
    const {data:myListings,error:listErr}=await sb.from('crop_listings').select('id,crop,unit,village').eq('farmer_id',currentUser.id);
    if(listErr){
      html+='<div class="panel"><h3>Offers received on my listings</h3><p class="muted">Could not load your listings: '+escapeHtml(listErr.message)+'</p></div>';
    } else {
      const listingIds=(myListings||[]).map(x=>x.id);
      let offers=[];
      let offerErr=null;
      if(listingIds.length){
        const result=await sb.from('buyer_offers').select('id,listing_id,offer_price,quantity,message,status,created_at').in('listing_id',listingIds).order('created_at',{ascending:false});
        offers=result.data||[]; offerErr=result.error;
      }
      const listingMap=new Map((myListings||[]).map(x=>[x.id,x]));
      html+='<div class="panel"><h3>Offers received on my listings</h3>';
      if(offerErr) html+='<p class="muted">Could not load offers: '+escapeHtml(offerErr.message)+'</p>';
      else if(!offers.length) html+='<p class="muted">No buyer offers received yet.</p>';
      else html+=offers.map(o=>{
        const listing=listingMap.get(o.listing_id)||{};
        const canRespond=o.status==='submitted';
        return '<div class="card" style="margin:10px 0"><b>'+escapeHtml(listing.crop||'Crop listing')+'</b> · '+escapeHtml(listing.village||'')+
          '<p>Buyer offer: <b>₹'+Number(o.offer_price).toLocaleString('en-IN')+' / '+escapeHtml(listing.unit||'unit')+'</b><br>Quantity: '+escapeHtml(o.quantity)+' '+escapeHtml(listing.unit||'')+
          (o.message?'<br>Message: '+escapeHtml(o.message):'')+'<br>Status: <b>'+escapeHtml(o.status)+'</b></p>'+
          (canRespond?'<div class="actions"><button class="btn" data-rs-offer-accept="'+o.id+'">Accept offer</button><button class="btn danger" data-rs-offer-reject="'+o.id+'">Reject offer</button></div>':'')+
          '</div>';
      }).join('');
      html+='</div>';
    }
    host.innerHTML=html;
    host.querySelectorAll('[data-rs-offer-accept]').forEach(b=>b.onclick=()=>respondToBuyerOffer(b.dataset.rsOfferAccept,'accepted'));
    host.querySelectorAll('[data-rs-offer-reject]').forEach(b=>b.onclick=()=>respondToBuyerOffer(b.dataset.rsOfferReject,'rejected'));
    await renderCustomerPaymentOptions(host);
  }
  async function renderCustomerPaymentOptions(host){
    const [offersResult,bookingsResult,paymentsResult]=await Promise.all([
      sb.from('buyer_offers').select('id,offer_price,quantity,status,created_at').eq('buyer_id',currentUser.id).eq('status','accepted').order('created_at',{ascending:false}),
      sb.from('harvester_bookings').select('id,machine_id,crop,acres,status,created_at').eq('farmer_id',currentUser.id).eq('status','confirmed').order('created_at',{ascending:false}),
      sb.from('payment_records').select('id,payment_type,reference_id,amount,utr,status').eq('payer_id',currentUser.id)
    ]);
    const errors=[offersResult.error,bookingsResult.error,paymentsResult.error].filter(Boolean);
    if(errors.length){host.insertAdjacentHTML('beforeend','<div class="panel"><h3>UPI payments</h3><p class="muted">Payment options could not load: '+escapeHtml(errors[0].message)+'</p></div>');return;}
    const paymentMap=new Map((paymentsResult.data||[]).map(p=>[p.payment_type+':'+p.reference_id,p]));
    const offers=offersResult.data||[], bookings=bookingsResult.data||[];
    const machineIds=[...new Set(bookings.map(b=>b.machine_id))];
    let machines=[];
    if(machineIds.length){const m=await sb.from('harvester_machines').select('id,machine_name,rate_per_acre').in('id',machineIds);if(m.error){host.insertAdjacentHTML('beforeend','<div class="panel"><h3>UPI payments</h3><p class="muted">Could not load booking rates.</p></div>');return;}machines=m.data||[];}
    const machineMap=new Map(machines.map(m=>[m.id,m]));
    let cards='';
    for(const o of offers){
      const amount=Number(o.offer_price)*Number(o.quantity),p=paymentMap.get('crop_purchase:'+o.id);
      cards+='<div class="card"><b>Crop offer payment</b><p>₹'+amount.toLocaleString('en-IN')+' · '+o.quantity+' units<br>Status: <b>'+escapeHtml(p?.status||'not paid yet')+'</b>'+(p?.utr?'<br>UTR: '+escapeHtml(p.utr):'')+'</p>'+(p?.status==='paid'?'': '<button class="btn" data-rs-pay-type="crop_purchase" data-rs-pay-id="'+o.id+'" data-rs-pay-amount="'+amount+'" data-rs-pay-title="Crop offer">Pay by UPI QR / submit UTR</button>')+'</div>';
    }
    for(const b of bookings){
      const m=machineMap.get(b.machine_id)||{},amount=Number(m.rate_per_acre||0)*Number(b.acres),p=paymentMap.get('harvester_booking:'+b.id);
      if(!(amount>0))continue;
      cards+='<div class="card"><b>Harvester booking payment</b><p>'+escapeHtml(m.machine_name||'Harvester')+' · '+b.acres+' acres<br>₹'+amount.toLocaleString('en-IN')+'<br>Status: <b>'+escapeHtml(p?.status||'not paid yet')+'</b>'+(p?.utr?'<br>UTR: '+escapeHtml(p.utr):'')+'</p>'+(p?.status==='paid'?'': '<button class="btn" data-rs-pay-type="harvester_booking" data-rs-pay-id="'+b.id+'" data-rs-pay-amount="'+amount+'" data-rs-pay-title="Harvester booking">Pay by UPI QR / submit UTR</button>')+'</div>';
    }
    host.insertAdjacentHTML('beforeend','<div class="panel"><h3>UPI payments</h3><p class="muted">Payments go to Rythu Seva UPI ID 9640621373@ybl. After paying, submit the UTR. Payment is not complete until the admin verifies the bank/UPI credit.</p>'+(cards||'<p class="muted">No accepted crop offers or confirmed harvester bookings are currently payable.</p>')+'</div>');
    host.querySelectorAll('[data-rs-pay-type]').forEach(b=>b.onclick=()=>openUpiPayment(b.dataset.rsPayType,b.dataset.rsPayId,Number(b.dataset.rsPayAmount),b.dataset.rsPayTitle));
  }
  function openUpiPayment(type,referenceId,amount,title){
    const txn='RS-'+referenceId.slice(0,8);
    const upi='upi://pay?pa=9640621373%40ybl&pn=Rythu%20Seva&am='+encodeURIComponent(amount.toFixed(2))+'&cu=INR&tn='+encodeURIComponent(txn);
    const qr='https://api.qrserver.com/v1/create-qr-code/?size=240x240&data='+encodeURIComponent(upi);
    modalForm('Rythu Seva UPI payment', '<p><b>'+escapeHtml(title)+'</b><br>Amount: <b>₹'+amount.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})+'</b></p><p>UPI ID: <b>9640621373@ybl</b></p><div style="text-align:center"><img src="'+qr+'" alt="UPI payment QR code" width="240" height="240" style="max-width:100%;background:#fff;padding:8px;border:1px solid #ddd;border-radius:8px"><p><a href="'+escapeHtml(upi)+'">Open UPI app</a></p></div><p class="muted">Scan and pay the exact amount. Then enter the UTR from your payment app. Do not submit a UPI PIN or OTP.</p><div class="field"><label>UPI transaction reference / UTR</label><input name="utr" minlength="6" required></div><button class="btn" style="width:100%">Submit payment reference</button>',async e=>{
      e.preventDefault();const utr=new FormData(e.currentTarget).get('utr');
      const btn=e.currentTarget.querySelector('button');btn.disabled=true;
      const {error}=await sb.rpc('submit_upi_payment',{p_payment_type:type,p_reference_id:referenceId,p_utr:String(utr||'').trim()});
      btn.disabled=false;
      if(error){notify('Payment reference could not be submitted: '+error.message);return;}
      $('modal').classList.remove('open');notify('UTR submitted. Payment remains pending until admin verification.');await loadMyActivity();
    });
  }
  async function respondToBuyerOffer(id,status){
    const label=status==='accepted'?'accept':'reject';
    if(!confirm('Are you sure you want to '+label+' this buyer offer?'))return;
    const {data,error}=await sb.from('buyer_offers').update({status}).eq('id',id).eq('status','submitted').select('id,status').maybeSingle();
    if(error){notify('Could not update offer: '+error.message);return;}
    if(!data){notify('Offer was not updated. Confirm the farmer-offer permission migration has been applied.');return;}
    notify(status==='accepted'?'Buyer offer accepted. Contact details/payment coordination still need to be handled separately.':'Buyer offer rejected.');
    await loadMyActivity();
  }
  const oldOpenForm=window.openForm;
  window.openForm=function(type){if(type==='machine')return machineForm();if(type==='procurement')return procurementForm();if(type==='listing')return openSharedListingForm();return oldOpenForm(type);};
  const oldShowPage2=window.showPage;
  window.showPage=function(id){oldShowPage2(id);if(id==='market')loadRemoteListings();if(id==='harvesters')loadMachines();if(id==='orders')loadMyActivity();if(id==='procurement')loadMyActivityForProcurement();};
  async function loadMyActivityForProcurement(){
    const host=$('procurementList');if(!host)return;
    if(!currentUser){host.innerHTML='<div class="empty">Sign in to submit and view procurement requests.</div>';return;}
    const {data,error}=await sb.from('procurement_requests').select('crop,quantity,unit,village,mandal,status,created_at,final_weight,final_rate,payment_status,payment_reference').eq('farmer_id',currentUser.id).order('created_at',{ascending:false});
     host.innerHTML=error?'<div class="empty">'+escapeHtml(error.message)+'</div>':(data||[]).map(x=>'<div class="card"><b>'+escapeHtml(x.crop)+'</b> · '+escapeHtml(x.quantity)+' '+escapeHtml(x.unit)+'<p>'+escapeHtml(x.village)+', '+escapeHtml(x.mandal)+' · Status: '+escapeHtml(x.status)+(x.status==='purchased'?'<br>Purchased: '+escapeHtml(x.final_weight)+' '+escapeHtml(x.unit)+' @ ₹'+Number(x.final_rate||0).toLocaleString('en-IN')+'/'+escapeHtml(x.unit)+'<br>Total purchase value: ₹'+(Number(x.final_weight||0)*Number(x.final_rate||0)).toLocaleString('en-IN')+'<br>Payment: <b>'+escapeHtml(x.payment_status||'pending')+'</b>'+(x.payment_reference?'<br>Payment reference: '+escapeHtml(x.payment_reference):''):'')+'</p></div>').join('')||'<div class="empty">No procurement requests yet.</div>';
    await loadCustomerInventory();
  }

  async function loadCustomerInventory(){
    const stockHost=$('inventoryList'),ordersHost=$('resaleList');if(!stockHost||!ordersHost)return;
    if(!currentUser){stockHost.innerHTML='<div class="notice">Sign in to view Rythu Seva stock available for sale.</div>';ordersHost.innerHTML='<div class="muted">Sign in to view your resale requests.</div>';return;}
    const {data,error}=await sb.from('inventory_batches').select('id,crop,quantity_available,unit,sale_rate,storage_location').eq('sale_enabled',true).gt('quantity_available',0).order('created_at',{ascending:false});
    if(error){stockHost.innerHTML='<div class="notice">Could not load available stock: '+escapeHtml(error.message)+'</div>';return;}
    stockHost.innerHTML=(data||[]).map(x=>'<div class="card" style="margin:10px 0"><h3>'+escapeHtml(x.crop)+'</h3><p>Available: <b>'+escapeHtml(x.quantity_available)+' '+escapeHtml(x.unit)+'</b><br>Sale rate: <b>₹'+Number(x.sale_rate).toLocaleString('en-IN')+' / '+escapeHtml(x.unit)+'</b>'+(x.storage_location?'<br>Location: '+escapeHtml(x.storage_location):'')+'</p><form data-rs-resale-request="'+x.id+'"><div class="field"><label>Quantity to request ('+escapeHtml(x.unit)+')</label><input name="quantity" type="number" min="0.01" max="'+Number(x.quantity_available)+'" step="0.01" required></div><button class="btn">Request to buy</button></form></div>').join('')||'<div class="empty">No stock is currently published for resale.</div>';
    stockHost.querySelectorAll('[data-rs-resale-request]').forEach(form=>form.onsubmit=async e=>{e.preventDefault();const qty=Number(new FormData(form).get('quantity'));if(!Number.isFinite(qty)||qty<=0){notify('Enter a valid quantity.');return;}if(!confirm('Submit a request for '+qty+' units? This quantity will be reserved from available stock.'))return;const {error}=await sb.rpc('customer_request_resale',{p_inventory_id:form.dataset.rsResaleRequest,p_quantity:qty});if(error){notify('Resale request failed: '+error.message);return;}notify('Resale request submitted. Rythu Seva staff will contact you to confirm fulfilment and payment.');await loadCustomerInventory();});
    const {data:orders,error:orderError}=await sb.from('resale_orders').select('id,inventory_id,quantity,sale_rate,status,created_at').eq('customer_id',currentUser.id).order('created_at',{ascending:false}).limit(30);
    ordersHost.innerHTML=orderError?'<div class="notice">Could not load your resale requests: '+escapeHtml(orderError.message)+'</div>':(orders||[]).map(o=>'<div class="card" style="margin:8px 0"><b>Resale request</b><p>Quantity: '+escapeHtml(o.quantity)+' · Rate: ₹'+Number(o.sale_rate).toLocaleString('en-IN')+'<br>Total: ₹'+(Number(o.quantity)*Number(o.sale_rate)).toLocaleString('en-IN')+'<br>Status: <b>'+escapeHtml(o.status)+'</b></p></div>').join('')||'<p class="muted">No resale requests yet.</p>';
  }

  async function loadAdminInventoryAndResale(){
    const adminPage=$('admin');if(!adminPage)return;let panel=$('rsAdminInventoryResale');
    if(!panel){panel=document.createElement('div');panel.id='rsAdminInventoryResale';panel.className='panel';const purchased=$('rsAdminPurchasedCrops');if(purchased)purchased.insertAdjacentElement('afterend',panel);else adminPage.prepend(panel);}
    if(!currentUser){panel.innerHTML='<h3>Inventory & Customer Resale</h3><p class="muted">Sign in as admin.</p>';return;}
    const profile=await sb.from('profiles').select('role').eq('id',currentUser.id).maybeSingle();if(profile.error||profile.data?.role!=='admin'){panel.innerHTML='<h3>Inventory & Customer Resale</h3><p class="muted">Admin access required.</p>';return;}
    const [stock,orders]=await Promise.all([sb.from('inventory_batches').select('id,crop,quantity_available,unit,purchase_rate,sale_rate,sale_enabled,storage_location,created_at').order('created_at',{ascending:false}),sb.from('resale_orders').select('id,inventory_id,customer_id,quantity,sale_rate,status,created_at').order('created_at',{ascending:false}).limit(50)]);
    if(stock.error||orders.error){panel.innerHTML='<h3>Inventory & Customer Resale</h3><p class="notice">Could not load: '+escapeHtml(stock.error?.message||orders.error?.message)+'</p>';return;}
    const rows=stock.data||[],byId=new Map(rows.map(x=>[x.id,x]));
    panel.innerHTML='<h3>Inventory & Customer Resale</h3><p class="muted">Set customer sale prices and publish stock. Customer requests reserve stock until fulfilled or cancelled.</p><h4>Inventory batches</h4>'+(rows.length?rows.map(x=>'<form class="card" style="margin:10px 0" data-rs-stock="'+x.id+'"><b>'+escapeHtml(x.crop)+' · '+escapeHtml(x.quantity_available)+' '+escapeHtml(x.unit)+'</b><p>Purchase rate: ₹'+Number(x.purchase_rate).toLocaleString('en-IN')+' / '+escapeHtml(x.unit)+' · '+escapeHtml(x.storage_location||'Storage not recorded')+'</p><div class="formrow"><div class="field"><label>Customer sale rate (₹/'+escapeHtml(x.unit)+')</label><input name="sale_rate" type="number" min="0.01" step="0.01" value="'+(x.sale_rate??'')+'" required></div><div class="field"><label>Publish for resale</label><select name="sale_enabled"><option value="false" '+(!x.sale_enabled?'selected':'')+'>Not for sale</option><option value="true" '+(x.sale_enabled?'selected':'')+'>Available to customers</option></select></div></div><button class="btn outline">Save inventory sale settings</button></form>').join(''):'<p class="muted">No purchased inventory batches yet.</p>')+'<h4>Customer resale requests</h4>'+((orders.data||[]).map(o=>{const s=byId.get(o.inventory_id)||{};return '<div class="card" style="margin:8px 0"><b>'+escapeHtml(s.crop||'Crop')+' · '+escapeHtml(o.quantity)+' '+escapeHtml(s.unit||'')+'</b><p>Customer ID: '+escapeHtml(o.customer_id)+'<br>Rate: ₹'+Number(o.sale_rate).toLocaleString('en-IN')+' · Total: ₹'+(Number(o.quantity)*Number(o.sale_rate)).toLocaleString('en-IN')+'<br>Status: <b>'+escapeHtml(o.status)+'</b></p>'+(o.status==='requested'?'<button class="btn" data-rs-order="'+o.id+'" data-rs-status="confirmed">Confirm request</button> <button class="btn danger" data-rs-order="'+o.id+'" data-rs-status="cancelled">Cancel & return stock</button>':o.status==='confirmed'?'<button class="btn" data-rs-order="'+o.id+'" data-rs-status="fulfilled">Mark fulfilled</button>':'')+'</div>';}).join('')||'<p class="muted">No customer resale requests yet.</p>');
    panel.querySelectorAll('[data-rs-stock]').forEach(form=>form.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(form));const {error}=await sb.from('inventory_batches').update({sale_rate:Number(v.sale_rate),sale_enabled:v.sale_enabled==='true'}).eq('id',form.dataset.rsStock);if(error){notify('Inventory settings not saved: '+error.message);return;}notify('Inventory sale settings saved.');await loadAdminInventoryAndResale();});
    panel.querySelectorAll('[data-rs-order]').forEach(b=>b.onclick=async()=>{const status=b.dataset.rsStatus;if(!confirm('Update resale request to '+status+'?'))return;const {error}=await sb.rpc('admin_update_resale_order_status',{p_order_id:b.dataset.rsOrder,p_status:status});if(error){notify('Order not updated: '+error.message);return;}notify('Resale request updated.');await loadAdminInventoryAndResale();});
  }

  // Supabase-backed admin review for farmer crop listings.
  async function loadAdminCropListings(){
    const adminPage=$('admin');
    if(!adminPage)return;
    let panel=$('rsAdminCropReview');
    if(!panel){
      panel=document.createElement('div');
      panel.id='rsAdminCropReview';
      panel.className='panel';
      const heading=adminPage.querySelector('.sectionhead');
      if(heading) heading.insertAdjacentElement('afterend',panel);
      else adminPage.prepend(panel);
    }
    if(!currentUser){
      panel.innerHTML='<h3>Shared crop listing review</h3><p class="muted">Sign in with the administrator account to review farmer submissions.</p>';
      return;
    }
    panel.innerHTML='<h3>Shared crop listing review</h3><p class="muted">Checking administrator access…</p>';
    const profileResult=await sb.from('profiles').select('role').eq('id',currentUser.id).maybeSingle();
    if(profileResult.error){
      panel.innerHTML='<h3>Shared crop listing review</h3><p class="muted">Could not verify admin access: '+escapeHtml(profileResult.error.message)+'</p>';
      return;
    }
    if(profileResult.data?.role!=='admin'){
      panel.innerHTML='<h3>Shared crop listing review</h3><p class="muted">Admin access required. Sign in with the account assigned the admin role.</p>';
      return;
    }
    const result=await sb.from('crop_listings')
      .select('id,crop,variety,quantity,unit,expected_price,village,mandal,notes,status,created_at,farmer_id')
      .eq('status','pending').order('created_at',{ascending:true});
    if(result.error){
      panel.innerHTML='<h3>Shared crop listing review</h3><p class="muted">Could not load pending listings: '+escapeHtml(result.error.message)+'</p>';
      return;
    }
    const rows=result.data||[];
    panel.innerHTML='<div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><div><h3>Shared crop listing review</h3><p class="muted">Review submissions from farmer accounts. Approved listings become visible in the buyer marketplace.</p></div><button class="btn outline" id="rsRefreshPending">Refresh</button></div>'+
      (rows.length?rows.map(x=>'<div class="card" style="margin:12px 0"><span class="tag">Pending review</span><h3>🌾 '+escapeHtml(x.crop)+(x.variety?' · '+escapeHtml(x.variety):'')+'</h3><p><b>'+escapeHtml(x.quantity)+' '+escapeHtml(x.unit)+'</b> · Expected '+(x.expected_price?'₹'+Number(x.expected_price).toLocaleString('en-IN')+' / '+escapeHtml(x.unit):'Price negotiable')+'<br>'+escapeHtml(x.village)+', '+escapeHtml(x.mandal)+(x.notes?'<br>'+escapeHtml(x.notes):'')+'<br><span class="muted">Submitted '+escapeHtml(new Date(x.created_at).toLocaleString('en-IN'))+'</span></p><div class="actions"><button class="btn" data-rs-approve="'+x.id+'">Approve & publish</button><button class="btn danger" data-rs-reject="'+x.id+'">Reject</button></div></div>').join(''):'<div class="empty">There are no pending crop listings.</div>');
    $('rsRefreshPending').onclick=loadAdminCropListings;
    panel.querySelectorAll('[data-rs-approve]').forEach(b=>b.onclick=()=>updateCropListingStatus(b.dataset.rsApprove,'approved'));
    panel.querySelectorAll('[data-rs-reject]').forEach(b=>b.onclick=()=>updateCropListingStatus(b.dataset.rsReject,'rejected'));
  }
  async function updateCropListingStatus(id,status){
    if(!currentUser){notify('Sign in as admin first.');return;}
    const action=status==='approved'?'publish this crop listing':'reject this crop listing';
    if(!confirm('Are you sure you want to '+action+'?'))return;
    const {data,error}=await sb.from('crop_listings').update({status,updated_at:new Date().toISOString()}).eq('id',id).eq('status','pending').select('id,status').maybeSingle();
    if(error){notify('Could not update listing: '+error.message);return;}
    if(!data){notify('No listing was updated. Check admin permissions and refresh.');return;}
    notify(status==='approved'?'Listing approved and published.':'Listing rejected.');
    await loadAdminCropListings();
    await loadRemoteListings();
  }
  // Supabase-backed admin review for harvester registrations.
  async function loadAdminHarvesterMachines(){
    const adminPage=$('admin');
    if(!adminPage)return;
    let panel=$('rsAdminHarvesterReview');
    if(!panel){
      panel=document.createElement('div');
      panel.id='rsAdminHarvesterReview';
      panel.className='panel';
      const cropPanel=$('rsAdminCropReview');
      if(cropPanel) cropPanel.insertAdjacentElement('afterend',panel);
      else {
        const heading=adminPage.querySelector('.sectionhead');
        if(heading) heading.insertAdjacentElement('afterend',panel);
        else adminPage.prepend(panel);
      }
    }
    panel.innerHTML='<h3>Harvester registration review</h3><p class="muted">Approve verified machine owners before their machines appear in the public harvester directory.</p><p class="muted">Loading pending registrations…</p>';
    const {data,error}=await sb.from('harvester_machines').select('id,owner_name,machine_name,crops,village,mandal,rate_per_acre,contact_phone,created_at').eq('status','pending').order('created_at',{ascending:false});
    if(error){panel.innerHTML='<h3>Harvester registration review</h3><p class="muted">Could not load registrations: '+escapeHtml(error.message)+'</p>';return;}
    const rows=data||[];
    panel.innerHTML='<div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><div><h3>Harvester registration review</h3><p class="muted">Approve verified machine owners before their machines appear in the public directory.</p></div><button class="btn outline" id="rsRefreshHarvesters">Refresh</button></div>'+
      (rows.length?rows.map(x=>'<div class="card" style="margin:12px 0"><span class="tag">Pending review</span><h3>🚜 '+escapeHtml(x.machine_name)+'</h3><p><b>'+escapeHtml(x.owner_name)+'</b><br>'+escapeHtml((x.crops||[]).join(', '))+'<br>'+escapeHtml(x.village)+', '+escapeHtml(x.mandal)+'<br>₹'+Number(x.rate_per_acre||0).toLocaleString('en-IN')+'/acre'+(x.contact_phone?'<br>Phone: '+escapeHtml(x.contact_phone):'')+'<br><span class="muted">Submitted '+escapeHtml(new Date(x.created_at).toLocaleString('en-IN'))+'</span></p><div class="actions"><button class="btn" data-rs-machine-approve="'+x.id+'">Approve machine</button><button class="btn danger" data-rs-machine-reject="'+x.id+'">Reject</button></div></div>').join(''):'<div class="empty">There are no pending harvester registrations.</div>');
    $('rsRefreshHarvesters').onclick=loadAdminHarvesterMachines;
    panel.querySelectorAll('[data-rs-machine-approve]').forEach(b=>b.onclick=()=>updateHarvesterStatus(b.dataset.rsMachineApprove,'active'));
    panel.querySelectorAll('[data-rs-machine-reject]').forEach(b=>b.onclick=()=>updateHarvesterStatus(b.dataset.rsMachineReject,'rejected'));
  }
  async function updateHarvesterStatus(id,status){
    if(!currentUser){notify('Sign in as admin first.');return;}
    const action=status==='active'?'approve this harvester registration':'reject this harvester registration';
    if(!confirm('Are you sure you want to '+action+'?'))return;
    const {data,error}=await sb.from('harvester_machines').update({status}).eq('id',id).eq('status','pending').select('id,status').maybeSingle();
    if(error){notify('Could not update harvester: '+error.message);return;}
    if(!data){notify('No registration was updated. Check admin permissions and refresh.');return;}
    notify(status==='active'?'Harvester approved and published.':'Harvester registration rejected.');
    await loadAdminHarvesterMachines();
    await loadMachines();
  }

  // Supabase-backed admin review, inspection and purchase workflow.
  async function loadAdminProcurementRequests(){
    const adminPage=$('admin'); if(!adminPage)return;
    let panel=$('rsAdminProcurementReview');
    if(!panel){panel=document.createElement('div');panel.id='rsAdminProcurementReview';panel.className='panel';const mp=$('rsAdminHarvesterReview');if(mp)mp.insertAdjacentElement('afterend',panel);else adminPage.appendChild(panel);}
    if(!currentUser){panel.innerHTML='<h3>Crop procurement</h3><p class="muted">Sign in with the administrator account.</p>';return;}
    const profile=await sb.from('profiles').select('role').eq('id',currentUser.id).maybeSingle();
    if(profile.error||profile.data?.role!=='admin'){panel.innerHTML='<h3>Crop procurement</h3><p class="muted">Admin access required.</p>';return;}
    panel.innerHTML='<h3>Crop procurement</h3><p class="muted">Loading requests…</p>';
    const [pending,approved,purchased]=await Promise.all([
      sb.from('procurement_requests').select('id,crop,quantity,unit,village,mandal,expected_price,notes,status,created_at').in('status',['submitted','inspection_scheduled']).order('created_at'),
      sb.from('procurement_requests').select('id,crop,quantity,unit,village,mandal,expected_price,notes,status,final_weight,final_rate,moisture_percent,quality_grade,inspection_notes,inspected_at,payment_status').eq('status','approved').order('created_at'),
      sb.from('procurement_requests').select('id,crop,quantity,unit,village,mandal,status,final_weight,final_rate,payment_status,payment_reference,created_at').eq('status','purchased').order('updated_at',{ascending:false})
    ]);
    if(pending.error||approved.error||purchased.error){panel.innerHTML='<h3>Crop procurement</h3><p class="muted">Could not load: '+escapeHtml((pending.error||approved.error||purchased.error).message)+'</p>';return;}
    const card=x=>'<div class="card" style="margin:12px 0"><span class="tag">'+escapeHtml(x.status)+'</span><h4>'+escapeHtml(x.crop)+' · '+escapeHtml(x.quantity)+' '+escapeHtml(x.unit)+'</h4><p>'+escapeHtml(x.village)+', '+escapeHtml(x.mandal)+(x.expected_price?'<br>Expected rate: ₹'+Number(x.expected_price).toLocaleString('en-IN')+'/'+escapeHtml(x.unit):'')+(x.notes?'<br>'+escapeHtml(x.notes):'')+'</p><div class="actions"><button class="btn" data-rs-proc-approve="'+x.id+'">Approve request</button><button class="btn danger" data-rs-proc-reject="'+x.id+'">Reject</button></div></div>';
    const inspect=x=>'<div class="card" style="margin:12px 0"><span class="tag">Approved · awaiting inspection/purchase</span><h4>'+escapeHtml(x.crop)+' · Requested '+escapeHtml(x.quantity)+' '+escapeHtml(x.unit)+'</h4><p>'+escapeHtml(x.village)+', '+escapeHtml(x.mandal)+'</p><form data-rs-inspect="'+x.id+'"><div class="formrow"><div class="field"><label>Actual weight ('+escapeHtml(x.unit)+')</label><input name="weight" type="number" min="0.01" step="0.01" required></div><div class="field"><label>Moisture (%)</label><input name="moisture" type="number" min="0" max="100" step="0.01"></div></div><div class="field"><label>Quality / grade</label><input name="grade" placeholder="e.g. FAQ / Grade A"></div><div class="field"><label>Inspection notes</label><textarea name="notes"></textarea></div><button class="btn outline">Save inspection</button></form><hr><form data-rs-purchase="'+x.id+'"><div class="formrow"><div class="field"><label>Final purchased weight ('+escapeHtml(x.unit)+')</label><input name="weight" type="number" min="0.01" step="0.01" required></div><div class="field"><label>Agreed purchase rate (₹/'+escapeHtml(x.unit)+')</label><input name="rate" type="number" min="0.01" step="0.01" required></div></div><div class="field"><label>Storage location / godown</label><input name="storage"></div><button class="btn">Confirm purchase & create inventory</button><p class="muted">This records purchase and creates stock. Payment remains Pending until separately confirmed.</p></form></div>';
    panel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><h3>Crop procurement review</h3><p class="muted">Approval is not purchase. Inspect physically before entering actual weight and quality.</p></div><button class="btn outline" id="rsRefreshProcurement">Refresh</button></div><h4>New requests</h4>'+(pending.data.length?pending.data.map(card).join(''):'<p class="muted">No new requests.</p>')+'<h4>Approved requests — inspection and purchase</h4>'+(approved.data.length?approved.data.map(inspect).join(''):'<p class="muted">No approved requests awaiting purchase.</p>')+'<h4>Purchased crops — farmer payment</h4>'+(purchased.data.length?purchased.data.map(x=>'<div class="card" style="margin:12px 0"><h4>'+escapeHtml(x.crop)+' · '+escapeHtml(x.final_weight)+' '+escapeHtml(x.unit)+'</h4><p>'+escapeHtml(x.village)+', '+escapeHtml(x.mandal)+' · Rate: ₹'+Number(x.final_rate||0).toLocaleString('en-IN')+'/'+escapeHtml(x.unit)+'<br>Total payable: <b>₹'+(Number(x.final_weight||0)*Number(x.final_rate||0)).toLocaleString('en-IN')+'</b><br>Payment status: <b>'+escapeHtml(x.payment_status)+'</b>'+(x.payment_reference?'<br>Reference: '+escapeHtml(x.payment_reference):'')+'</p>'+(x.payment_status==='pending'?'<form data-rs-payment="'+x.id+'"><div class="field"><label>UPI / bank transaction reference or cash receipt number</label><input name="reference" required maxlength="120"></div><button class="btn">Confirm farmer payment</button><p class="muted">Only submit after the farmer has actually received payment.</p></form>':'')+'</div>').join(''):'<p class="muted">No purchased crops yet.</p>');
    $('rsRefreshProcurement').onclick=loadAdminProcurementRequests;
    panel.querySelectorAll('[data-rs-proc-approve]').forEach(b=>b.onclick=()=>updateProcurementStatus(b.dataset.rsProcApprove,'approved'));
    panel.querySelectorAll('[data-rs-proc-reject]').forEach(b=>b.onclick=()=>updateProcurementStatus(b.dataset.rsProcReject,'rejected'));
    panel.querySelectorAll('[data-rs-inspect]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(f));const {error}=await sb.rpc('admin_record_procurement_inspection',{p_request_id:f.dataset.rsInspect,p_final_weight:Number(v.weight),p_moisture_percent:v.moisture===''?null:Number(v.moisture),p_quality_grade:v.grade,p_inspection_notes:v.notes});if(error){notify('Inspection not saved: '+error.message);return;}notify('Inspection details saved.');await loadAdminProcurementRequests();});
    panel.querySelectorAll('[data-rs-purchase]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(f));if(!confirm('Confirm purchase and add this quantity to Rythu Seva inventory?'))return;const {data,error}=await sb.rpc('admin_confirm_procurement_purchase',{p_request_id:f.dataset.rsPurchase,p_final_weight:Number(v.weight),p_final_rate:Number(v.rate),p_storage_location:v.storage});if(error){notify('Purchase not confirmed: '+error.message);return;}notify('Purchase confirmed. Inventory batch '+data.id+' created; payment is pending.');await loadAdminProcurementRequests();});
    panel.querySelectorAll('[data-rs-payment]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(f));if(!confirm('Confirm that the farmer has actually received this payment?'))return;const {error}=await sb.rpc('admin_mark_procurement_paid',{p_request_id:f.dataset.rsPayment,p_payment_reference:v.reference});if(error){notify('Payment status not updated: '+error.message);return;}notify('Farmer payment marked as paid.');await loadAdminProcurementRequests();await loadAdminDecisionHistory();});
  }
  // Dedicated purchased-crops and farmer-payment panel, shown at the top of Admin Dashboard.
  async function loadAdminPurchasedCrops(){
    const adminPage=$('admin'); if(!adminPage)return;
    let panel=$('rsAdminPurchasedCrops');
    if(!panel){panel=document.createElement('div');panel.id='rsAdminPurchasedCrops';panel.className='panel';panel.style.border='2px solid #238653';panel.style.marginBottom='18px';adminPage.insertAdjacentElement('afterbegin',panel);}
    if(!currentUser){panel.innerHTML='<h3>Purchased Crops & Farmer Payments</h3><p class="muted">Sign in with the administrator account.</p>';return;}
    const profile=await sb.from('profiles').select('role').eq('id',currentUser.id).maybeSingle();
    if(profile.error||profile.data?.role!=='admin'){panel.innerHTML='<h3>Purchased Crops & Farmer Payments</h3><p class="muted">Admin access required.</p>';return;}
    panel.innerHTML='<h3>Purchased Crops & Farmer Payments</h3><p class="muted">Loading purchased crop records…</p>';
    const {data,error}=await sb.from('procurement_requests')
      .select('id,crop,unit,village,mandal,final_weight,final_rate,payment_status,payment_reference,updated_at,created_at')
      .eq('status','purchased').order('updated_at',{ascending:false});
    if(error){panel.innerHTML='<h3>Purchased Crops & Farmer Payments</h3><p class="notice">Could not load purchased crops: '+escapeHtml(error.message)+'</p><button class="btn outline" id="rsRefreshPurchasedCrops">Retry</button>';$('rsRefreshPurchasedCrops').onclick=loadAdminPurchasedCrops;return;}
    panel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h3>Purchased Crops & Farmer Payments</h3><p class="muted">All procurement requests confirmed as purchased, with farmer payment status.</p></div><button class="btn outline" id="rsRefreshPurchasedCrops">Refresh purchased crops</button></div>'+
      (data&&data.length?data.map(x=>'<div class="card" style="margin:12px 0"><h4>'+escapeHtml(x.crop)+' · '+escapeHtml(x.final_weight)+' '+escapeHtml(x.unit)+'</h4><p>'+escapeHtml(x.village)+', '+escapeHtml(x.mandal)+'<br>Purchase rate: ₹'+Number(x.final_rate||0).toLocaleString('en-IN')+'/'+escapeHtml(x.unit)+'<br>Total payable: <b>₹'+(Number(x.final_weight||0)*Number(x.final_rate||0)).toLocaleString('en-IN')+'</b><br>Payment status: <b>'+escapeHtml(x.payment_status||'pending')+'</b>'+(x.payment_reference?'<br>Payment reference: '+escapeHtml(x.payment_reference):'')+'</p>'+(x.payment_status==='pending'?'<form data-rs-payment-top="'+x.id+'"><div class="field"><label>UPI / bank transaction reference or cash receipt number</label><input name="reference" required maxlength="120"></div><button class="btn">Confirm farmer payment</button><p class="muted">Only submit after the farmer has actually received payment.</p></form>':'')+'</div>').join(''):'<p class="empty">No purchased crops found yet. A request appears here only after you use “Confirm purchase & create inventory”.</p>');
    $('rsRefreshPurchasedCrops').onclick=loadAdminPurchasedCrops;
    panel.querySelectorAll('[data-rs-payment-top]').forEach(form=>form.onsubmit=async e=>{
      e.preventDefault();const v=Object.fromEntries(new FormData(form));
      if(!confirm('Confirm that the farmer has actually received this payment?'))return;
      const {error}=await sb.rpc('admin_mark_procurement_paid',{p_request_id:form.dataset.rsPaymentTop,p_payment_reference:v.reference});
      if(error){notify('Payment status not updated: '+error.message);return;}
      notify('Farmer payment marked as paid.');
      await loadAdminPurchasedCrops();await loadAdminDecisionHistory();
    });
  }

  async function updateProcurementStatus(id,status){
    if(!currentUser){notify('Sign in as admin first.');return;}
    if(!confirm('Are you sure you want to '+(status==='approved'?'approve':'reject')+' this request? Approval is not purchase or payment.'))return;
    const {data,error}=await sb.from('procurement_requests').update({status,updated_at:new Date().toISOString()}).eq('id',id).in('status',['submitted','inspection_scheduled']).select('id,status').maybeSingle();
    if(error){notify('Could not update request: '+error.message);return;}
    if(!data){notify('No request updated. Refresh and check permissions.');return;}
    notify(status==='approved'?'Request approved for inspection.':'Request rejected.');
    await loadAdminProcurementRequests();
  }


  // Admin decision history: retain visibility of approved, rejected and completed records.
  async function loadAdminDecisionHistory(){
    const adminPage=$('admin'); if(!adminPage)return;
    let panel=$('rsAdminDecisionHistory');
    if(!panel){panel=document.createElement('div');panel.id='rsAdminDecisionHistory';panel.className='panel';const proc=$('rsAdminProcurementReview');if(proc)proc.insertAdjacentElement('afterend',panel);else adminPage.appendChild(panel);}
    if(!currentUser){panel.innerHTML='<h3>Approval / rejection history</h3><p class="muted">Sign in as admin to view decisions.</p>';return;}
    const profile=await sb.from('profiles').select('role').eq('id',currentUser.id).maybeSingle();
    if(profile.error||profile.data?.role!=='admin'){panel.innerHTML='<h3>Approval / rejection history</h3><p class="muted">Admin access required.</p>';return;}
    panel.innerHTML='<h3>Approval / rejection history</h3><p class="muted">Loading decisions…</p>';
    const [crops,machines,procurement]=await Promise.all([
      sb.from('crop_listings').select('id,crop,quantity,unit,village,mandal,status,created_at,updated_at').in('status',['approved','rejected']).order('updated_at',{ascending:false}).limit(50),
      sb.from('harvester_machines').select('id,machine_name,owner_name,village,mandal,status,created_at').in('status',['active','rejected']).order('created_at',{ascending:false}).limit(50),
      sb.from('procurement_requests').select('id,crop,quantity,unit,village,mandal,status,created_at,updated_at,final_weight,final_rate,payment_status').in('status',['approved','rejected','purchased']).order('updated_at',{ascending:false}).limit(50)
    ]);
    const failed=[crops,machines,procurement].find(x=>x.error);
    if(failed){panel.innerHTML='<h3>Approval / rejection history</h3><p class="muted">Could not load decision history: '+escapeHtml(failed.error.message)+'</p><button class="btn outline" id="rsRefreshDecisionHistory">Retry</button>';$('rsRefreshDecisionHistory').onclick=loadAdminDecisionHistory;return;}
    const section=(title,rows,describe)=>'<h4>'+title+'</h4>'+(rows.length?'<div class="tablewrap"><table><thead><tr><th>Record</th><th>Details</th><th>Status</th><th>Submitted</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+escapeHtml(describe.name(x))+'</td><td>'+escapeHtml(describe.details(x))+'</td><td><b>'+escapeHtml(x.status==='active'?'approved':x.status)+'</b></td><td>'+escapeHtml(x.created_at?new Date(x.created_at).toLocaleString('en-IN'):'—')+'</td></tr>').join('')+'</tbody></table></div>':'<p class="muted">No decision records yet.</p>');
    panel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><h3>Approval / rejection history</h3><p class="muted">Recent admin decisions across crop listings, harvester registrations and procurement requests.</p></div><button class="btn outline" id="rsRefreshDecisionHistory">Refresh history</button></div>'+
      section('Crop listings',crops.data||[],{name:x=>x.crop,details:x=>x.quantity+' '+x.unit+' · '+x.village+', '+x.mandal})+
      section('Harvester registrations',machines.data||[],{name:x=>x.machine_name,details:x=>x.owner_name+' · '+x.village+', '+x.mandal})+
      section('Crop procurement',procurement.data||[],{name:x=>x.crop,details:x=>x.quantity+' '+x.unit+' · '+x.village+', '+x.mandal+(x.status==='purchased'?' · Purchased '+(x.final_weight??'')+' '+x.unit+' @ ₹'+(x.final_rate??''):'')});
    $('rsRefreshDecisionHistory').onclick=loadAdminDecisionHistory;
  }

  // Admin harvester booking review. Booking visibility is enforced by RLS;
  // status changes are additionally restricted to admins by the database policy.
  async function loadAdminHarvesterBookings(){
    const page=$('admin'); if(!page)return;
    let panel=$('rsAdminHarvesterBookings');
    if(!panel){panel=document.createElement('div');panel.id='rsAdminHarvesterBookings';panel.className='panel';const heading=page.querySelector('.sectionhead');if(heading)heading.insertAdjacentElement('afterend',panel);else page.prepend(panel);}
    if(!currentUser){panel.innerHTML='<h3>Harvester booking requests</h3><p class="muted">Sign in with the administrator account.</p>';return;}
    const profile=await sb.from('profiles').select('role').eq('id',currentUser.id).maybeSingle();
    if(profile.error||profile.data?.role!=='admin'){panel.innerHTML='<h3>Harvester booking requests</h3><p class="muted">Admin access required.</p>';return;}
    panel.innerHTML='<h3>Harvester booking requests</h3><p class="muted">Loading customer bookings…</p>';
    const result=await sb.from('harvester_bookings').select('id,machine_id,farmer_id,crop,acres,village,requested_date,notes,status,created_at').order('created_at',{ascending:false}).limit(100);
    if(result.error){panel.innerHTML='<h3>Harvester booking requests</h3><p class="notice">Could not load bookings: '+escapeHtml(result.error.message)+'</p><button class="btn outline" id="rsRefreshBookings">Retry</button>';$('rsRefreshBookings').onclick=loadAdminHarvesterBookings;return;}
    const bookings=result.data||[];
    const machineIds=[...new Set(bookings.map(x=>x.machine_id).filter(Boolean))];
    let machines=[];
    if(machineIds.length){const m=await sb.from('harvester_machines').select('id,machine_name,owner_name,contact_phone').in('id',machineIds);if(m.error){panel.innerHTML='<h3>Harvester booking requests</h3><p class="notice">Could not load machine details: '+escapeHtml(m.error.message)+'</p>';return;}machines=m.data||[];}
    const machineMap=new Map(machines.map(x=>[x.id,x]));
    panel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><h3>Harvester booking requests</h3><p class="muted">Confirm a request to approve the booking. Mark completed only after the service is delivered.</p></div><button class="btn outline" id="rsRefreshBookings">Refresh bookings</button></div>'+
      (bookings.length?bookings.map(b=>{const m=machineMap.get(b.machine_id)||{};const actions=b.status==='requested'?'<button class="btn" data-rs-booking="'+b.id+'" data-rs-booking-status="confirmed">Approve / confirm</button><button class="btn danger" data-rs-booking="'+b.id+'" data-rs-booking-status="cancelled">Reject / cancel</button>':b.status==='confirmed'?'<button class="btn" data-rs-booking="'+b.id+'" data-rs-booking-status="completed">Mark completed</button><button class="btn danger" data-rs-booking="'+b.id+'" data-rs-booking-status="cancelled">Cancel</button>':'';
        return '<div class="card" style="margin:10px 0"><b>'+escapeHtml(b.crop)+' · '+escapeHtml(b.acres)+' acres</b><p>Machine: '+escapeHtml(m.machine_name||'Machine record unavailable')+' · Owner: '+escapeHtml(m.owner_name||'—')+(m.contact_phone?'<br>Owner phone: '+escapeHtml(m.contact_phone):'')+'<br>Field: '+escapeHtml(b.village)+'<br>Requested date: '+escapeHtml(b.requested_date||'Not specified')+'<br>Status: <b>'+escapeHtml(b.status)+'</b><br>Submitted: '+escapeHtml(b.created_at?new Date(b.created_at).toLocaleString('en-IN'):'—')+(b.notes?'<br>Notes: '+escapeHtml(b.notes):'')+'</p><div class="actions">'+actions+'</div></div>';
      }).join(''):'<p class="empty">No harvester booking requests yet.</p>');
    $('rsRefreshBookings').onclick=loadAdminHarvesterBookings;
    panel.querySelectorAll('[data-rs-booking]').forEach(button=>button.onclick=async()=>{const status=button.dataset.rsBookingStatus;const prompt=status==='confirmed'?'Confirm this harvester booking?':status==='completed'?'Confirm the machinery service has been completed?':'Cancel this booking request?';if(!confirm(prompt))return;button.disabled=true;const {data,error}=await sb.from('harvester_bookings').update({status}).eq('id',button.dataset.rsBooking).in('status',status==='confirmed'?['requested']:status==='completed'?['confirmed']:['requested','confirmed']).select('id,status').maybeSingle();if(error){notify('Booking status could not be updated: '+error.message);button.disabled=false;return;}if(!data){notify('No booking was updated. Refresh and check its current status.');return;}notify('Booking status updated to '+status+'.');await loadAdminHarvesterBookings();});
  }

  async function loadAdminPayments(){
    const page=$('admin');if(!page)return;
    let panel=$('rsAdminPayments');
    if(!panel){panel=document.createElement('div');panel.id='rsAdminPayments';panel.className='panel';const heading=page.querySelector('.sectionhead');if(heading)heading.insertAdjacentElement('afterend',panel);else page.prepend(panel);}
    if(!currentUser){panel.innerHTML='<h3>UPI payment verification</h3><p class="muted">Sign in with the administrator account.</p>';return;}
    const profile=await sb.from('profiles').select('role').eq('id',currentUser.id).maybeSingle();
    if(profile.error||profile.data?.role!=='admin'){panel.innerHTML='<h3>UPI payment verification</h3><p class="muted">Admin access required.</p>';return;}
    panel.innerHTML='<h3>UPI payment verification</h3><p class="muted">Verify each credit in your bank/UPI app before marking it paid. UTR submission alone is not proof of payment.</p><p>Receiver: <b>9640621373@ybl</b></p><p>Loading payment records…</p>';
    const r=await sb.from('payment_records').select('*').order('created_at',{ascending:false}).limit(100);
    if(r.error){panel.innerHTML+='<p class="notice">Could not load payments: '+escapeHtml(r.error.message)+'</p>';return;}
    panel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><h3>UPI payment verification</h3><p class="muted">Verify the actual bank/UPI credit before confirming.</p><b>Receiver: 9640621373@ybl</b></div><button class="btn outline" id="rsRefreshPayments">Refresh</button></div>'+
      ((r.data||[]).length?(r.data||[]).map(p=>'<div class="card" style="margin:10px 0"><b>'+escapeHtml(p.payment_type==='crop_purchase'?'Crop purchase':'Harvester booking')+'</b><p>Amount: <b>₹'+Number(p.amount).toLocaleString('en-IN',{minimumFractionDigits:2})+'</b><br>Payer: '+escapeHtml(p.payer_id)+'<br>Reference: '+escapeHtml(p.reference_id)+'<br>UTR: <b>'+escapeHtml(p.utr)+'</b><br>Status: <b>'+escapeHtml(p.status)+'</b><br>Submitted: '+escapeHtml(new Date(p.created_at).toLocaleString('en-IN'))+'</p>'+(p.status==='pending_verification'?'<div class="actions"><button class="btn" data-rs-payment-review="'+p.id+'" data-rs-payment-status="paid">Verify & mark paid</button><button class="btn danger" data-rs-payment-review="'+p.id+'" data-rs-payment-status="rejected">Reject reference</button></div>':'')+'</div>').join(''):'<p class="muted">No UPI payment references submitted yet.</p>');
    $('rsRefreshPayments').onclick=loadAdminPayments;
    panel.querySelectorAll('[data-rs-payment-review]').forEach(b=>b.onclick=async()=>{const status=b.dataset.rsPaymentStatus;if(status==='paid'&&!confirm('Have you verified this exact credit in your bank/UPI account? Mark it paid?'))return;if(status==='rejected'&&!confirm('Reject this payment reference?'))return;b.disabled=true;const {error}=await sb.rpc('admin_review_upi_payment',{p_payment_id:b.dataset.rsPaymentReview,p_status:status});if(error){notify('Payment review failed: '+error.message);b.disabled=false;return;}notify('Payment marked '+status+'.');await loadAdminPayments();});
  }
  const adminShowPage=window.showPage;
  window.showPage=function(id){
    adminShowPage(id);
    if(id==='admin'){loadAdminHarvesterBookings();loadAdminPurchasedCrops();loadAdminInventoryAndResale();loadAdminCropListings();loadAdminHarvesterMachines();loadAdminProcurementRequests();loadAdminDecisionHistory();loadAdminPayments();}
  };

  const oldRenderAll=window.renderAll;
  if($('machineList'))loadMachines();

})();
