const b=(e,t)=>{const n=Number(t??5e3);return!Number.isFinite(n)||n<=0?!0:Number(e)>n},g=e=>{const t=e.paperWidth==="58mm"?"58mm":"80mm",n=t==="58mm"?210:288,a=window.open("","_blank",`width=${t==="58mm"?300:360},height=680`);if(!a)return!1;const c=e.isRtl?"rtl":"ltr",r=e.isRtl?"right":"left",l=e.isRtl?"left":"right",m=e.date||new Date().toLocaleString(),d=e.storeName||"POS Mini",i=e.items.map(o=>`
        <tr>
            <td style="text-align:${r}; padding:3px 0; vertical-align:top;">
                <div class="item-name">${s(o.name)}</div>
                <div class="item-meta">${o.quantity} × ${Number(o.price).toLocaleString()}</div>
            </td>
            <td style="text-align:${l}; padding:3px 0; vertical-align:top; white-space:nowrap; font-variant-numeric:tabular-nums;">
                ${Number(o.subtotal).toLocaleString()}
            </td>
        </tr>`).join(""),p=e.paymentStatus==="debt"?e.isRtl?"قەرز":"Credit (Debt)":e.paymentStatus==="partial"?e.isRtl?"بەشەکی":"Partial":e.isRtl?"نەقد":"Cash",u=`<!doctype html>
<html dir="${c}">
<head>
  <meta charset="utf-8" />
  <title>${s(e.transactionNumber)}</title>
  <style>
    @page { size: ${t} auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      font-family: ${e.isRtl?"Tahoma, Arial, sans-serif":"'Courier New', Courier, monospace"};
      font-size: ${t==="58mm"?"10.5px":"11.5px"};
      line-height: 1.35;
      color: #000;
      background: #fff;
      margin: 0 auto;
      padding: 6px;
      width: ${n}px;
      max-width: 100%;
    }
    .center { text-align: center; }
    .muted { color: #333; font-size: ${t==="58mm"?"9.5px":"10.5px"}; }
    .sep { border: none; border-top: 1px dashed #000; margin: 7px 0; }
    .sep-solid { border: none; border-top: 1px solid #000; margin: 7px 0; }
    .store-name { font-size: ${t==="58mm"?"14px":"16px"}; font-weight: bold; letter-spacing: 0.3px; }
    .item-name { font-weight: 600; word-break: break-word; }
    .item-meta { font-size: ${t==="58mm"?"9.5px":"10px"}; color: #444; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; }
    th { border-bottom: 1px solid #000; padding: 3px 0; font-size: 10px; text-transform: uppercase; }
    .row { display: flex; justify-content: space-between; gap: 6px; margin: 2px 0; font-variant-numeric: tabular-nums; }
    .total { font-size: ${t==="58mm"?"13.5px":"15px"}; font-weight: bold; margin: 4px 0; }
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
    <div class="store-name">${s(d)}</div>
    ${e.ledgerLabel?`<div class="muted">${s(e.ledgerLabel)}</div>`:""}
    ${e.storeAddress?`<div class="muted">${s(e.storeAddress)}</div>`:""}
    ${e.storePhone?`<div class="muted">${s(e.storePhone)}</div>`:""}
  </div>
  <hr class="sep" />
  <div class="row"><span>${e.isRtl?"ژمارەی پسوڵە":"Receipt #"}</span><span>${s(e.transactionNumber)}</span></div>
  <div class="row"><span>${e.isRtl?"بەروار":"Date"}</span><span>${s(m)}</span></div>
  ${e.cashierName?`<div class="row"><span>${e.isRtl?"کاشێر":"Cashier"}</span><span>${s(e.cashierName)}</span></div>`:""}
  ${e.customerName?`<div class="row"><span>${e.isRtl?"کڕیار":"Customer"}</span><span>${s(e.customerName)}</span></div>`:""}
  <div class="row"><span>${e.isRtl?"جۆری پارەدان":"Payment"}</span><span>${s(p)}</span></div>
  <hr class="sep-solid" />
  <table>
    <thead>
      <tr>
        <th style="text-align:${r};">${e.isRtl?"کاڵا":"Item"}</th>
        <th style="text-align:${l};">${e.isRtl?"کۆ":"Total"}</th>
      </tr>
    </thead>
    <tbody>${i}</tbody>
  </table>
  <hr class="sep-solid" />
  <div class="row total">
    <span>${e.isRtl?"کۆی گشتی":"TOTAL"}</span>
    <span>${Number(e.total).toLocaleString()} IQD</span>
  </div>
  <div class="row">
    <span>${e.isRtl?"دراو":"Paid"}</span>
    <span>${Number(e.amountPaid??0).toLocaleString()} IQD</span>
  </div>
  ${(e.change??0)>0?`<div class="row"><span>${e.isRtl?"گەڕاوە":"Change"}</span><span>${Number(e.change).toLocaleString()} IQD</span></div>`:""}
  ${(e.remainingDebt??0)>0?`<div class="row" style="font-weight:bold;"><span>${e.isRtl?"قەرزی ماوە":"Debt Due"}</span><span>${Number(e.remainingDebt).toLocaleString()} IQD</span></div>`:""}
  <hr class="sep" />
  <div class="center muted" style="margin-top:6px;">
    ${e.isRtl?"سوپاس بۆ سەردانەکەت":"Thank you for shopping with us"}
  </div>
  <div class="btns">
    <button onclick="window.print()">${e.isRtl?"چاپکردن":"Print"}</button>
    <button onclick="window.close()">${e.isRtl?"داخستن":"Close"}</button>
  </div>
  ${e.autoPrint?'<script>window.addEventListener("load", function(){ setTimeout(function(){ window.print(); }, 250); });<\/script>':""}
</body>
</html>`;return a.document.open(),a.document.write(u),a.document.close(),a.focus(),!0},h=async(e,t)=>{var n,a;try{const c=await fetch(`/api/sales/${encodeURIComponent(e)}`);if(!c.ok)return;const r=await c.json(),l=Number(r.total_amount||0);if(!(t!=null&&t.force)&&!b(l,t==null?void 0:t.receiptMinAmount)){(n=t==null?void 0:t.onSkipped)==null||n.call(t,r);return}const m=Number(r.amount_paid||0),d=r.payment_status==="paid"?0:Math.max(0,l-m);g({storeName:t==null?void 0:t.storeName,storePhone:t==null?void 0:t.storePhone,storeAddress:t==null?void 0:t.storeAddress,ledgerLabel:t!=null&&t.isRtl?"فرۆشگای سەرەکی":"Main Store",transactionNumber:r.transaction_number||e,date:r.created_at?new Date(r.created_at).toLocaleString():void 0,cashierName:r.cashier_name||void 0,customerName:r.customer_name||((a=r.debtor)==null?void 0:a.name)||void 0,paymentStatus:r.payment_status,items:(r.items||[]).map(i=>({name:i.product_name||i.name,quantity:Number(i.quantity||1),price:Number(i.unit_price||0),subtotal:Number(i.subtotal||0)})),total:l,amountPaid:m,change:Number(r.change_amount||0),remainingDebt:d,paperWidth:t==null?void 0:t.paperWidth,isRtl:t==null?void 0:t.isRtl,autoPrint:!0})}catch{}};function s(e){return String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}export{h as a,g as p,b as s};
//# sourceMappingURL=receipt-printer-Dar3nsTA.js.map
