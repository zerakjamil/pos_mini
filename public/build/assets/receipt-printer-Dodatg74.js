const d=t=>{const e=window.open("","_blank","width=360,height=640");if(!e)return;const i=t.isRtl?"rtl":"ltr",a=t.isRtl?"right":"left",n=t.isRtl?"left":"right",l=t.date||new Date().toLocaleString(),o=t.storeName||"POS Mini",c=t.items.map(m=>`
        <tr>
            <td style="text-align:${a}; padding:4px 0;">${s(m.name)}</td>
            <td style="text-align:center; padding:4px 4px;">${m.quantity}</td>
            <td style="text-align:${n}; padding:4px 0; font-variant-numeric:tabular-nums;">${Number(m.subtotal).toLocaleString()}</td>
        </tr>`).join(""),r=`<!doctype html>
<html dir="${i}">
<head>
  <meta charset="utf-8" />
  <title>${s(t.transactionNumber)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    body {
      font-family: Arial, Tahoma, sans-serif;
      font-size: 12px;
      color: #111;
      margin: 0 auto;
      padding: 8px;
      max-width: 300px;
    }
    .center { text-align: center; }
    .muted { color: #555; font-size: 11px; }
    hr { border: none; border-top: 1px dashed #999; margin: 8px 0; }
    table { width: 100%; border-collapse: collapse; }
    th { border-bottom: 1px solid #333; padding-bottom: 4px; font-size: 11px; }
    .row { display: flex; justify-content: space-between; margin: 3px 0; font-variant-numeric: tabular-nums; }
    .total { font-size: 15px; font-weight: bold; }
    .btns { margin-top: 14px; display: flex; gap: 8px; justify-content: center; }
    button { padding: 6px 14px; cursor: pointer; font-size: 12px; }
    @media print { .btns { display: none; } }
  </style>
</head>
<body>
  <div class="center">
    <div style="font-size:16px; font-weight:bold;">${s(o)}</div>
    ${t.ledgerLabel?`<div class="muted">${s(t.ledgerLabel)}</div>`:""}
    ${t.storePhone?`<div class="muted">${s(t.storePhone)}</div>`:""}
    ${t.storeAddress?`<div class="muted">${s(t.storeAddress)}</div>`:""}
  </div>
  <hr />
  <div class="row"><span>#</span><span>${s(t.transactionNumber)}</span></div>
  <div class="row"><span>${t.isRtl?"بەروار":"Date"}</span><span>${s(l)}</span></div>
  ${t.customerName?`<div class="row"><span>${t.isRtl?"کڕیار":"Customer"}</span><span>${s(t.customerName)}</span></div>`:""}
  <hr />
  <table>
    <thead>
      <tr>
        <th style="text-align:${a};">${t.isRtl?"بڕگە":"Item"}</th>
        <th style="text-align:center;">${t.isRtl?"ژ":"Qty"}</th>
        <th style="text-align:${n};">${t.isRtl?"کۆ":"Total"}</th>
      </tr>
    </thead>
    <tbody>${c}</tbody>
  </table>
  <hr />
  <div class="row total">
    <span>${t.isRtl?"کۆی گشتی":"Total"}</span>
    <span>${Number(t.total).toLocaleString()} IQD</span>
  </div>
  <div class="row">
    <span>${t.isRtl?"دراو":"Paid"}</span>
    <span>${Number(t.amountPaid??0).toLocaleString()} IQD</span>
  </div>
  ${(t.change??0)>0?`<div class="row"><span>${t.isRtl?"گەڕاوە":"Change"}</span><span>${Number(t.change).toLocaleString()} IQD</span></div>`:""}
  ${(t.remainingDebt??0)>0?`<div class="row" style="font-weight:bold; color:#b91c1c;"><span>${t.isRtl?"قەرزی ماوە":"Debt Due"}</span><span>${Number(t.remainingDebt).toLocaleString()} IQD</span></div>`:""}
  <hr />
  <div class="center muted">${t.isRtl?"سوپاس بۆ کڕینەکەت":"Thank you for your purchase"}</div>
  <div class="btns">
    <button onclick="window.print()">${t.isRtl?"چاپکردن":"Print"}</button>
    <button onclick="window.close()">${t.isRtl?"داخستن":"Close"}</button>
  </div>
</body>
</html>`;e.document.open(),e.document.write(r),e.document.close(),e.focus()},p=async(t,e)=>{var i;try{const a=await fetch(`/api/sales/${encodeURIComponent(t)}`);if(!a.ok)return;const n=await a.json(),l=Number(n.total_amount||0),o=Number(n.amount_paid||0),c=n.payment_status==="paid"?0:Math.max(0,l-o);d({storeName:e==null?void 0:e.storeName,storePhone:e==null?void 0:e.storePhone,storeAddress:e==null?void 0:e.storeAddress,ledgerLabel:e!=null&&e.isRtl?"فرۆشگای سەرەکی":"Main Store",transactionNumber:n.transaction_number||t,date:n.created_at?new Date(n.created_at).toLocaleString():void 0,customerName:n.customer_name||((i=n.debtor)==null?void 0:i.name)||void 0,items:(n.items||[]).map(r=>({name:r.product_name||r.name,quantity:Number(r.quantity||1),price:Number(r.unit_price||0),subtotal:Number(r.subtotal||0)})),total:l,amountPaid:o,change:Number(n.change_amount||0),paymentStatus:n.payment_status,remainingDebt:c,isRtl:e==null?void 0:e.isRtl})}catch{}};function s(t){return String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}export{p as a,d as p};
//# sourceMappingURL=receipt-printer-Dodatg74.js.map
