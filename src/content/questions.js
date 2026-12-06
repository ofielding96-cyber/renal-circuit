// Original assessment items for AQA GCSE Biology 8461, section 4.5.3.3 Maintaining water and nitrogen balance in the body.
// ao: AO1 knowledge, AO2 application, AO3 analysis/evaluation (judged by what the pupil actually does). cmd = command word.
// Tier (Higher Tier only), Biology-only and classification of every item live in src/content/curriculum.js (QUESTION_META).
// Objective items (mcq, order, match, calc) are marked automatically; calc accepts equivalent forms and sensible rounding.
// Short and extended answers are SELF-ASSESSED against a mark scheme: the app never marks free text by keyword matching.
// Extended (6-mark) items carry: points (indicative content), levels (level descriptors), model (a model answer),
// misconceptions (common errors that lose marks), chains (weak → strong reasoning) and tip.
import { FILTRATION_TABLE_HTML, FILTRATION_BAR_SVG, tableHTML, barChartSVG, SERIES3 } from './figures.js';
const o = (t, ok, fb) => ({ t, ok: !!ok, fb });

export const CHALLENGES = {
  cp_body: [
    { id: 'ur_q1', type: 'match', ao: 'AO1', marks: 3, prompt: 'Match each organ to what it loses from the body.',
      pairs: [{ left: 'Lungs', answer: 'Water (as vapour in exhaled air)' }, { left: 'Skin', answer: 'Water, ions and urea in sweat' }, { left: 'Kidneys', answer: 'Excess water, ions and urea in urine' }],
      choices: ['Water (as vapour in exhaled air)', 'Water, ions and urea in sweat', 'Excess water, ions and urea in urine', 'Glucose and proteins'] },
    { id: 'ur_q2', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Which route of water loss can the body control to keep its water level balanced?',
      options: [o('Urine (the kidneys)', 1, 'Correct – there is no control over losses from the lungs or skin.'), o('Breathing out (the lungs)', 0, 'There is no control over water lost from the lungs.'), o('Sweat (the skin)', 0, 'Sweating is controlled by temperature, not water balance.'), o('All three equally', 0, 'Only the kidneys adjust water loss to keep water balanced.')] },
    { id: 'ur_q3', type: 'short', ao: 'AO1', marks: 2, cmd: 'Name', prompt: 'Name THREE substances that the kidneys remove from the blood in urine. (2 marks: all three = 2, two = 1)',
      points: ['(Excess) water', '(Excess) ions / salt', 'Urea'] },
    { id: 'ur_q4', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', prompt: 'A marathon runner drinks a very large volume of plain water during a race. Their blood plasma becomes much more dilute than normal. Explain the effect on their body cells. (3 marks)',
      points: ['The plasma / tissue fluid is more dilute than the cell cytoplasm', 'Water moves INTO the cells by osmosis (through the partially permeable cell membrane)', 'The cells swell (and may burst – animal cells have no cell wall), so they do not function efficiently'] },
    { id: 'li_q1', type: 'order', ao: 'AO1', marks: 2, prompt: 'Higher Tier: put these events in order, starting with a protein in food.',
      items: ['Protein is digested into amino acids', 'Excess amino acids are deaminated in the liver', 'Ammonia is formed', 'Ammonia is converted into urea', 'Urea is carried in the blood to the kidneys', 'Urea is removed in the urine'] },
    { id: 'li_q2', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Higher Tier: a person eats a meal very high in protein. What would you expect to happen in the next few hours?',
      options: [o('More urea is made in the liver and more urea is excreted in urine', 1, 'Correct – excess amino acids cannot be stored, so they are deaminated.'), o('The excess amino acids are stored in the kidneys', 0, 'The body cannot store excess amino acids.'), o('More ammonia is excreted in the urine', 0, 'Ammonia is converted into urea in the liver.'), o('The kidneys make more urea', 0, 'Urea is made in the liver.')] }
  ],
  cp_kidney: [
    { id: 'ki_q1', type: 'order', ao: 'AO1', marks: 2, prompt: 'Put these steps in the right order to describe how the kidneys produce urine.',
      items: ['Blood arrives at the kidney', 'Water and small molecules are filtered out of the blood', 'Useful substances (glucose, some ions, water) are selectively reabsorbed', 'The remaining liquid – urine – contains excess water, ions and urea', 'Urine leaves the kidney'] },
    { id: 'ki_q2', type: 'short', ao: 'AO1', marks: 2, cmd: 'Describe', prompt: 'Describe the function of the kidneys in maintaining the water balance of the body. (2 marks)',
      points: ['The kidneys remove EXCESS water from the blood (in urine)', 'They change how much water is reabsorbed: more water reabsorbed (less urine) when the body is short of water; less reabsorbed (more, dilute urine) when there is too much water'] }
  ],
  cp_filter: [
    { id: 'gl_q1', type: 'match', ao: 'AO1', marks: 4, prompt: 'Is each substance filtered out of the blood in the kidney?',
      pairs: [{ left: 'Glucose', answer: 'Filtered (small molecule)' }, { left: 'Urea', answer: 'Filtered (small molecule) ' }, { left: 'Plasma protein', answer: 'Not filtered (too large)' }, { left: 'Red blood cells', answer: 'Not filtered (too large) ' }],
      choices: ['Filtered (small molecule)', 'Filtered (small molecule) ', 'Not filtered (too large)', 'Not filtered (too large) ', 'Filtered only if it is waste'] },
    { id: 'gl_q2', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'A patient’s blood pressure falls very low after an accident. What happens to filtration in their kidneys?',
      options: [o('Less liquid is filtered, because filtration is driven by blood pressure', 1, 'Correct.'), o('More liquid is filtered', 0, 'Lower pressure pushes less liquid out.'), o('Filtration is unchanged', 0, 'Filtration depends on blood pressure.'), o('Proteins start to be filtered', 0, 'Pressure does not change the size of the pores.')] },
    { id: 'gl_q3', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', prompt: 'Glucose is found in the filtrate, but plasma proteins are not. Neither is found in the urine of a healthy person. Explain these observations. (3 marks)',
      points: ['Glucose molecules are small enough to be filtered; plasma proteins are too large to pass through the filter', 'So proteins stay in the blood', 'All the glucose is (selectively) reabsorbed back into the blood (in the tubule), so none is in urine'] }
  ],
  cp_reabs: [
    { id: 'pc_q1', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Which substances are selectively reabsorbed back into the blood from the kidney tubules?',
      options: [o('Glucose, some ions and water', 1, 'Correct.'), o('Urea, glucose and proteins', 0, 'Proteins are not filtered, and much urea stays in the filtrate.'), o('Only water', 0, 'Glucose and some ions are reabsorbed too.'), o('Red blood cells and glucose', 0, 'Red blood cells are never filtered.')] },
    { id: 'pc_q2', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', prompt: 'Each day about 180 dm³ of filtrate is produced, and about 1.5 dm³ of urine. Calculate the percentage of the filtered water that is reabsorbed. Give your answer to 1 decimal place.', answer: 99.2, abs: 0.06, unit: '%',
      solution: ['Water reabsorbed = 180 − 1.5 = 178.5 dm³', '% reabsorbed = 178.5 ÷ 180 × 100 = 99.17 % ≈ 99.2 %'], alts: [{ value: 0.8, wrong: true, note: 'That is the percentage that ends up in URINE. Subtract from 100.' }, { value: 0.83, wrong: true, note: 'That is the percentage that ends up in urine. The question asks for the percentage reabsorbed.' }] },
    { id: 'pc_q3', type: 'short', ao: 'AO2', marks: 2, cmd: 'Explain', prompt: 'The AMOUNT of urea in the tubule does not increase as the filtrate flows along, but its CONCENTRATION rises a lot. Explain why. (2 marks)',
      points: ['Water is reabsorbed (by osmosis) from the filtrate', 'So the same (or a slightly smaller) amount of urea is dissolved in less water – a higher concentration'] }
  ],
  cp_loop: [
    { id: 'lo_q1', type: 'order', ao: 'AO1', marks: 2, prompt: 'Context (names not required for GCSE): order the parts of the tubule that the filtrate flows through.',
      items: ['Bowman’s capsule', 'Proximal convoluted tubule', 'Loop of Henle', 'Distal convoluted tubule', 'Collecting duct'] },
    { id: 'lo_q2', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'As filtrate continues along the kidney tubules, what happens?',
      options: [o('More water and ions are reabsorbed into the blood', 1, 'Correct.'), o('Glucose is added back into the filtrate', 0, 'No – glucose has already been reabsorbed.'), o('Urea is made', 0, 'Urea is made in the liver.'), o('Blood cells enter the filtrate', 0, 'Blood cells never enter the filtrate.')] }
  ],
  cp_adh: [
    { id: 'ad_q5', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Two people are compared. Person A drank 3 litres of water today. Person B drank very little on a hot day. Which statement is correct?',
      options: [o('A produces a large volume of dilute urine; B produces a small volume of concentrated urine', 1, 'Correct – the kidneys reabsorb less water in A and more in B.'), o('A produces concentrated urine; B produces dilute urine', 0, 'That is the wrong way round.'), o('Both produce the same urine; only sweat changes', 0, 'Sweat is not controlled for water balance – urine is.'), o('B stops producing urine', 0, 'Urine is still needed to remove urea.')] },
    { id: 'ad_q1', type: 'order', ao: 'AO2', marks: 3, prompt: 'Higher Tier: a person has been sweating heavily. Put the events in order.',
      items: ['Water is lost in sweat, so the blood becomes too concentrated', 'Receptors in the brain detect the change', 'The pituitary gland releases more ADH into the blood', 'ADH makes the kidney tubules more permeable to water', 'More water is reabsorbed back into the blood', 'The blood concentration returns towards normal and less ADH is released'] },
    { id: 'ad_q2', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Higher Tier: what is the effect of ADH on the kidney?',
      options: [o('It causes more water to be reabsorbed back into the blood from the kidney tubules', 1, 'Correct.'), o('It causes more water to be lost in urine', 0, 'ADH reduces water loss.'), o('It increases the amount of blood filtered', 0, 'ADH acts on the tubules, not filtration.'), o('It causes glucose to be reabsorbed', 0, 'Glucose reabsorption does not depend on ADH.')] },
    { id: 'ad_q3', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Higher Tier: why is the control of water balance by ADH an example of NEGATIVE feedback?',
      options: [o('The response reverses the change: when blood becomes less concentrated, less ADH is released', 1, 'Correct.'), o('ADH has a harmful (negative) effect', 0, '“Negative” means the response opposes the change.'), o('ADH reduces the amount of urine to zero', 0, 'No.'), o('The response makes the change bigger', 0, 'That would be positive feedback.')] },
    { id: 'ad_q4', type: 'short', ao: 'AO1', marks: 3, cmd: 'Describe', prompt: 'Higher Tier: describe how ADH affects the volume and concentration of urine. Refer to permeability in your answer. (3 marks)',
      points: ['ADH makes the kidney tubules (collecting ducts) more permeable to water', 'So more water is reabsorbed back into the blood (by osmosis)', 'So a smaller volume of more concentrated urine is produced'] }
  ],
  cp_urine: [
    { id: 'uf_q1', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'A urine test finds glucose in a person’s urine. What is the most likely explanation?',
      options: [o('Their blood glucose is so high that not all the filtered glucose can be reabsorbed (e.g. untreated diabetes)', 1, 'Correct – there is too much to reabsorb.'), o('Their kidneys have stopped filtering', 0, 'Then there would be no glucose in the filtrate.'), o('They ate a lot of protein', 0, 'Excess protein increases urea, not glucose.'), o('This is normal', 0, 'Healthy urine does not normally contain glucose.')] },
    { id: 'uf_q2', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Context: which statement about excretion and egestion is correct?',
      options: [o('Removing urea in urine is excretion; removing undigested food as faeces is egestion', 1, 'Correct.'), o('Both are excretion', 0, 'Faeces were never made by the body’s cells, so removing them is egestion.'), o('Urine is egested', 0, 'Urine is excreted.'), o('Faeces contain urea, so they are excreted', 0, 'Urea is removed mainly in urine.')] }
  ],
  cp_treat: [
    { id: 'cl_q1', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Why is kidney failure dangerous if it is not treated?',
      options: [o('Urea and excess water and ions build up in the blood', 1, 'Correct.'), o('Glucose is lost in urine', 0, 'The main danger is that waste and excess build up.'), o('The liver stops making urea', 0, 'The liver keeps making urea – that is the problem.'), o('Blood stops clotting', 0, 'Not directly.')] },
    { id: 'cl_q2', type: 'short', ao: 'AO1', marks: 4, cmd: 'Describe', prompt: 'Describe how kidney dialysis removes urea from the blood without removing useful substances. (4 marks)',
      points: ['Blood flows through the machine, separated from dialysis fluid by a partially permeable membrane', 'Dialysis fluid contains no urea, so urea diffuses out of the blood down a concentration gradient', 'Dialysis fluid contains the same concentration of glucose and useful ions as normal blood, so there is no net loss of them', 'Blood cells and proteins are too large to cross the membrane / fresh fluid keeps the gradient / fluid flows in the opposite direction'] },
    { id: 'cl_q3', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'A hospital accidentally prepared dialysis fluid containing urea at the same concentration as the patient’s blood. What would happen?',
      options: [o('Urea would not be removed, because there is no concentration gradient', 1, 'Correct.'), o('Urea would be removed faster', 0, 'Urea diffuses only from higher to lower concentration.'), o('Glucose would be removed instead', 0, 'Glucose movement depends on glucose concentrations.'), o('Blood cells would cross the membrane', 0, 'Cells are too large.')] },
    { id: 'cl_q4', type: 'match', ao: 'AO3', marks: 4, prompt: 'Sort each statement: is it an advantage or a disadvantage of a kidney TRANSPLANT compared with dialysis?',
      pairs: [{ left: 'No need for dialysis sessions several times a week', answer: 'Advantage of transplant' }, { left: 'Patient must take immunosuppressant drugs for life', answer: 'Disadvantage of transplant' }, { left: 'A suitable donor must be found', answer: 'Disadvantage of transplant ' }, { left: 'Over many years it costs the health service less', answer: 'Advantage of transplant ' }],
      choices: ['Advantage of transplant', 'Advantage of transplant ', 'Disadvantage of transplant', 'Disadvantage of transplant '] }
  ]
};

