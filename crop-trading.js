/* Private Rythu Seva crop trading ledger. Requires migration 202612260007. */
(() => {
  const sb = window.rythuSupabase;
  const rootId = 'rsCropTradingContent';
  const $ = id => document.getElementById(id);
  const money = value => '₹' + Number(value || 0).toLocaleString('en-IN', {maximumFractionDigits:2});
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  let rendering = false;

  async function render() {
    const root = $(rootId);
    if (!root || rendering || !sb) return;
    rendering = true;
    try {
      const {data:{session}} = await sb.auth.getSession();
      if (!session?.user) {
        root.innerHTML = '<p class="muted">Sign in with your administrator account to use the private crop trading ledger.</p>';
        return;
      }
      const {data:profile,error:profileError} = await sb.from('profiles').select('role').eq('id',session.user.id).maybeSingle();
      if (profileError || profile?.role !== 'admin') {
        root.innerHTML = '<p class="muted">This private trading area is available only to the Rythu Seva administrator.</p>';
        return;
      }

      const [lotResult,saleResult] = await Promise.all([
        sb.from('crop_trade_lots').select('id,buying_mode,crop,quantity,quantity_sold,remaining_quantity,farmer_name,farmer_phone,buyer_name,buyer_phone,buyer_confirmed,purchase_rate,expected_sale_rate,sale_value_total,total_expenses,expected_profit,actual_profit,purchase_date,storage_location,status,notes').order('created_at',{ascending:false}).limit(100),
        sb.from('crop_trade_sales').select('id,trade_id,quantity,sale_rate,sale_amount,buyer_name,sale_date').order('created_at',{ascending:false}).limit(100)
      ]);
      if (lotResult.error || saleResult.error) {
        const message = lotResult.error?.message || saleResult.error?.message;
        root.innerHTML = '<div class="notice">Trading database is not ready: '+esc(message)+'. Apply the new crop-trading SQL migration in Supabase, then refresh this page.</div>';
        return;
      }
      const lots = lotResult.data || [];
      const sales = saleResult.data || [];
      const remaining = lots.reduce((sum,x)=>sum+Number(x.remaining_quantity||0),0);
      const projected = lots.filter(x=>Number(x.remaining_quantity)>0).reduce((sum,x)=>sum+Number(x.expected_profit||0)*(Number(x.remaining_quantity)/Number(x.quantity)),0);
      const realised = lots.reduce((sum,x)=>sum+Number(x.actual_profit||0),0);

      root.innerHTML = `
        <p class="muted">Private admin records only. Choose the buying method for each purchased lot. Expected profit is an estimate; realised profit is calculated from recorded sales and allocated expenses.</p>
        <div class="stats" style="grid-template-columns:repeat(3,minmax(0,1fr))">
          <div class="stat"><strong>${lots.length}</strong><span>Purchase lots</span></div>
          <div class="stat"><strong>${remaining.toLocaleString('en-IN',{maximumFractionDigits:2})}</strong><span>Quintals remaining</span></div>
          <div class="stat"><strong>${money(realised)}</strong><span>Realised profit to date</span></div>
        </div>
        <div class="notice">Estimated profit on remaining stock: <b>${money(projected)}</b>. This is not guaranteed. Market price and buyer price must be verified before purchasing.</div>
        <h4>Record a crop purchase</h4>
        <form id="rsTradeLotForm" class="card" style="margin:10px 0">
          <div class="formrow">
            <div class="field"><label>Buying method</label><select name="buying_mode" id="rsTradeMode"><option value="buyer_first">Buyer confirmed before purchase</option><option value="stock_and_sell">Buy and store, sell later</option></select></div>
            <div class="field"><label>Crop</label><select name="crop"><option>Paddy</option><option>Bengal gram</option><option>Jowar</option><option>Maize</option></select></div>
          </div>
          <div class="formrow">
            <div class="field"><label>Quantity purchased (quintals)</label><input name="quantity" type="number" min="0.01" step="0.01" required></div>
            <div class="field"><label>Purchase rate (₹ / quintal)</label><input name="purchase_rate" type="number" min="0.01" step="0.01" required></div>
          </div>
          <div class="formrow">
            <div class="field"><label>Expected selling rate (₹ / quintal)</label><input name="expected_sale_rate" type="number" min="0.01" step="0.01" required></div>
            <div class="field"><label>Purchase date</label><input name="purchase_date" type="date" value="${new Date().toISOString().slice(0,10)}" required></div>
          </div>
          <div class="formrow">
            <div class="field"><label>Farmer name</label><input name="farmer_name" required></div>
            <div class="field"><label>Farmer phone</label><input name="farmer_phone" type="tel"></div>
          </div>
          <div id="rsTradeBuyerFields">
            <div class="formrow">
              <div class="field"><label>Confirmed buyer name</label><input name="buyer_name" id="rsTradeBuyerName"></div>
              <div class="field"><label>Buyer phone</label><input name="buyer_phone" type="tel"></div>
            </div>
            <label style="display:flex;gap:8px;align-items:center;margin:6px 0 12px"><input name="buyer_confirmed" type="checkbox"> Buyer and selling price confirmed before purchase</label>
          </div>
          <div class="formrow">
            <div class="field"><label>Transport cost (₹)</label><input name="transport_cost" type="number" min="0" step="0.01" value="0"></div>
            <div class="field"><label>Loading / unloading (₹)</label><input name="loading_cost" type="number" min="0" step="0.01" value="0"></div>
            <div class="field"><label>Storage cost (₹)</label><input name="storage_cost" type="number" min="0" step="0.01" value="0"></div>
            <div class="field"><label>Other expenses (₹)</label><input name="other_cost" type="number" min="0" step="0.01" value="0"></div>
          </div>
          <div class="field"><label>Storage location (if stored)</label><input name="storage_location" placeholder="Warehouse / village / yard"></div>
          <div class="field"><label>Notes / quality / moisture details</label><textarea name="notes" rows="2"></textarea></div>
          <button class="btn">Save purchase record</button>
        </form>
        <h4>Purchase lots and stock</h4>
        ${lots.length ? lots.map(x=>{
          const lotSales=sales.filter(s=>s.trade_id===x.id);
          const mode=x.buying_mode==='buyer_first'?'Buyer confirmed first':'Buy and store';
          return `<div class="card" style="margin:10px 0">
            <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(x.crop)} · ${esc(mode)}</b><span class="tag">${esc(x.status.replace('_',' '))}</span></div>
            <p>Farmer: <b>${esc(x.farmer_name)}</b> · Purchased ${esc(x.purchase_date)}<br>
            Bought: <b>${Number(x.quantity).toLocaleString('en-IN')}</b> quintals · Sold: ${Number(x.quantity_sold).toLocaleString('en-IN')} · Remaining: <b>${Number(x.remaining_quantity).toLocaleString('en-IN')}</b> quintals<br>
            Buy rate: ${money(x.purchase_rate)} / quintal · Expected sale: ${money(x.expected_sale_rate)} / quintal<br>
            Buyer: ${esc(x.buyer_name||'Not confirmed')} · Expenses: ${money(x.total_expenses)}<br>
            Expected lot profit: <b>${money(x.expected_profit)}</b> · Realised profit: <b>${money(x.actual_profit)}</b>
            ${x.storage_location?'<br>Storage: '+esc(x.storage_location):''}
            ${x.notes?'<br>Notes: '+esc(x.notes):''}</p>
            ${lotSales.length?'<details><summary>Sale history ('+lotSales.length+')</summary>'+lotSales.map(s=>'<p class="muted">'+esc(s.sale_date)+' · '+esc(s.quantity)+' qtl × '+money(s.sale_rate)+' = '+money(s.sale_amount)+(s.buyer_name?' · '+esc(s.buyer_name):'')+'</p>').join('')+'</details>':''}
            ${Number(x.remaining_quantity)>0?`<form class="formrow" data-rs-trade-sale="${x.id}">
              <div class="field"><label>Quantity sold (max ${Number(x.remaining_quantity)})</label><input name="quantity" type="number" min="0.01" max="${Number(x.remaining_quantity)}" step="0.01" required></div>
              <div class="field"><label>Actual selling rate (₹ / quintal)</label><input name="sale_rate" type="number" min="0.01" step="0.01" required></div>
              <div class="field"><label>Buyer name</label><input name="buyer_name"></div>
              <div class="field"><label>Sale date</label><input name="sale_date" type="date" value="${new Date().toISOString().slice(0,10)}" required></div>
              <div style="grid-column:1/-1"><button class="btn outline">Record sale</button></div>
            </form>`:'<p><b>Lot fully sold.</b></p>'}
          </div>`;
        }).join('') : '<p class="muted">No crop purchases recorded yet.</p>'}
      `;

      const modeSelect=$('rsTradeMode');
      const buyerFields=$('rsTradeBuyerFields');
      const buyerName=$('rsTradeBuyerName');
      const syncMode=()=>{const buyerFirst=modeSelect.value==='buyer_first';buyerFields.style.display=buyerFirst?'block':'none';buyerName.required=buyerFirst;};
      modeSelect.addEventListener('change',syncMode);syncMode();

      $('rsTradeLotForm').onsubmit=async event=>{
        event.preventDefault();
        const form=event.currentTarget, fd=new FormData(form), mode=fd.get('buying_mode');
        const buyerConfirmed=fd.get('buyer_confirmed')==='on';
        if(mode==='buyer_first' && (!buyerConfirmed || !String(fd.get('buyer_name')||'').trim())){
          alert('For buyer-first purchase, enter the buyer name and confirm that the buyer and selling price are agreed.');
          return;
        }
        const payload={
          buying_mode:mode,crop:fd.get('crop'),quantity:Number(fd.get('quantity')),
          farmer_name:String(fd.get('farmer_name')).trim(),farmer_phone:String(fd.get('farmer_phone')||'').trim()||null,
          buyer_name:String(fd.get('buyer_name')||'').trim()||null,buyer_phone:String(fd.get('buyer_phone')||'').trim()||null,buyer_confirmed:buyerConfirmed,
          purchase_rate:Number(fd.get('purchase_rate')),expected_sale_rate:Number(fd.get('expected_sale_rate')),
          purchase_date:fd.get('purchase_date'),transport_cost:Number(fd.get('transport_cost')||0),loading_cost:Number(fd.get('loading_cost')||0),
          storage_cost:Number(fd.get('storage_cost')||0),other_cost:Number(fd.get('other_cost')||0),
          storage_location:String(fd.get('storage_location')||'').trim()||null,notes:String(fd.get('notes')||'').trim()||null,
          created_by:session.user.id
        };
        const {error}=await sb.from('crop_trade_lots').insert(payload);
        if(error){alert('Could not save purchase: '+error.message);return;}
        alert('Crop purchase saved.');await render();
      };

      root.querySelectorAll('[data-rs-trade-sale]').forEach(form=>{
        form.onsubmit=async event=>{
          event.preventDefault();
          const fd=new FormData(form), quantity=Number(fd.get('quantity')), rate=Number(fd.get('sale_rate'));
          if(!confirm('Record sale of '+quantity+' quintals at ₹'+rate+' per quintal?'))return;
          const {error}=await sb.rpc('admin_record_crop_trade_sale',{
            p_trade_id:form.dataset.rsTradeSale,p_quantity:quantity,p_sale_rate:rate,
            p_buyer_name:String(fd.get('buyer_name')||'').trim()||null,p_sale_date:fd.get('sale_date')
          });
          if(error){alert('Could not record sale: '+error.message);return;}
          alert('Sale recorded and remaining stock updated.');await render();
        };
      });
    } catch(error) {
      root.innerHTML='<div class="notice">Could not load crop trading: '+esc(error.message)+'</div>';
    } finally { rendering=false; }
  }

  if (sb) {
    sb.auth.onAuthStateChange(()=>{ if($('admin')?.classList.contains('active')) setTimeout(render,0); });
    const baseShowPage=window.showPage;
    if(typeof baseShowPage==='function') window.showPage=function(id){baseShowPage(id);if(id==='admin')render();};
  }
  window.addEventListener('focus',()=>{if($('admin')?.classList.contains('active'))render();});
  console.info('Rythu Seva private crop trading module loaded.');
})();
