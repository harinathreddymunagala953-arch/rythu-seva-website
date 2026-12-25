/* Rythu Seva shared customer account + crop marketplace integration.
 * Requires the Supabase migrations to have been applied and RLS enabled.
 * This file intentionally uses only the publishable browser key.
 */
(() => {
  const sb = window.rythuSupabase;
  if (!sb) return;
  const $ = id => document.getElementById(id);
  let currentUser = null;
  let remoteListings = [];

  const auth = document.createElement('div');
  auth.id = 'rsAuthBar';
  auth.style.cssText = 'max-width:1180px;margin:12px auto 0;padding:0 17px;display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap';
  auth.innerHTML = `
    <span id="rsAuthState" class="muted">Not signed in</span>
    <button class="btn outline" id="rsSignIn">Sign in</button>
    <button class="btn" id="rsSignUp">Create account</button>
    <button class="btn danger" id="rsSignOut" style="display:none">Sign out</button>`;
  document.querySelector('header').insertAdjacentElement('afterend', auth);

  function authDialog(mode) {
    const form = document.createElement('form');
    form.innerHTML = `
      <div class="field"><label>Full name</label><input name="full_name" autocomplete="name" ${mode==='signup'?'required':' '}></div>
      <div class="field"><label>Email</label><input name="email" type="email" autocomplete="email" required></div>
      <div class="field"><label>Password</label><input name="password" type="password" minlength="8" autocomplete="${mode==='signup'?'new-password':'current-password'}" required></div>
      <button class="btn" style="width:100%">${mode==='signup'?'Create account':'Sign in'}</button>
      <p class="muted">Email confirmation may be required. Phone OTP is not configured yet.</p>`;
    $('modalTitle').textContent = mode==='signup'?'Create your Rythu Seva account':'Sign in to Rythu Seva';
    $('entryForm').replaceWith(form); form.id='entryForm';
    form.onsubmit = async e => {
      e.preventDefault();
      const v=Object.fromEntries(new FormData(form));
      const btn=form.querySelector('button'); btn.disabled=true; btn.textContent='Please wait…';
      try {
        if(mode==='signup') {
          const {data,error}=await sb.auth.signUp({email:v.email,password:v.password,options:{data:{full_name:v.full_name,preferred_language:'te'}}});
          if(error) throw error;
          if(data.session) notify('Account created and signed in.');
          else notify('Account created. Check your email to confirm, then sign in.');
        } else {
          const {error}=await sb.auth.signInWithPassword({email:v.email,password:v.password});
          if(error) throw error;
          notify('Signed in successfully.');
        }
        $('modal').classList.remove('open');
      } catch(err) { notify(err.message || 'Authentication failed.'); }
      finally { btn.disabled=false; btn.textContent=mode==='signup'?'Create account':'Sign in'; }
    };
    $('modal').classList.add('open');
  }
  function notify(message) {
    const t=$('toast'); t.textContent=message; t.style.display='block';
    clearTimeout(notify.timer); notify.timer=setTimeout(()=>t.style.display='none',3500);
  }
  $('rsSignIn').onclick=()=>authDialog('signin');
  $('rsSignUp').onclick=()=>authDialog('signup');
  $('rsSignOut').onclick=async()=>{const {error}=await sb.auth.signOut(); if(error)notify(error.message);};
  function showAuth(user) {
    currentUser=user;
    $('rsAuthState').textContent=user ? (user.email || 'Signed in') : 'Not signed in';
    $('rsSignIn').style.display=user?'none':'inline-block';
    $('rsSignUp').style.display=user?'none':'inline-block';
    $('rsSignOut').style.display=user?'inline-block':'none';
  }
  async function loadRemoteListings() {
    try {
      const {data,error}=await sb.from('crop_listings').select('id,crop,variety,quantity,unit,expected_price,village,mandal,notes,status,created_at,farmer_id').in('status',['approved']).order('created_at',{ascending:false});
      if(error) throw error;
      remoteListings=data||[];
      const host=$('listingList');
      if(!host) return;
      const demoNotice='<div class="notice">Only approved customer listings from the shared database are shown here. Listings you create are reviewed before publication.</div>';
      host.innerHTML=demoNotice+(remoteListings.length?remoteListings.map(x=>`
        <div class="card"><span class="tag">Verified listing status: approved</span><h3>🌾 ${escapeHtml(x.crop)}</h3>
        <p>${escapeHtml(x.quantity)} ${escapeHtml(x.unit)} · ${escapeHtml(x.village)}, ${escapeHtml(x.mandal)}<br>
        ${escapeHtml(x.notes||'')}<br><span class="price">${x.expected_price?'₹'+Number(x.expected_price).toLocaleString('en-IN')+' / '+escapeHtml(x.unit):'Price negotiable'}</span></p>
        <button class="btn" data-offer-id="${x.id}">Make an offer</button></div>`).join(''):'<div class="empty">No approved customer crop listings yet. Sign in to submit a listing for admin review.</div>');
      host.querySelectorAll('[data-offer-id]').forEach(b=>b.onclick=()=>submitOffer(b.dataset.offerId));
    } catch(e) { notify('Could not load shared crop listings: '+e.message); }
  }
  function escapeHtml(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  async function submitOffer(listingId) {
    if(!currentUser){authDialog('signin');return;}
    const listing=remoteListings.find(x=>x.id===listingId); if(!listing)return;
    const price=prompt('Enter your offer price per '+listing.unit+':'); if(price===null)return;
    const qty=prompt('Quantity wanted (maximum '+listing.quantity+' '+listing.unit+'):',String(listing.quantity)); if(qty===null)return;
    const offer_price=Number(price), quantity=Number(qty);
    if(!(offer_price>0&&quantity>0&&quantity<=Number(listing.quantity))){notify('Enter a valid price and quantity.');return;}
    const message=prompt('Optional message to farmer:')||'';
    const {error}=await sb.from('buyer_offers').insert({listing_id:listingId,buyer_id:currentUser.id,offer_price,quantity,message});
    if(error)notify('Offer could not be submitted: '+error.message); else notify('Offer submitted to the shared database.');
  }
  function openSharedListingForm() {
    if(!currentUser){authDialog('signin');return;}
    const form=document.createElement('form');
    form.innerHTML=`
      <div class="field"><label>Crop</label><select name="crop"><option>Paddy</option><option>Bengal gram</option><option>Jowar</option><option>Maize</option></select></div>
      <div class="field"><label>Variety (optional)</label><input name="variety"></div>
      <div class="formrow"><div class="field"><label>Quantity</label><input name="quantity" type="number" min="0.1" step="0.1" required></div><div class="field"><label>Unit</label><select name="unit"><option>Quintal</option><option>Kg</option><option>Tonne</option></select></div></div>
      <div class="field"><label>Expected price per unit (₹), optional</label><input name="expected_price" type="number" min="1" step="0.01"></div>
      <div class="field"><label>Village</label><input name="village" required></div>
      <div class="field"><label>Mandal</label><select name="mandal"><option>Srivella</option><option>Allagadda</option></select></div>
      <div class="field"><label>Notes</label><textarea name="notes"></textarea></div>
      <button class="btn" style="width:100%">Submit for review</button>
      <p class="muted">Your listing will remain pending until an administrator approves it.</p>`;
    $('modalTitle').textContent='Create a shared crop listing';
    $('entryForm').replaceWith(form);form.id='entryForm';
    form.onsubmit=async e=>{
      e.preventDefault();const v=Object.fromEntries(new FormData(form));
      const payload={farmer_id:currentUser.id,crop:v.crop,variety:v.variety||null,quantity:Number(v.quantity),unit:v.unit,expected_price:v.expected_price?Number(v.expected_price):null,village:v.village,mandal:v.mandal,notes:v.notes||null,status:'pending'};
      const btn=form.querySelector('button');btn.disabled=true;
      const {error}=await sb.from('crop_listings').insert(payload);
      btn.disabled=false;
      if(error)notify('Listing submission failed: '+error.message);
      else {$('modal').classList.remove('open');notify('Listing submitted. It will appear after admin approval.');}
    };
    $('modal').classList.add('open');
  }
  // Replace the local-only listing creation and buyer-offer paths with shared database operations.
  const originalOpenForm=window.openForm;
  window.openForm=function(type){if(type==='listing')return openSharedListingForm();return originalOpenForm(type);};
  window.makeOffer=function(){notify('Please select an approved shared listing to make an offer.');};
  $('cropSearch').addEventListener('input',()=>{});
  $('cropFilter').addEventListener('change',()=>{});
  sb.auth.onAuthStateChange((_event,session)=>{showAuth(session?.user||null);});
  sb.auth.getSession().then(({data})=>{showAuth(data.session?.user||null);});
  const listingButton=document.querySelector('button[onclick="openForm(\'listing\')"]');
  if(listingButton) listingButton.addEventListener('click',e=>{e.preventDefault();openSharedListingForm();});
  const originalShowPage=window.showPage;
  window.showPage=function(id){originalShowPage(id);if(id==='market')loadRemoteListings();};
  loadRemoteListings();
  window.addEventListener('focus',loadRemoteListings);
  console.info('Rythu Seva shared crop marketplace integration loaded.');
})();