// ---------------------------------------------------------------- end-of-expedition exam practice
const SIX_FILT = {
  id: 'x6_filt', type: 'extended', ao: 'AO2', marks: 6, cmd: 'Explain',
  prompt: 'Blood entering the kidney contains water, glucose, ions, urea, plasma proteins and red blood cells. Explain how the kidney produces urine that contains urea but no glucose, while keeping the substances the body needs. (6 marks)',
  points: [
    'Filtration: (high pressure) forces water and small molecules out of the blood', 'Glucose, ions, urea and water are all filtered (small molecules)', 'Red blood cells and plasma proteins are too large to be filtered and stay in the blood',
    'Selective reabsorption: useful substances are taken back into the blood', 'ALL the glucose is reabsorbed (by active transport) – so none in urine', 'Some/most ions reabsorbed – only the excess stays in urine',
    'Most water reabsorbed (by osmosis), the amount depending on the body’s needs', 'Much of the urea is not reabsorbed, so it stays in the urine', 'Urea becomes more concentrated as water is reabsorbed'
  ],
  levels: [
    { level: 3, marks: '5–6', desc: 'A clear, logically sequenced explanation of BOTH filtration and selective reabsorption, linking the size of particles to filtration and explaining why glucose is absent and urea present in urine. Accurate use of scientific terms.' },
    { level: 2, marks: '3–4', desc: 'Filtration and reabsorption both described, with some explanation (e.g. glucose is reabsorbed; proteins too big). Some links missing or the sequence is unclear.' },
    { level: 1, marks: '1–2', desc: 'Simple statements, e.g. “the kidney filters the blood” or “glucose is kept”, with little explanation.' },
    { level: 0, marks: '0', desc: 'No relevant content.' }
  ],
  model: 'First the blood is filtered. Blood pressure squeezes water and small molecules – glucose, ions and urea – out of the blood into the kidney tubule. Red blood cells and plasma proteins are too large to pass through the filter, so they stay in the blood. Because the filter separates by size, useful substances are filtered as well as waste. Next, selective reabsorption takes useful substances back into the blood. All of the glucose is reabsorbed (using active transport), so there is no glucose in the urine. Some ions are reabsorbed, so only the excess is lost. Most of the water is reabsorbed by osmosis, the amount depending on how much the body needs. Much of the urea is not reabsorbed, so it stays in the tubule; as water is removed it becomes more concentrated. The liquid left at the end is urine: excess water, excess ions and urea.',
  misconceptions: ['Saying the kidney filters out “only the waste” – the filter cannot tell waste from useful substances.', 'Saying glucose is “not filtered” – it IS filtered and then all reabsorbed.', 'Saying the kidney MAKES urea – it is made in the liver.', 'Saying water is pumped / actively transported – water moves by osmosis.'],
  chains: [['The kidney filters the blood.', 'High blood pressure forces small molecules such as glucose and urea out of the blood, but proteins are too big, so they stay in the blood.'],
    ['Glucose is kept.', 'Glucose is filtered, but all of it is then selectively reabsorbed back into the blood, so there is none in urine.']],
  tip: 'Two stages: FILTRATION (what gets through and why) then SELECTIVE REABSORPTION (what is taken back and what is left). End with what is in urine.'
};
const SIX_ADH = {
  id: 'x6_adh', type: 'extended', ao: 'AO2', marks: 6, cmd: 'Explain',
  prompt: 'Higher Tier: a student cycles for two hours on a hot day without drinking. Explain how the body responds to keep the water content of the blood within normal limits. Refer to ADH and negative feedback. (6 marks)',
  points: [
    'Water (and ions) lost in sweat and from the lungs; there is no control over these losses', 'Blood becomes too concentrated (water content falls)', 'Detected (by receptors in the brain)',
    'The pituitary gland releases more ADH into the blood', 'ADH travels in the blood to the kidneys', 'ADH makes the kidney tubules / collecting ducts more permeable to water',
    'More water is reabsorbed back into the blood (by osmosis)', 'A small volume of concentrated urine is produced', 'Blood concentration returns towards normal, so less ADH is released (negative feedback)',
    'The kidneys can only reduce water loss – the student needs to drink to replace the water'
  ],
  levels: [
    { level: 3, marks: '5–6', desc: 'A logically linked sequence from the stimulus (water loss) to the response (more ADH, more permeable tubules, more water reabsorbed, concentrated urine), including how the response reduces ADH release again (negative feedback). Accurate terms.' },
    { level: 2, marks: '3–4', desc: 'Most stages included: ADH released by the pituitary and more water reabsorbed, but some links (e.g. permeability or feedback) missing or unclear.' },
    { level: 1, marks: '1–2', desc: 'Isolated statements, e.g. “ADH is released” or “less urine”, with little explanation.' },
    { level: 0, marks: '0', desc: 'No relevant content.' }
  ],
  model: 'During exercise in the heat, the student loses water in sweat and in exhaled air. The body has no control over these losses. The blood therefore becomes too concentrated. This change is detected, and the pituitary gland releases more ADH into the blood. ADH travels in the blood to the kidneys, where it makes the kidney tubules (collecting ducts) more permeable to water. More water is reabsorbed back into the blood by osmosis, so the student produces a small volume of concentrated urine. This reduces further water loss and the blood concentration moves back towards normal. As the blood becomes less concentrated, less ADH is released – the response cancels out the change, which is negative feedback. The kidneys can only reduce water loss, not replace water, so the student also needs to drink.',
  misconceptions: ['Saying ADH “absorbs water” or “pumps water” – ADH changes permeability; water moves by osmosis.', 'Saying the kidneys release ADH – it is the pituitary gland.', 'Saying “less sweat is produced” – the body does not control sweating for water balance.', 'Describing negative feedback as “bad” – it means the response reverses the change.', 'Saying ADH increases filtration.'],
  chains: [['ADH is released so less urine is made.', 'The pituitary releases more ADH, which makes the tubules more permeable to water, so more water is reabsorbed into the blood and a smaller volume of urine is produced.'],
    ['This is negative feedback.', 'As the blood becomes less concentrated, less ADH is released, so the response is switched off – this is negative feedback.']],
  tip: 'Use the chain: change → detected → pituitary → ADH → kidneys → permeability → water reabsorbed → urine → back to normal → less ADH.'
};
const SIX_TREAT = {
  id: 'x6_treat', type: 'extended', ao: 'AO3', marks: 6, cmd: 'Evaluate',
  prompt: 'A patient has kidney failure. Describe how kidney dialysis works, and evaluate whether the patient should continue dialysis or have a kidney transplant. (6 marks)',
  points: [
    'Dialysis: blood passes through a machine; separated from dialysis fluid by a partially permeable membrane', 'Urea diffuses from blood into fluid (no urea in the fluid → concentration gradient)', 'Fluid has normal glucose and ion concentrations so useful substances are not lost; excess ions and water removed',
    'Dialysis advantages: available without a donor; no rejection; no surgery', 'Dialysis disadvantages: several sessions of 3–4 hours a week; restricted diet; expensive over time; risk of infection/blood clots; only temporary relief between sessions',
    'Transplant advantages: freedom from dialysis; near-normal life; cheaper in the long term', 'Transplant disadvantages: shortage of donors / waiting list; tissue must be matched; surgery risks; rejection; immunosuppressant drugs for life (more infections)',
    'A justified conclusion that depends on the patient (e.g. transplant if a matched donor is available and they are well enough for surgery)'
  ],
  levels: [
    { level: 3, marks: '5–6', desc: 'A correct description of the principle of dialysis (membrane, diffusion of urea, composition of fluid) AND a balanced evaluation giving advantages and disadvantages of both treatments, with a justified conclusion.' },
    { level: 2, marks: '3–4', desc: 'A partial description of dialysis and some advantages/disadvantages of at least one treatment. Conclusion missing or not justified.' },
    { level: 1, marks: '1–2', desc: 'Simple statements about dialysis or transplants with little or no evaluation.' },
    { level: 0, marks: '0', desc: 'No relevant content.' }
  ],
  model: 'In dialysis, the patient’s blood flows through a machine where it is separated from dialysis fluid by a partially permeable membrane. The fluid contains no urea, so urea diffuses out of the blood down its concentration gradient. The fluid has the same concentration of glucose and useful ions as normal blood, so these are not lost, but excess ions and water are removed. Blood cells and proteins are too large to cross the membrane. Dialysis does not need a donor and there is no risk of rejection, but the patient needs sessions of 3–4 hours several times a week, must keep to a strict diet and fluid limit, and it is expensive over many years. A transplant would free the patient from dialysis and allow a more normal life, and is cheaper in the long run. However, a matched donor kidney must be found, there are risks from surgery, and the kidney may be rejected, so the patient would take immunosuppressant drugs for life, which increases the risk of infections. Overall, a transplant is usually the better long-term option if a well-matched donor is available and the patient is fit for surgery; dialysis keeps the patient alive while they wait.',
  misconceptions: ['Saying dialysis fluid is “pure water” – it contains glucose and ions at normal blood concentrations.', 'Saying urea is pumped out – it diffuses down a concentration gradient.', 'Saying a transplant has “no disadvantages” or is a permanent cure.', 'Listing points without a conclusion – “evaluate” needs a judgement.', 'Saying blood cells are filtered out in dialysis.'],
  chains: [['Dialysis takes a long time.', 'Dialysis needs sessions of several hours, three times a week, which limits work, school and travel – a strong disadvantage compared with a transplant.'],
    ['Transplants can be rejected.', 'The donor kidney has different antigens, so the immune system may attack it; the patient must take immunosuppressants for life, which make infections more likely.']],
  tip: 'Two parts: DESCRIBE dialysis (membrane, diffusion, fluid), then EVALUATE (for and against each treatment) and finish with a justified conclusion.'
};

