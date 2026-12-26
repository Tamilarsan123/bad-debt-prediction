const $=id=>document.getElementById(id)
let config, result
const labels=['Customer ID','Details','Risk score','Interval','Verdict']
const percent=x=>(100*x).toFixed(2)+'%'
for(let i=0;i<44;i++){
 $('waves').innerHTML+=`<path d="M0 ${190+i*2} C240 ${300-i*6} 280 ${-130+i*9} 470 120 S660 ${-50+i*7} 760 ${60+i*4}" fill="none" stroke="#53eedc" opacity="${.17+i*.009}"/>`
}
$('stats').innerHTML=[['Accuracy',76.60],['ROC AUC',75.712],['Recall',59.41],['Precision',19.99]].map(([label,v])=>`<div class="stat">${label}<b>${label==='ROC AUC'?'0.7571':v.toFixed(2)+'%'}</b></div><progress max="100" value="${v}"></progress>`).join('')
function show(n){
 $('steps').innerHTML=labels.map((l,i)=>`<div class="step ${i===n?'active':i<n?'done':''}"><i>${i<n?'✓':i+1}</i><span>${l}</span></div>`).join('<div class="line"></div>')
 const r=result
 if(n===0 && document.querySelector(".number"))result=null
 let html=`<small>STEP 0${n+1} / 05 ${n?' &nbsp; · &nbsp; ID '+r.id:''}</small>`
 if(!n){
  html+=`<h2>Enter customer ID</h2><p>${config.demo?'Use a sample ID to explore a synthetic customer record.':'Enter the numeric ID from your customer file.'}</p>
  <label for="customer">Customer ID</label><form><input id="customer" inputmode="numeric" required maxlength="18" placeholder="e.g. 10482" value="${result?.id||''}"><button class="primary">Fetch details &nbsp; →</button></form><div id="error" role="alert"></div>`
  if(config.demo)html+='<div class="examples">Try a sample &nbsp;'+config.examples.map(k=>`<button onclick="$('customer').value='${k}';$('customer').focus()">${k}</button>`).join('')+'</div>'
 }
 if(n===1){
  const field=(l,k)=>`<div class="stat">${l}<b>${r.details[k].toLocaleString()}</b></div>`
  html+='<h2>Customer details</h2>'+field('Bureau risk score','RISK_SCORE')+field('Enquiries · 12 months','ENQUIRIES_12M')+field('Default amount','DEFAULT_AMT')+field('Employment · months','EMPLOYED_NO_MTHS')+'<details><summary>View all 177 inputs</summary><div id="fields">'+Object.keys(r.details).map(k=>field(k,k)).join('')+'</div></details>'
 }
 if(n===2)html+=`<h2>Raw risk score</h2><div class="number">${percent(r.score)}</div><progress max="1" value="${r.score}"></progress><p>Class ${config.bad} score · Raw margin ${r.margin.toFixed(5)}</p>Uncalibrated model output. The classifier uses a 50% cutoff.`
 if(n===3)html+='<h2>95% confidence interval</h2>'+(r.interval?`<div class="number">${r.interval.map(percent).join(' – ')}</div><p>Percentile interval from supplied bootstrap refits.</p>`:`<h3>Unavailable for this customer</h3><p>The model returned a score of ${percent(r.score)}. A single fitted model cannot establish a confidence interval without additional uncertainty data.</p>`)
 if(n===4)html+=`<h2>Final verdict</h2><div class="number ${r.verdict==='Bad debt'?'warn':''}">${r.verdict}</div><p>Score ${percent(r.score)} · Threshold 50% · Class ${config.bad} treated as bad debt</p>Model classification only. Verify the record and label mapping before use.`
 if(n)html+=`<div class="actions"><button onclick="show(${n-1})">← Back</button><button class="primary" onclick="show(${(n+1)%5})">${['','Show risk score','Show interval','Show verdict','New assessment'][n]} →</button></div>`
 $('panel').innerHTML=html
 if(!n){
  result=null
  if(r && r.verdict && document.activeElement===document.body)$('customer').select()
  document.querySelector('form').onsubmit=lookup
 }
 if($('steps').getBoundingClientRect().top<0)$('steps').scrollIntoView()
}
async function lookup(e){
 e.preventDefault()
 const button=e.target.querySelector('button')
 button.disabled=true
 try{
  const res=await fetch('/lookup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:$('customer').value.trim()})})
  if(!res.ok)throw Error(res.status===404?'ID not found. Check the digits and try again.':'Lookup failed. Please retry.')
  result=await res.json()
  show(1)
 }catch(err){$('error').textContent=err.message;button.disabled=false}
}
fetch('/config').then(r=>r.json()).then(c=>{
 config=c
 $('mode').textContent=c.demo?'Demo data':'Private data'
 $('mapping').textContent='Assumption: class '+c.bad+' represents bad debt. The supplied labels are numeric.'
 show(0)
}).catch(()=>$('panel').textContent='Could not load the model configuration. Refresh to retry.')
