'use strict';
const byId = id => document.getElementById(id);
const value = id => byId(id).value.trim();
let record;
let pracAnswers = { q1: null, q2: null };
function resetResult(){
  record = null;
  pracAnswers = { q1: null, q2: null };
  byId('result').hidden = true;
  byId('feedback').textContent = '';
  const ch = byId('prac-challenge');
  if (ch) ch.replaceChildren();
}
function renderPracticalChallenge(fits, unitX, unitY){
  let box = byId('prac-challenge');
  if(!box){
    box = document.createElement('div');
    box.id = 'prac-challenge';
    box.style.cssText = 'margin:14px 0;padding:12px 14px;border:1px solid #c4d2c7;border-radius:10px;background:#f5f7f2;display:grid;gap:10px';
    const details = byId('rubric').closest('details');
    if(details && details.parentNode) details.insertAdjacentElement('afterend', box);
    else byId('result').appendChild(box);
  }
  const sharedRmse = fits.shared.pooled, sepRmse = fits.separate.pooled;
  const sepBetter = sepRmse < sharedRmse;
  const levels = fits.shared.folds.map(f => f.conc);
  const minS = levels[0], maxS = levels[levels.length - 1];
  const endRmse = Math.max(Math.sqrt(fits.separate.folds[0].mse), Math.sqrt(fits.separate.folds[levels.length - 1].mse));
  const qs = [
    {
      key: 'q1',
      prompt: 'Q1. Based on leave-one-concentration-out holdout RMSE (' + sharedRmse.toFixed(3) + ' vs ' + sepRmse.toFixed(3) + ' ' + unitY + '), which model predicts unseen concentrations better?',
      options: [
        { value: 'separate', label: 'Separate Vmax / curves (' + sepRmse.toFixed(3) + ' ' + unitY + ')' },
        { value: 'shared', label: 'Shared Vmax & Km (' + sharedRmse.toFixed(3) + ' ' + unitY + ')' },
      ],
      answer: sepBetter ? 'separate' : 'shared',
      explain: ok => ok
        ? (sepBetter
          ? 'Q1: Correct! Separate Vmax / curves lower pooled holdout RMSE (' + sepRmse.toFixed(3) + ' vs ' + sharedRmse.toFixed(3) + ' ' + unitY + '), showing preparation-dependent kinetics.'
          : 'Q1: Correct! Shared curve (' + sharedRmse.toFixed(3) + ' ' + unitY + ') matches or beats separate curves (' + sepRmse.toFixed(3) + ' ' + unitY + '), favoring a single curve.')
        : (sepBetter
          ? 'Q1: Not quite — separate Vmax / curves achieved lower holdout RMSE (' + sepRmse.toFixed(3) + ' vs ' + sharedRmse.toFixed(3) + ' ' + unitY + ').'
          : 'Q1: Not quite — the shared model (' + sharedRmse.toFixed(3) + ' ' + unitY + ') has RMSE <= separate (' + sepRmse.toFixed(3) + ' ' + unitY + ').'),
    },
    {
      key: 'q2',
      prompt: 'Q2. Does extrapolating beyond [' + minS + ', ' + maxS + '] ' + unitX + ' risk out-of-distribution (OOD) plateau or Km bias?',
      options: [
        { value: 'yes', label: 'Yes, extrapolation beyond [' + minS + ', ' + maxS + '] ' + unitX + ' risks OOD plateau bias' },
        { value: 'no', label: 'No, Michaelis–Menten fits eliminate OOD plateau bias outside [' + minS + ', ' + maxS + '] ' + unitX },
      ],
      answer: 'yes',
      explain: ok => ok
        ? 'Q2: Correct! Outside [' + minS + ', ' + maxS + '] ' + unitX + ' is OOD (max endpoint fold RMSE = ' + endRmse.toFixed(3) + ' ' + unitY + '); Vmax plateau or substrate inhibition is unobserved beyond max [S].'
        : 'Q2: Not quite — predicting outside [' + minS + ', ' + maxS + '] ' + unitX + ' is OOD extrapolation (max endpoint fold RMSE = ' + endRmse.toFixed(3) + ' ' + unitY + ') and risks plateau/inhibition bias.',
    },
  ];
  const draw = () => {
    box.replaceChildren();
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px';
    const title = document.createElement('strong');
    title.textContent = 'Practical Checkpoint · Self-Check';
    const scoreEl = document.createElement('span');
    scoreEl.id = 'prac-challenge-score';
    scoreEl.style.fontWeight = '600';
    head.append(title, scoreEl);
    box.append(head);

    let score = 0;
    const notes = [];
    for(const q of qs){
      const card = document.createElement('div');
      card.style.cssText = 'background:#ffffff;border:1px solid #d4dfd5;border-radius:8px;padding:10px';
      const p = document.createElement('p');
      p.style.cssText = 'margin:0 0 8px;font-weight:600';
      p.textContent = q.prompt;
      card.append(p);
      const picked = pracAnswers[q.key];
      if(picked !== null){
        const ok = picked === q.answer;
        if(ok) score++;
        notes.push(q.explain(ok));
      }
      for(const opt of q.options){
        const btn = document.createElement('button');
        btn.type = 'button';
        const active = picked === opt.value;
        btn.setAttribute('aria-pressed', String(active));
        btn.textContent = opt.label;
        btn.style.cssText = active
          ? 'background:#20543f;color:#ffffff;border-color:#20543f;text-align:left'
          : 'background:#ffffff;color:#173c34;border-color:#a5b9ac;text-align:left';
        btn.onclick = () => { pracAnswers[q.key] = opt.value; draw(); };
        card.append(btn);
      }
      box.append(card);
    }
    scoreEl.textContent = 'Score: ' + score + ' / 2';
    const fb = document.createElement('p');
    fb.id = 'prac-challenge-feedback';
    fb.setAttribute('role', 'status');
    fb.style.cssText = 'margin:0;font-weight:600';
    fb.textContent = notes.length ? notes.join(' ') : 'Answer both questions to check your interpretation.';
    box.append(fb);
  };
  draw();
}
function example(){
  resetResult();
  byId('csv').value = ['conc,rate,state', ...window.assayResults.rows.map(r => [r.conc,r.rate,r.state].join(','))].join('\n');
  byId('origin').value = 'R datasets / Puromycin · Treloar (1974)';
  byId('xu').value = 'ppm';
  byId('yu').value = 'counts/min/min';
  byId('file').value = '';
}
function showTask(){
  byId('task').textContent = value('track')==='ug'
    ? 'Predict whether the two preparations share a curve. Fit both models, read one fold and use its units to explain a prediction error.'
    : 'Compare observation-weighted and concentration-weighted errors. Independently reproduce one fold from the exported predictions, then propose a replication design that separates treatment from run.';
}
function addTableRow(id,items){
  const row = byId(id).insertRow();
  for(const item of items) row.insertCell().textContent = item;
}
function download(name,content,type){
  const url = URL.createObjectURL(new Blob([content],{type}));
  const link = document.createElement('a');
  link.href=url; link.download=name; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
byId('example').onclick=example;
byId('track').onchange=()=>{resetResult();showTask()};
for(const id of ['csv','origin','xu','yu','hyp']) byId(id).addEventListener('input',resetResult);
byId('file').onchange=async()=>{
  const file=byId('file').files[0];
  if(!file)return;
  resetResult();
  if(file.size>250000){byId('feedback').textContent='Choose a plain CSV smaller than 250 KB.';return}
  try{
    const content=await file.text();
    if(byId('file').files[0]!==file)return;
    byId('csv').value=content;
    byId('origin').value=file.name;
    byId('xu').value='';byId('yu').value='';
  }catch{byId('feedback').textContent='Could not read the selected file.'}
};
byId('run').onclick=()=>{
  resetResult();
  try{
    if(['origin','xu','yu'].some(id=>!value(id)))throw Error('Record a source and both measurement units.');
    const rows=parseAssay(value('csv')), fits=compareCurves(rows);
    record={schema:'assay-practical/1',created:new Date().toISOString(),track:value('track'),
      hypothesis:value('hyp'),source:value('origin'),concentrationUnit:value('xu'),rateUnit:value('yu'),
      method:'Positive Michaelis–Menten nonlinear least squares; leave one concentration out in both states',rows,fits};
    for(const id of ['scores','folds']) byId(id).replaceChildren();
    for(const [key,f] of Object.entries(fits))addTableRow('scores',[key,f.pooled.toFixed(3),f.balanced.toFixed(3)]);
    fits.shared.folds.forEach((f,i)=>addTableRow('folds',[f.conc,f.n,Math.sqrt(f.mse).toFixed(3),Math.sqrt(fits.separate.folds[i].mse).toFixed(3)]));
    byId('params').textContent=Object.entries(fits).flatMap(([model,f])=>Object.entries(f.params).map(([state,p])=>
      model+' / '+state+'   Vmax = '+p.vmax.toPrecision(5)+' '+value('yu')+'   Km = '+p.km.toPrecision(5)+' '+value('xu'))).join('\n');
    byId('info').textContent=rows.length+' observations · '+fits.shared.folds.length+' concentration folds. Smaller RMSE indicates closer predictions. Both columns use '+value('yu')+'.';
    byId('warn').textContent=Object.values(fits).some(f=>f.boundary)?'A fit reached the Km search boundary. Interpret its parameters as weakly constrained.':'Apparent Km is the concentration at half the fitted plateau. The assay alone cannot establish equilibrium binding affinity.';
    byId('rubric').textContent=value('track')==='ug'?'Give both model scores and their units. Explain why all repeats at a concentration were held out together. Identify the experimental unit.':'Average squared residuals within each held concentration, then take the square root of their equally weighted mean. Compare rankings. Discuss endpoint extrapolation, preparation effects and the independent data needed for validation.';
    renderPracticalChallenge(fits, value('xu'), value('yu'));
    byId('result').hidden=false;
    byId('feedback').textContent='Fit complete. Review the fold errors and record your interpretation below.';
  }catch(error){byId('feedback').textContent=error.message}
};
byId('save').onclick=()=>{if(record)download('assay-lab-record.json',JSON.stringify({...record,interpretation:value('answer')},null,2),'application/json')};
byId('pred').onclick=()=>{
  if(!record)return;
  const lines=['model,held_concentration,state,observed_rate,predicted_rate'];
  for(const [model,fit] of Object.entries(record.fits))for(const p of fit.predictions)
    lines.push([model,p.conc,p.state,p.rate,p.prediction].join(','));
  download('held-out-predictions.csv',lines.join('\n')+'\n','text/csv');
};
byId('save-evidence').onclick=()=>{
  if(!record)return;
  try{
    const shared=record.fits.shared, separate=record.fits.separate;
    evidenceRecords.capture({
      kind:'measured',
      title:'Practical fit · '+record.source.slice(0,80),
      dataset:record.source,
      method:record.method,
      metric:'Separate-curves pooled RMSE',
      unit:record.rateUnit,
      value:Number(separate.pooled.toFixed(3)),
      source:'studio/practical.html',
      details:{
        comparisonKey:'practical-'+record.source+'-'+record.rateUnit,
        track:record.track,
        observations:record.rows.length,
        concentrationFolds:shared.folds.length,
        concentrationUnit:record.concentrationUnit,
        sharedPooledRmse:Number(shared.pooled.toFixed(3)),
        sharedBalancedRmse:Number(shared.balanced.toFixed(3)),
        separatePooledRmse:Number(separate.pooled.toFixed(3)),
        separateBalancedRmse:Number(separate.balanced.toFixed(3)),
        hypothesis:record.hypothesis||undefined,
        interpretation:value('answer')||undefined,
      },
    });
    byId('save-status').textContent='Saved fitted practical results to the evidence workspace.';
  }catch(error){
    byId('save-status').textContent='Could not save the practical run. '+error.message;
  }
};
example();showTask();
