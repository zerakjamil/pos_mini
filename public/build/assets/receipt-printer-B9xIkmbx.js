const v=(e,t)=>{const r=Number(t??5e3);return!Number.isFinite(r)||r<=0?!0:Number(e)>r},u=(e,t)=>{const r=e.paperWidth==="58mm"?"58mm":"80mm",a=r==="58mm"?210:288,n=e.isRtl!==!1,i=n?"rtl":"ltr",s=n?"right":"left",o=n?"left":"right",l=e.date||new Date().toLocaleString(),b=e.storeName||"مارکێت شەهیدان",h=n?"کگم":"kg",g=(m,$)=>{const d=Number(m||0);return $==="kg"?`${d.toFixed(3).replace(/\.?0+$/,"")||"0"} ${h}`:String(Math.round(d))},f=e.items.map(m=>`
        <tr>
            <td style="text-align:${s}; padding:3px 0; vertical-align:top;">
                <div class="item-name">${c(m.name)}</div>
                <div class="item-meta" style="text-align:${s};"><span dir="ltr">${c(g(m.quantity,m.unitType))} × ${Number(m.price).toLocaleString()}</span></div>
            </td>
            <td style="text-align:${o}; padding:3px 0; vertical-align:top; white-space:nowrap; font-variant-numeric:tabular-nums;" dir="ltr">
                ${Number(m.subtotal).toLocaleString()}
            </td>
        </tr>`).join(""),y=e.paymentStatus==="debt"?n?"قەرز":"Credit (Debt)":e.paymentStatus==="partial"?n?"بەشەکی":"Partial":n?"نەقد":"Cash";return`<!doctype html>
<html dir="${i}">
<head>
  <meta charset="utf-8" />
  <title>${c(e.transactionNumber)}</title>
  <style>
    @page { size: ${r} auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      font-family: ${n?"'Geeza Pro', Tahoma, Arial, sans-serif":"'Courier New', Courier, monospace"};
      font-size: ${r==="58mm"?"10.5px":"11.5px"};
      line-height: 1.4;
      color: #000;
      background: #fff;
      margin: 0 auto;
      padding: 6px;
      width: ${a}px;
      max-width: 100%;
    }
    .center { text-align: center; }
    .muted { color: #333; font-size: ${r==="58mm"?"9.5px":"10.5px"}; }
    .sep { border: none; border-top: 1px dashed #000; margin: 7px 0; }
    .sep-solid { border: none; border-top: 1px solid #000; margin: 7px 0; }
    .store-name { font-size: ${r==="58mm"?"16px":"18px"}; font-weight: bold; }
    .item-name { font-weight: 600; word-break: break-word; }
    .item-meta { font-size: ${r==="58mm"?"9.5px":"10px"}; color: #444; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; }
    th { border-bottom: 1px solid #000; padding: 3px 0; font-size: 10.5px; }
    .row { display: flex; justify-content: space-between; gap: 6px; margin: 2px 0; font-variant-numeric: tabular-nums; }
    .total { font-size: ${r==="58mm"?"13.5px":"15px"}; font-weight: bold; margin: 4px 0; }
    .btns { margin-top: 14px; display: flex; gap: 8px; justify-content: center; }
    button { padding: 6px 14px; cursor: pointer; font-size: 12px; border: 1px solid #333; background: #fff; }
    @media print {
      body { width: 100%; padding: 0; margin: 0; }
      .btns { display: none; }
    }
  </style>
</head>
<body>
  <div class="center">
    <div class="store-name">${c(b)}</div>
    ${e.storeAddress?`<div class="muted" dir="ltr">${c(e.storeAddress)}</div>`:""}
    ${e.ledgerLabel?`<div class="muted">${c(e.ledgerLabel)}</div>`:""}
    ${e.storePhone?`<div class="muted" dir="ltr">${c(e.storePhone)}</div>`:""}
  </div>
  <hr class="sep" />
  <div class="row"><span>${n?"ژمارەی پسوڵە":"Receipt #"}</span><span dir="ltr">${c(e.transactionNumber)}</span></div>
  <div class="row"><span>${n?"بەروار":"Date"}</span><span dir="ltr">${c(l)}</span></div>
  ${e.cashierName?`<div class="row"><span>${n?"کاشێر":"Cashier"}</span><span>${c(e.cashierName)}</span></div>`:""}
  ${e.customerName?`<div class="row"><span>${n?"کڕیار":"Customer"}</span><span>${c(e.customerName)}</span></div>`:""}
  <div class="row"><span>${n?"جۆری پارەدان":"Payment"}</span><span>${c(y)}</span></div>
  <hr class="sep-solid" />
  <table>
    <thead>
      <tr>
        <th style="text-align:${s};">${n?"کاڵا":"Item"}</th>
        <th style="text-align:${o};">${n?"کۆ (دینار)":"Total"}</th>
      </tr>
    </thead>
    <tbody>${f}</tbody>
  </table>
  <hr class="sep-solid" />
  <div class="row total">
    <span>${n?"کۆی گشتی":"TOTAL"}</span>
    <span dir="ltr">${Number(e.total).toLocaleString()} IQD</span>
  </div>
  <div class="row">
    <span>${n?"پارەی دراو":"Paid"}</span>
    <span dir="ltr">${Number(e.amountPaid??0).toLocaleString()} IQD</span>
  </div>
  ${(e.change??0)>0?`<div class="row"><span>${n?"پارەی گەڕاوە":"Change"}</span><span dir="ltr">${Number(e.change).toLocaleString()} IQD</span></div>`:""}
  ${(e.remainingDebt??0)>0?`<div class="row" style="font-weight:bold;"><span>${n?"قەرزی ماوە":"Debt Due"}</span><span dir="ltr">${Number(e.remainingDebt).toLocaleString()} IQD</span></div>`:""}
  ${(e.customerTotalDebt??0)>0?`<div class="row" style="font-weight:bold;"><span>${n?"کۆی گشتی قەرز":"Total Balance"}</span><span dir="ltr">${Number(e.customerTotalDebt).toLocaleString()} IQD</span></div>`:""}
  <hr class="sep" />
  <div class="center" style="margin-top:6px; font-weight:600;">
    ${n?"سوپاس بۆ سەردانەکەت":"Thank you for shopping with us"}
  </div>
  ${n?'<div class="center muted" dir="ltr" style="margin-top:2px;">Thank you for shopping with us</div>':""}
  ${t?`<div class="btns">
    <button onclick="window.print()">${n?"چاپکردن":"Print"}</button>
    <button onclick="window.close()">${n?"داخستن":"Close"}</button>
  </div>`:""}
</body>
</html>`},p="pos-mini-receipt-print-frame",w=e=>{var t;try{const r=document.getElementById(p);r&&r.remove();const a=document.createElement("iframe");a.id=p,a.style.position="fixed",a.style.right="0",a.style.bottom="0",a.style.width="0",a.style.height="0",a.style.border="0",a.setAttribute("aria-hidden","true"),document.body.appendChild(a);const n=(t=a.contentWindow)==null?void 0:t.document;if(!n||!a.contentWindow)return a.remove(),!1;n.open(),n.write(e),n.close();const i=a.contentWindow;let s=!1;const o=()=>{if(!s){s=!0;try{i.focus(),i.print()}catch(l){console.error("Receipt print error:",l)}setTimeout(()=>{a.remove()},6e4)}};return a.onload=()=>setTimeout(o,120),setTimeout(o,350),!0}catch(r){return console.error("Iframe print failed:",r),!1}},N=e=>{if(e.preferPopup){const t=e.paperWidth==="58mm"?"58mm":"80mm",r=window.open("","_blank",`width=${t==="58mm"?300:360},height=680`);if(r)return r.document.open(),r.document.write(u(e,!0)),r.document.close(),r.focus(),e.autoPrint&&setTimeout(()=>{try{r.print()}catch{}},250),!0}return w(u(e,!1))};function x(){const e={"Content-Type":"application/json",Accept:"application/json","X-Requested-With":"XMLHttpRequest"},t=document.querySelector('meta[name="csrf-token"]');t!=null&&t.content&&(e["X-CSRF-TOKEN"]=t.content);const r=document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);return r!=null&&r[1]&&(e["X-XSRF-TOKEN"]=decodeURIComponent(r[1])),e}const k=async e=>{try{const t=await fetch("/sales/print-direct",{method:"POST",credentials:"same-origin",headers:x(),body:JSON.stringify({transaction_number:e.transactionNumber,date:e.date,store_name:e.storeName,store_subtitle:e.storeAddress,store_phone:e.storePhone,cashier_name:e.cashierName,customer_name:e.customerName,payment_status:e.paymentStatus||"paid",paper_width:e.paperWidth||"80mm",total:Number(e.total||0),amount_paid:Number(e.amountPaid??0),change:Number(e.change??0),debt_due:Number(e.remainingDebt??0),customer_total_debt:Number(e.customerTotalDebt??0),items:e.items.map(r=>({name:r.name,quantity:Number(r.quantity||1),unit_type:r.unitType==="kg"?"kg":"piece",price:Number(r.price||0),subtotal:Number(r.subtotal||0)}))})});if(!t.ok){let r=`HTTP ${t.status}`;try{const a=await t.json();a!=null&&a.error&&(r=String(a.error))}catch{}return{ok:!1,fallback:!0,error:r}}return await t.json()}catch(t){return{ok:!1,fallback:!0,error:t instanceof Error?t.message:"Network error"}}},_=(e,t)=>{var i;const r=Number(e.total_amount||0),a=Number(e.amount_paid||0),n=e.debt_due!==void 0?Number(e.debt_due||0):e.payment_status==="paid"?0:Math.max(0,r-a);return{storeName:t==null?void 0:t.storeName,storePhone:t==null?void 0:t.storePhone,storeAddress:t==null?void 0:t.storeAddress,ledgerLabel:(t==null?void 0:t.ledgerLabel)??((t==null?void 0:t.isRtl)===!1?"Main Store":"فرۆشگای سەرەکی"),transactionNumber:e.transaction_number,date:e.created_at?new Date(e.created_at).toLocaleString():void 0,cashierName:e.cashier_name||void 0,customerName:e.customer_name||((i=e.debtor)==null?void 0:i.name)||void 0,paymentStatus:e.payment_status,items:(e.items||[]).map(s=>({name:s.product_name||s.name||"",quantity:Number(s.quantity||1),unitType:s.unit_type==="kg"?"kg":"piece",price:Number(s.unit_price||0),subtotal:Number(s.subtotal||0)})),total:r,amountPaid:a,change:Number(e.change_amount||0),remainingDebt:n,customerTotalDebt:e.customer_total_debt!==void 0?Number(e.customer_total_debt||0):void 0,paperWidth:t==null?void 0:t.paperWidth,isRtl:t==null?void 0:t.isRtl,autoPrint:!0,preferPopup:t==null?void 0:t.preferPopup}},P=async(e,t)=>{var r,a,n;try{const i=await fetch(`/sales/receipt/${encodeURIComponent(e)}`,{credentials:"same-origin",headers:{Accept:"application/json"}});if(!i.ok)return(r=t==null?void 0:t.onError)==null||r.call(t,`HTTP ${i.status}`),!1;const s=await i.json(),o=Number(s.total_amount||0);return!(t!=null&&t.force)&&!v(o,t==null?void 0:t.receiptMinAmount)?((a=t==null?void 0:t.onSkipped)==null||a.call(t,s),!1):N(_(s,t))}catch(i){return console.error("Failed to fetch receipt:",i),(n=t==null?void 0:t.onError)==null||n.call(t,i instanceof Error?i.message:"Network error"),!1}};function c(e){return String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}export{k as a,_ as b,P as c,N as p,v as s};
//# sourceMappingURL=receipt-printer-B9xIkmbx.js.map
