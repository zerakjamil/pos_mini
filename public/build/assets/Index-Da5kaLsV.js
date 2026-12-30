import{u as L,r as k,j as t,L as G,$ as Y,S as B}from"./app-EQYQEmuZ.js";import{d as M}from"./dayjs.min-CqZTgSiH.js";import{A as K}from"./app-layout-CNTGh54q.js";import _ from"./ReportTable-HYB2SY2d.js";import{f as o,a as v}from"./formatters-D4l3l5B6.js";import{T as O}from"./index-DWpCwk2N.js";import{S as R}from"./index-sUc6blEi.js";import{D as E}from"./index-CoWMzw5s.js";import{B as z}from"./button-VoDQ6fQZ.js";import{R as q}from"./PrinterOutlined-DdjSsZ5E.js";import{T as N,C as i}from"./index-BP8UZ7kS.js";import{F as D}from"./Table-BHV7KQYg.js";import{T as w}from"./index--tMJglIL.js";import{A as F}from"./index-CZDRNFRN.js";import{R as H,C as p}from"./row-BdbB5JLN.js";import{S as m}from"./index-Bbm905pB.js";/* empty css            */import"./button-DHnwGi3F.js";import"./index-MfjbHkXn.js";import"./createLucideIcon-DTnmlfOM.js";import"./index-BV8Rwit8.js";import"./index-Dmhbzi5O.js";import"./index-eJgnQ6EQ.js";import"./getAllowClear-DzzSs9Wl.js";import"./AntdIcon-DQzuVevL.js";import"./useVariants-kE2IEneX.js";import"./useSize-DbLiFbsV.js";import"./colors-C-JG_WfQ.js";import"./useZIndex-DlUhypDn.js";import"./styleChecker-r3ZPxe3y.js";import"./KeyCode-aW0PU4R2.js";import"./TextArea-w9cZDCwE.js";import"./useCSSVarCls-C687W9Q5.js";import"./LoadingOutlined-DxMxjbSj.js";import"./PurePanel-Diu6N2iU.js";import"./Overflow-CmvWH4GE.js";import"./useIcons-DimEXdVz.js";import"./DownOutlined-yKX8kEus.js";import"./SearchOutlined-BfgD0sQY.js";import"./Skeleton-Cu7fQY_i.js";import"./EllipsisOutlined-BjoZ4UwD.js";import"./index-DxurM8Pc.js";import"./index-Dd4RU_Am.js";import"./dropdown-DdYwNcUL.js";import"./useBreakpoint-hwiAfRfc.js";import"./Input-BgEzEknT.js";import"./useClosable-CZqmgAl_.js";import"./CheckCircleFilled-B1DXjCpr.js";import"./ExclamationCircleFilled-gOeZAM3d.js";import"./InfoCircleFilled-BAfBkSs9.js";import"./index-CeBMlOmr.js";const U=()=>({printReport:(n,l)=>{const e=window.open("","_blank");if(!e)return;const j=n==="daily"?"Daily Sales Report":n==="weekly"?"Weekly Sales Report":"Monthly Sales Report",d=l.reduce((s,h)=>s+h.total_revenue,0),x=l.reduce((s,h)=>s+h.gross_profit,0),u=l.reduce((s,h)=>s+h.cost_of_goods,0),b=d>0?x/d:0;let f=`
      <html>
      <head>
        <title>${j}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          h1 { text-align: center; color: #1890ff; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ddd; padding: 8px; }
          th { background-color: #f2f2f2; font-weight: bold; text-align: left; }
          .summary { margin-top: 20px; font-weight: bold; }
          .print-date { text-align: right; margin-bottom: 20px; }
          .formula-box { border: 1px solid #ddd; padding: 10px; margin: 10px 0; background-color: #f9f9f9; }
          .currency { text-align: right; }
          .percent { text-align: right; }
          .count { text-align: center; }
          tfoot td { font-weight: bold; background-color: #f9f9f9; }
        </style>
      </head>
      <body>
        <div class="print-date">Generated: ${new Date().toLocaleString()}</div>
        <h1>${j}</h1>

        <div class="formula-box">
          <h3>How Profits Are Calculated:</h3>
          <p>• <strong>Cost of Goods</strong> = (Batch Price ÷ Units per Batch) × Quantity Sold</p>
          <p>• <strong>Gross Profit</strong> = Total Revenue − Cost of Goods</p>
          <p>• <strong>Profit Margin</strong> = (Gross Profit ÷ Total Revenue) × 100%</p>
        </div>

        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Sales Count</th>
              <th>Total Revenue</th>
              <th>Cost of Goods</th>
              <th>Gross Profit</th>
              <th>Profit Margin</th>
            </tr>
          </thead>
          <tbody>
    `;l.forEach(s=>{f+=`
        <tr>
            <td>${s.date}</td>
            <td class="count">${s.sales_count.toLocaleString("en-US")}</td>
            <td class="currency">${o(s.total_revenue)}</td>
            <td class="currency">${o(s.cost_of_goods)}</td>
            <td class="currency">${o(s.gross_profit)}</td>
            <td class="percent">${v(s.profit_margin)}</td>
        </tr>
      `}),f+=`
        </tbody>
        <tfoot>
            <tr>
                <td colspan="2">Total</td>
                <td class="currency">${o(d)}</td>
                <td class="currency">${o(u)}</td>
                <td class="currency">${o(x)}</td>
                <td class="percent">${v(b)}</td>
            </tr>
        </tfoot>
        </table>
        <div class="summary">
            <p>Total Revenue: ${o(d)}</p>
            <p>Total Cost: ${o(u)}</p>
            <p>Total Profit: ${o(x)}</p>
            <p>Average Profit Margin: ${v(b)}</p>
        </div>
      </body>
      </html>
    `,e.document.write(f),e.document.close(),e.focus(),setTimeout(()=>{e.print()},250)}}),{Title:W,Text:Q}=O,{RangePicker:J}=E,Wt=({filters:P,mainStore:n,cardStore:l})=>{const{t:e}=L(),{printReport:j}=U(),[d,x]=k.useState("main"),[u,b]=k.useState("daily"),f=[{title:e("dashboard.title"),href:route("dashboard")},{title:e("reports.title"),href:route("reports.index")}],s=r=>{!r||!r[0]||!r[1]||B.get(route("reports.index"),{start_date:r[0].format("YYYY-MM-DD"),end_date:r[1].format("YYYY-MM-DD")},{preserveState:!0,preserveScroll:!0})},A=(d==="main"?n:l)[u]||[],I=()=>{j(u,A)},S=r=>{const c=r.reduce((g,y)=>g+Number(y.total_revenue||0),0),a=r.reduce((g,y)=>g+Number(y.cost_of_goods||0),0),$=r.reduce((g,y)=>g+Number(y.gross_profit||0),0);return{totalRevenue:c,totalCost:a,totalProfit:$,avgMargin:c>0?$/c:0}},C=(r,c)=>t.jsxs(H,{gutter:[16,16],className:"mb-4",children:[t.jsx(p,{xs:12,md:6,children:t.jsx(i,{size:"small",children:t.jsx(m,{title:e("reports.summary.totalRevenue"),value:r.total_revenue,precision:0,formatter:a=>o(a)})})}),t.jsx(p,{xs:12,md:6,children:t.jsx(i,{size:"small",children:t.jsx(m,{title:e("reports.summary.costOfGoods"),value:r.cost_of_goods,precision:0,formatter:a=>o(a)})})}),t.jsx(p,{xs:12,md:6,children:t.jsx(i,{size:"small",children:t.jsx(m,{title:e("reports.summary.grossProfit"),value:r.gross_profit,precision:0,valueStyle:{color:c},formatter:a=>o(a)})})}),t.jsx(p,{xs:12,md:6,children:t.jsx(i,{size:"small",children:t.jsx(m,{title:e("reports.summary.profitMargin"),value:r.profit_margin,formatter:a=>v(a)})})}),t.jsx(p,{xs:12,md:8,children:t.jsx(i,{size:"small",children:t.jsx(m,{title:e("reports.cashCollected","Cash Collected"),value:r.cash_collected,precision:0,formatter:a=>o(a)})})}),t.jsx(p,{xs:12,md:8,children:t.jsx(i,{size:"small",children:t.jsx(m,{title:e("reports.outstandingDebt","Outstanding Debt"),value:r.outstanding_debt,precision:0,valueStyle:{color:r.outstanding_debt>0?"#b91c1c":"#047857"},formatter:a=>o(a)})})}),t.jsx(p,{xs:12,md:8,children:t.jsx(i,{size:"small",children:t.jsx(m,{title:e("reports.table.salesCount"),value:r.sales_count})})})]}),T=r=>t.jsx(N,{activeKey:u,onChange:c=>b(c),items:[{key:"daily",label:e("reports.tabs.daily"),children:t.jsx(_,{data:r.daily,summary:S(r.daily)})},{key:"weekly",label:e("reports.tabs.weekly"),children:t.jsx(_,{data:r.weekly,summary:S(r.weekly)})},{key:"monthly",label:e("reports.tabs.monthly"),children:t.jsx(_,{data:r.monthly,summary:S(r.monthly)})}]});return t.jsxs(K,{breadcrumbs:f,children:[t.jsx(G,{title:e("reports.salesReports")}),t.jsxs("div",{className:"flex h-full flex-1 flex-col gap-4 p-4",children:[t.jsxs("div",{className:"flex flex-wrap items-center justify-between gap-3",children:[t.jsxs("div",{children:[t.jsx(W,{level:3,style:{marginBottom:2},children:e("reports.salesReports")}),t.jsx(Q,{type:"secondary",children:e("reports.separateLedgerNote","Main Store (partners) and Card Store (100% owner) are calculated strictly separately.")})]}),t.jsxs(R,{wrap:!0,children:[t.jsx(J,{value:[M(P.start_date),M(P.end_date)],onChange:s,allowClear:!1}),t.jsx(z,{type:"primary",icon:t.jsx(q,{}),onClick:I,children:e("reports.printReport")})]})]}),t.jsx(N,{activeKey:d,onChange:r=>x(r),type:"card",items:[{key:"main",label:t.jsxs(R,{children:[t.jsx(w,{color:"blue",style:{margin:0},children:e("ledgers.main","Main Store")}),t.jsx("span",{children:e("reports.mainStoreTab","Partners Profit")})]}),children:t.jsxs("div",{className:"space-y-4",children:[C(n.summary,"#1d4ed8"),t.jsx(i,{size:"small",title:e("storeSettings.partnersTitle","Main Store Profit Split (Partners)"),extra:t.jsx(Y,{href:route("settings.store"),children:t.jsx(z,{size:"small",children:e("common.edit")})}),children:t.jsx(D,{size:"small",rowKey:"name",pagination:!1,dataSource:n.partners,columns:[{title:e("storeSettings.partnerName","Partner"),dataIndex:"name"},{title:e("reports.sharePercent","Share"),dataIndex:"percent",align:"right",render:r=>`${r}%`},{title:e("reports.shareAmount","Profit Share"),dataIndex:"share_amount",align:"right",render:r=>t.jsx("strong",{className:"tabular-nums text-blue-700",children:o(r)})}]})}),t.jsx(i,{size:"small",children:T(n)})]})},{key:"cards",label:t.jsxs(R,{children:[t.jsx(w,{color:"green",style:{margin:0},children:e("ledgers.cards","Card Store")}),t.jsx("span",{children:e("reports.cardStoreTab","100% Owner Profit")})]}),children:t.jsxs("div",{className:"space-y-4",children:[t.jsx(F,{type:"success",showIcon:!0,message:e("cards.ownerOnlyNotice","Card Store profit is 100% yours (separate pocket money) and is excluded from Main Store partner calculations.")}),C(l.summary,"#047857"),t.jsx(i,{size:"small",title:e("cards.byProviderTitle","Profit by Provider"),children:t.jsx(D,{size:"small",rowKey:"provider",pagination:!1,dataSource:l.byProvider,locale:{emptyText:e("cards.noSales","No card sales in this date range.")},columns:[{title:e("cards.fields.provider","Provider"),dataIndex:"provider",render:r=>t.jsx(w,{color:"green",children:r})},{title:e("cashier.cart.quantity"),dataIndex:"quantity_sold",align:"right"},{title:e("reports.summary.totalRevenue"),dataIndex:"total_revenue",align:"right",render:r=>o(r)},{title:e("cards.fields.costPrice","Cost"),dataIndex:"total_cost",align:"right",render:r=>o(r)},{title:e("reports.summary.grossProfit"),dataIndex:"total_profit",align:"right",render:r=>t.jsx("strong",{className:"tabular-nums text-emerald-700",children:o(r)})}]})}),t.jsx(i,{size:"small",children:T(l)})]})}]})]})]})};export{Wt as default};
//# sourceMappingURL=Index-Da5kaLsV.js.map