const DATA_TABLE = FILTRATION_TABLE_HTML();
const DATA_BAR = FILTRATION_BAR_SVG();

export const EXAM = [
  { title: 'A. Multiple choice', questions: [
    { id: 'xa1', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Which organ loses water from the body when we breathe out?', options: [o('The lungs', 1, 'Correct.'), o('The kidneys', 0, 'The kidneys lose water in urine.'), o('The liver', 0, 'No.'), o('The bladder', 0, 'The bladder stores urine.')] },
    { id: 'xa2', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Which substances are lost from the skin in sweat?', options: [o('Water, ions and urea', 1, 'Correct.'), o('Water only', 0, 'Sweat also contains ions and urea.'), o('Glucose and water', 0, 'Glucose is not lost in sweat.'), o('Urea and protein', 0, 'No.')] },
    { id: 'xa3', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'On a cold day a person sweats very little. What happens to their urine compared with a hot day, if they drink the same amount?', options: [o('A larger volume of more dilute urine', 1, 'Correct – less water is lost by sweating, so the kidneys remove the excess.'), o('A smaller volume of more concentrated urine', 0, 'That happens on a hot day.'), o('No change', 0, 'The kidneys adjust to the water lost in other ways.'), o('Urine contains glucose', 0, 'No.')] },
    { id: 'xa4', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Which substance is NOT normally found in the urine of a healthy person?', options: [o('Glucose', 1, 'Correct.'), o('Urea', 0, 'Urea is in urine.'), o('Water', 0, 'Urine is mainly water.'), o('Sodium ions', 0, 'Excess ions are excreted.')] },
    { id: 'xa5', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Red blood cells are placed in a salt solution that is much more concentrated than blood plasma. What happens?', options: [o('They lose water by osmosis and shrink', 1, 'Correct.'), o('They gain water and burst', 0, 'That happens in a more dilute solution.'), o('They gain salt and burst', 0, 'Osmosis is the movement of water.'), o('Nothing – they are protected by a cell wall', 0, 'Animal cells have no cell wall.')] },
    { id: 'xa6', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Which two processes do the kidneys use to produce urine?', options: [o('Filtration and selective reabsorption', 1, 'Correct.'), o('Digestion and absorption', 0, 'These happen in the gut.'), o('Deamination and filtration', 0, 'Deamination happens in the liver.'), o('Diffusion and egestion', 0, 'No.')] },
    { id: 'xa7', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Which are the two main treatments for kidney failure?', options: [o('Kidney dialysis and kidney transplant', 1, 'Correct.'), o('Antibiotics and dialysis', 0, 'Antibiotics treat bacterial infections.'), o('ADH injections and transplant', 0, 'No.'), o('Insulin and dialysis', 0, 'Insulin treats diabetes.')] },
    { id: 'xa8', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Why does dialysis fluid contain the same concentration of glucose as normal blood plasma?', options: [o('So there is no net diffusion of glucose out of the blood', 1, 'Correct.'), o('So glucose diffuses into the blood to feed the patient', 0, 'No concentration gradient means no net movement.'), o('To make the fluid sticky', 0, 'No.'), o('To remove excess glucose', 0, 'Glucose is useful and should be kept.')] }
  ] },
  { title: 'B. Data, calculations and Higher Tier', questions: [
    { id: 'xb1', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Higher Tier: where are excess amino acids deaminated?', options: [o('In the liver', 1, 'Correct.'), o('In the kidneys', 0, 'The kidneys remove urea.'), o('In the small intestine', 0, 'Proteins are digested there; deamination is in the liver.'), o('In the bladder', 0, 'No.')] },
    { id: 'xb2', type: 'short', ao: 'AO1', marks: 2, cmd: 'Explain', prompt: 'Higher Tier: explain why ammonia is converted into urea in the body. (2 marks)', points: ['Ammonia is toxic', 'Urea is (less toxic and) can be safely carried in the blood and excreted'] },
    { id: 'xb3', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Identify', figure: DATA_BAR, prompt: 'MS 4a. Use the bar chart. What is the concentration of urea in the URINE, in g/dm³?', answer: 16, abs: 0.6, unit: 'g/dm³',
      solution: ['Find the urea group of bars and the dotted (urine) bar.', 'Read across to the y-axis: 16 g/dm³.'], alts: [{ value: 0.3, wrong: true, note: '0.3 g/dm³ is the urea concentration in plasma (and filtrate), not urine.' }] },
    { id: 'xb4', type: 'match', ao: 'AO2', marks: 4, figure: DATA_TABLE, prompt: 'MS 4a. The table shows the model’s data. Imagine drawing a bar chart of it (plasma, filtrate and urine bars for each substance). Match each substance to the pattern its bars would show.',
      pairs: [{ left: 'Glucose', answer: 'Plasma and filtrate bars equal; NO urine bar' }, { left: 'Ions', answer: 'Plasma and filtrate bars equal; urine bar a little shorter' }, { left: 'Urea', answer: 'Urine bar far taller than the plasma and filtrate bars' }, { left: 'Plasma protein (70 g/dm³ in plasma, 0 in filtrate and urine)', answer: 'Very tall plasma bar; NO filtrate or urine bars' }],
      choices: ['Plasma and filtrate bars equal; NO urine bar', 'Plasma and filtrate bars equal; urine bar a little shorter', 'Urine bar far taller than the plasma and filtrate bars', 'Very tall plasma bar; NO filtrate or urine bars', 'All three bars equal'] },
    { id: 'xb5', type: 'mcq', ao: 'AO1', marks: 1, prompt: 'Higher Tier: when is more ADH released into the blood?', options: [o('When the blood is too concentrated', 1, 'Correct.'), o('When the blood is too dilute', 0, 'Then less ADH is released.'), o('After drinking a lot of water', 0, 'That makes the blood dilute → less ADH.'), o('When the bladder is full', 0, 'No.')] },
    { id: 'xb6', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Higher Tier: a rare condition means the kidney tubules do not respond to ADH. Predict the person’s urine.', options: [o('A large volume of dilute urine, even when they are short of water', 1, 'Correct – the tubules stay only slightly permeable to water.'), o('A small volume of concentrated urine all the time', 0, 'That would need the tubules to be very permeable.'), o('Urine containing glucose', 0, 'Glucose reabsorption does not depend on ADH.'), o('No urine at all', 0, 'No.')] },
    { id: 'xb7', type: 'mcq', ao: 'AO2', marks: 1, figure: tableHTML(['ADH level', 'Urine volume (cm³/min)'], [['None', '14.5'], ['Normal', '1.0'], ['High', '0.6']], 'Model output'), prompt: 'Higher Tier: the table shows model results. Which conclusion is supported?',
      options: [o('As ADH increases, urine volume decreases, because the tubules become more permeable to water', 1, 'Correct.'), o('As ADH increases, urine volume increases', 0, 'Read the table again.'), o('ADH has no effect on urine volume', 0, 'Volume changes a lot.'), o('ADH increases filtration', 0, 'ADH acts on tubule permeability.')] },
    { id: 'xb8', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', figure: DATA_TABLE, prompt: 'Use the table. How many times more concentrated is urea in urine than in blood plasma? Give your answer to the nearest whole number.', answer: 53, abs: 0.6, unit: 'times',
      solution: ['16 ÷ 0.3 = 53.3', '≈ 53 times more concentrated – mainly because so much water has been reabsorbed.'], alts: [{ value: 0.019, wrong: true, note: 'Divide urine by plasma, not plasma by urine.' }] }
  ] },
  { title: 'C. Sequencing and explaining', questions: [
    { id: 'xc1', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', prompt: 'Explain why it is important that the water content of body fluids is kept within narrow limits. (3 marks)',
      points: ['Water moves into or out of cells by osmosis', 'If the fluid is too dilute, cells gain water and swell / may burst; if too concentrated, they lose water and shrink', 'So cells do not function efficiently (e.g. reactions slowed)'] },
    { id: 'xc2', type: 'order', ao: 'AO1', marks: 2, prompt: 'Higher Tier: order these events after a person drinks a litre of water quickly.',
      items: ['The blood becomes more dilute', 'The pituitary gland releases less ADH', 'The kidney tubules become less permeable to water', 'Less water is reabsorbed', 'A large volume of dilute urine is produced'] },
    { id: 'xc3', type: 'order', ao: 'AO1', marks: 2, prompt: 'Order the path of blood during haemodialysis.',
      items: ['Blood is taken from a vein in the patient’s arm', 'It is pumped through the dialyser', 'Urea diffuses across the membrane into the dialysis fluid', 'The cleaned blood is returned to the patient’s vein'] }
  ] },
  { title: 'D. Six-mark questions', questions: [SIX_FILT, SIX_ADH, SIX_TREAT] }
];

export const ALL_QUESTIONS = () => [...Object.values(CHALLENGES).flat(), ...EXAM.flatMap(s => s.questions)];
export { barChartSVG, SERIES3 };
