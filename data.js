// ===== BRAND: change only this block for another brand (e.g. CAS) =====
const BRAND = {
  name: 'EASA Europe Asia Africa Chapter',
  short: 'EASA EAA',
  logo: 'logo.jpg',
  blue: '#015697',   // sampled from the EASA logo
  green: '#00A261',  // sampled from the EASA logo
  ink: '#231F20',    // sampled from the EASA logo
  app: 'Quick-Win Checklist',
  report: 'Energy Savings Quick-Win Report',
  feedbackEmails: ['quickwinappeasa@gmail.com'],   // app reviews and change requests (confirmed by the chair, 18 Dec 2026)
  footer: 'EASA members: preservation documentation and EASA AR100 best practice for motor maintenance and repair are available through EASA.'
};

// ===== Site factors (approved "for now", 18 Dec 2026) =====
const SITE = {
  climate: [['temperate', 'Temperate', 1], ['desert', 'Hot or desert', 1.15], ['tropical', 'Hot and humid', 1.10], ['winter', 'Harsh winters', 1.05]],
  location: [['ac', 'Indoor, air-conditioned', 0.9], ['vent', 'Indoor, ventilated', 1], ['enclosed', 'Indoor, enclosed', 1.15], ['shed', 'Shed / semi-open', 1.1], ['outdoor', 'Outdoor, sun-exposed', 1.1]],
  dust: [['clean', 'Clean or positive pressure', 0.8], ['normal', 'Normal plant', 1], ['dusty', 'Dusty', 1.2], ['vdusty', 'Very dusty (cement, mining, sand)', 1.35]],
  humidity: [['controlled', 'Controlled', 0.9], ['normal', 'Normal', 1], ['high', 'High or wash-down', 1.15]],
  marine: [['inland', 'Onshore, inland', 1], ['coastal', 'Onshore, coastal (salt air)', 1.15], ['offshore', 'Offshore', 1.3]],
  ex: [['safe', 'Safe area', 0], ['z2', 'Zone 2 / 22', 1], ['z1', 'Zone 1 / 21', 2], ['z0', 'Zone 0 / 20', 3]],
  shift: [['1', '1 shift', 2000], ['2', '2 shifts', 4000], ['3', '3 shifts', 6000], ['c', '24/7', 8000], ['0', 'Not running', 0]]
};
const DRIVEN = ['Pump', 'Fan', 'Compressor', 'Conveyor', 'Mixer / agitator', 'Generator', 'Other'];

// ===== Findings (approved by the technical committee chair, 18 Dec 2026) =====
// sev: energy % for severity 1..5. f: site factors applied. kind: 'ie' | 'level' | 'storage'
const FINDINGS = [
 {id:'align', name:'Misalignment, couplings, soft foot', sev:[0.5,1,2,3.5,5],
  types:['Coupling wear','Visible offset','Soft foot','Belt misalignment'],
  chain:'Extra bearing load, then bearing wear and noise, bearing failure, rotor rubbing the stator core, core hot spots, winding failure. Pump or compressor side: coupling and mechanical seal wear, then leaks.',
  vfd:'Check for shaft currents and bearing fluting: install a shaft grounding ring and a high-frequency grounding strap (a plain cable is not enough at high frequency).',
  site:'Look, listen, touch.', action:'Laser alignment and soft foot correction.'},
 {id:'hazard', name:'Visible irregularities and hazards', sev:[1,2,3,4.5,6], f:['humidity','marine'],
  types:['Condensation / fog','Frost / ice','Smoke / heat / fire','Sparks','Puddles','Steam dripping','Oil dripping','Water dripping','Missing covers or fans'],
  chain:'Moisture into the motor, then insulation breakdown and bearing rust, short circuit, winding failure. A missing fan or cover means overheating and faster insulation ageing. Smoke or sparks mean failure is close.',
  site:'Smoke, sparks or fire are always severity 5 and urgent safety.', action:'Repair leaks, refit covers and fans.', urgent:['Smoke / heat / fire','Sparks']},
 {id:'cooling', name:'Cooling system impaired', sev:[1,2,4,6,8], f:['climate','location','dust','marine'],
  types:['Dust on fins / louvers / air intake','Water cooler leaking','Heat exchanger fouled','Paint over paint','Fan or cowl broken / blocked'],
  chain:'Hotter running raises copper resistance and losses. Every 10 °C hotter halves insulation life and grease ages faster, leading to bearing failure, then winding failure. A leaking water cooler puts water in the motor.',
  site:'Ask: was the motor repainted without stripping?', action:'Cleaning (dry ice where allowed), repair or descale the cooler. Blast off all old paint, then a 3-coat system (primer plus 2 top coats), measure thickness after painting: 350 to 500 microns total.'},
 {id:'contam', name:'Contamination and uncleanliness', sev:[0.5,1,2,3,5], f:['dust','humidity','marine'],
  types:['Sand','Salt','Rust','Moisture','Oil mist','Foreign material'],
  chain:'Contaminated grease, then bearing wear and failure. Salt and moisture bring corrosion and tracking in the terminal box, then an insulation fault. Material in the air gap damages rotor and stator.',
  site:'Look, photo.', action:'Cleaning, sealing or a better IP rating, regreasing.', exd:true},
 {id:'smell', name:'Unusual smells', sev:[0.5,1,2,3,4],
  types:['Burnt varnish','Chemical','Ozone'],
  chain:'Burnt varnish means insulation overheating, then a turn-to-turn short and winding failure, often within weeks. Ozone on medium-voltage motors points to partial discharge. A chemical smell means an aggressive atmosphere attacking insulation and seals.',
  vfd:'Check that the motor is inverter-duty and that a dV/dt or sine filter is fitted, especially with long cables.',
  site:'Smell.', action:'Medium-voltage machines: an on-site partial discharge test first, to judge the severity before removing anything. Then insulation resistance and surge test; repair to EASA AR100 if needed.'},
 {id:'noise', name:'Abnormal noises', sev:[0.5,1,2,4,6],
  types:['Bearing friction / grinding','Clinking','Cavitation','Belt squeal / flapping','High-pitched whine'],
  chain:'Bearing noise leads to bearing failure, rotor rub and winding failure. Pump cavitation erodes the impeller, drops efficiency, fails seals. A slipping belt alone often loses 3 to 5%.',
  vfd:'A steady whine can be a low switching frequency (a setting). A washboard sound from the bearing points to fluting from shaft currents: install a shaft grounding ring and a high-frequency grounding strap.',
  site:'Listen.', action:'Ultrasound or vibration check, belt tension or synchronous belts, check the pump operating point.'},
 {id:'temp', name:'Abnormal temperature or humidity', sev:[0.5,1,2,4,6], f:['climate','location','humidity'],
  types:['Too hot to touch (>60 °C)','Belt >10 °C above ambient','Too cold / frozen','Damp air','Light paint browned at bearing area'],
  chain:'A hot motor has higher copper losses; every 10 °C halves insulation life and grease ages faster, leading to bearing then winding failure. A cold or damp machine gets condensation, then an insulation fault at the next start.',
  vfd:'At low speed the shaft-mounted fan cools less: is there a separate cooling fan?',
  site:'Optional IR gun. Photo of browned paint.', action:'Thermography; check cooling, load and the anti-condensation heater.'},
 {id:'vib', name:'Abnormal vibration', sev:[0.5,1,2,3.5,5],
  types:['Felt through the feet','Loose or cracked base','Worn dampers','Instability'],
  chain:'Unbalance or looseness leads to bearing wear, cracks in the feet or base, shaft fatigue, rotor rub and winding failure. Driven side: build-up on fan blades or a worn impeller.',
  vfd:'Vibration only at certain speeds is resonance: set skip frequencies in the drive.',
  site:'Feel. Optional vibration pen: ISO 20816-3 zone A-B = severity 1-2, C = 3-4, D = 5.', action:'Vibration felt underfoot usually points to the skid, base, foundation or soft foot. We recommend a vibration analysis report with FFT spectrum and analysis of each frequency; the customer decides on next steps after the report.'},
 {id:'idle', name:'Idle running and standby machines', sev:[5,10,15,22,30],
  types:['Runs nights / weekends / breaks','Runs without load','Compressor running unloaded','Standby machine not rotated','Standby machine not covered'],
  chain:'Extra running hours shorten bearing and grease life. A standby machine sitting still in the same position gets bearing damage and dust; often it is only started when another one fails.',
  vfd:'Use the drive sleep or auto-stop function. Check the allowed starts per hour.',
  site:'Ask.', action:'Agree switch-off times, timers or compressor sequencing. Keep standby machines maintained and covered, and rotate machines every 2 to 4 weeks.'},
 {id:'size', name:'Oversized, undersized or wrong design', sev:[1,3,5,7,10],
  types:['Motor bigger than the job','Cold, barely loaded motor','Throttled valve','Too many / too few machines','Overloaded motor'],
  chain:'An underloaded motor loses efficiency and power factor (best near full load). An undersized one overloads and overheats. An oversized pump on a throttle valve wastes energy; an oversized compressor often hides leaks.',
  vfd:'On pumps and fans a VFD can correct oversizing by reducing speed; on a constant load it does not help.',
  site:'Optional clamp meter for the real load.', action:'Rewind at the right power, or replace with a correctly sized motor and keep the old one as a spare. A bigger motor does not necessarily run cooler or last longer, and it costs energy every hour it runs.'},
 {id:'ie', name:'Efficiency class (IE1 to IE6)', kind:'ie', types:['Old / rewound many times','Nameplate missing'],
  chain:'Old motors, often rewound many times, run at lower efficiency.',
  site:'Read the nameplate.', action:'Compare a quality rewind to EASA AR100 (keeps the original efficiency) with an upgrade. In Europe IE3 is the minimum since 2021, IE4 for 75 to 200 kW since 2023. IE6 is an anticipated class, not yet IEC official.'},
 {id:'clog', name:'Obstructions and clogs', sev:[2,5,8,12,20],
  types:['Clogged filter / strainer / screen','Vanes or dampers half closed','Bypass valve open','Pipes flexing'],
  chain:'A clogged suction strainer starves the pump: cavitation, impeller and seal damage. Throttling or a bypass moves the pump off its best point: recirculation, heat, vibration. A fouled exchanger raises compressor pressure and running time.',
  vfd:'Without a VFD, flow is often controlled by throttling or bypass: see the VSD finding.',
  site:'Ask the operator about valve and vane positions.', action:'Check the pressure drop across filters, clean or replace filters. No removal needed.'},
 {id:'leak', name:'Leaks (air, steam, oil, water)', sev:[5,10,18,25,35],
  types:['Compressed air','Steam','Oil','Water','Lubricant'],
  chain:'Air leaks make the compressor run longer. Oil on the motor attacks insulation and makes dust stick, then overheating and a winding fault; also a slip hazard. Water gets into the terminal box or motor.',
  vfd:'A VSD compressor in trim position helps once the leaks are fixed.',
  site:'Look, listen.', action:'Ultrasound leak survey, tag and repair, lower the pressure setpoint where possible (each extra bar costs about 7% compressor energy). Steam leaks are a boiler fuel loss, reported separately.'},
 {id:'lube', name:'Lubrication', sev:[0.5,1,2,3,5],
  types:['Grease purged on housing','Grease on winding','Relief port blocked / missing','Grease nipples missing','No greasing records or plan','Old grease visible at relief port'],
  chain:'Too much grease: churning, heat, grease pushed into the winding. Too little: metal contact, bearing failure, rotor rub. Mixed incompatible greases break down.',
  vfd:'Blackened grease can signal shaft currents: install a shaft grounding ring and a high-frequency grounding strap.',
  site:'Visible signs only; ultrasound if available.', action:'Check greasing interval and quantity against the bearing maker, use one compatible grease, ultrasound-assisted greasing, a greasing plan.'},
 {id:'parts', name:'Damaged, loose or corroded parts', sev:[0.5,1,1.5,2.5,4], f:['marine'],
  types:['Cables','Glands','Seals','Fan cover','Terminal box','Shaft'],
  chain:'A loose termination makes a hot joint and voltage unbalance, then overheating, single phasing and a burnt winding. A damaged seal or gland lets in dust and water.',
  vfd:'Use a shielded VFD motor cable, a shaft grounding ring and a high-frequency grounding strap.',
  site:'Optional quick IR of the terminal box.', action:'Tighten, new glands and seals; thermography of panels as a follow-up.'},
 {id:'replaced', name:'Replaced or repaired parts not re-optimised', sev:[1,2,4,6,8],
  types:['New motor, old settings','Replacement fan too big / wrong direction','Pump not back at duty point'],
  chain:'Running off the best point means more heat and vibration, then bearing and seal wear. A new high-efficiency motor slips less and runs faster: on a pump or fan this can cancel the gain.',
  vfd:'The drive may still hold the old motor data: enter the new nameplate, run auto-tune, switch on flux optimisation.',
  site:'Ask: what was replaced recently?', action:'Re-commission the drive and check the speed against the process.'},
 {id:'pq', name:'Power quality', sev:[0.5,1,2,3,4],
  types:['Flickering lights','Humming transformer','Hot / bulging capacitor bank','Unexplained drive trips','Power factor penalties on the bill'],
  chain:'A small voltage unbalance causes a much larger current unbalance and motor heating. Harmonics add heat in motors and transformers and cause capacitor failures.',
  vfd:'Drives without line reactors or filters are often the harmonic source: add a line reactor or harmonic filter.',
  site:'Look, ask.', action:'Power quality survey including the transformer k-rating.'},
 {id:'vsd', name:'Variable speed drive missing or used wrongly', sev:[5,10,20,28,35], pumpFan:true,
  types:['Valve / damper throttling','Bypass open','VFD at full frequency all day','VFD used only for starting','Constant load on a VFD'],
  chain:'Throttling keeps the pump off its best point: vibration, seal and bearing wear. A new VFD brings its own risks: shaft currents, inverter-duty insulation, cooling at low speed.',
  vfd:'Constant load: a VFD is not recommended (the drive loses 2 to 4%). VFD used only for starting: recommend a soft starter.',
  site:'Look at the valve, damper or drive display.', action:'Load profile measurement before deciding. Pumps and fans only: 20% slower uses about half the power.'},
 {id:'mon', name:'No condition monitoring', kind:'level', levels:[2,5,10],
  types:['No sensors on critical machine','Drive data not used'],
  chain:'With no early warning a bearing problem is found only at failure, after rotor rub and winding damage: a cheap repair becomes an expensive one.',
  vfd:'The VFD already records current, power and kWh: reading it is a free first step.',
  site:'Ask: how do you find problems today?', action:'Condition monitoring or annual reviews as a member service.'},
 {id:'store', name:'Storage and preservation', kind:'storage',
  types:['Stored outdoors / uncovered','Near vibrating machines','Shaft ends unprotected / rusty','Space heater not connected','No shaft-turning record'],
  chain:'A still shaft plus nearby vibration causes false brinelling. Grease settles and separates. Moisture enters the winding and insulation resistance drops; the motor fails at start-up or soon after.',
  site:'Look.', action:'Preservation plan: dry covered storage, heater connected, turn the shaft by hand monthly, shaft lock for transport; insulation test and regrease before installing. Preservation documentation is available to EASA members; see EASA AR100.'}
];

// ===== Typical 4-pole efficiencies (%) by rated kW, IEC 60034-30-1 levels (prototype values) =====
const EFF_KW = [0.75,1.1,1.5,2.2,3,4,5.5,7.5,11,15,18.5,22,30,37,45,55,75,90,110,132,160,200];
const EFF = {
 50: {
  1:[72.1,75.0,77.2,79.7,81.5,83.1,84.7,86.0,87.6,88.7,89.3,89.9,90.7,91.2,91.7,92.1,92.7,93.0,93.3,93.5,93.8,94.0],
  2:[79.6,81.4,82.8,84.3,85.5,86.6,87.7,88.7,89.8,90.6,91.2,91.6,92.3,92.7,93.1,93.5,94.0,94.2,94.5,94.7,94.9,95.1],
  3:[82.5,84.1,85.3,86.7,87.7,88.6,89.6,90.4,91.4,92.1,92.6,93.0,93.6,93.9,94.2,94.6,95.0,95.2,95.4,95.6,95.8,96.0],
  4:[85.7,87.2,88.2,89.5,90.4,91.1,91.9,92.6,93.3,93.9,94.2,94.5,94.9,95.2,95.4,95.7,96.0,96.1,96.3,96.4,96.6,96.7]},
 60: {
  1:[78.0,79.0,81.5,83.0,85.0,85.0,87.0,87.5,88.5,89.5,90.5,91.0,91.7,92.4,93.0,93.0,93.2,93.2,93.5,94.1,94.1,94.1],
  2:[82.5,84.0,84.0,87.5,87.5,87.5,89.5,89.5,91.0,91.0,92.4,92.4,93.0,93.0,93.6,94.1,94.5,94.5,95.0,95.0,95.0,95.0],
  3:[85.5,86.5,86.5,89.5,89.5,89.5,91.7,91.7,92.4,93.0,93.6,93.6,94.1,94.5,95.0,95.4,95.4,95.4,95.8,96.2,96.2,96.2],
  4:[87.5,88.5,89.5,91.0,91.0,91.0,92.4,92.4,93.6,94.1,94.5,94.5,95.0,95.4,95.4,95.8,96.2,96.2,96.2,96.5,96.5,96.8]}
};
// numbers below are defaults; values.js / values.json (made from the MASTER values workbook) override them
var SEV_WEIGHT = [0, 1, 2, 4, 7, 12];   // reliability weights for severity 1..5
var CAP = 0.35;                       // max combined saving per machine
var CONSERVATIVE = 0.7;              // all reported savings use 70% of the typical estimate (conservative)
var WORLD_CO2 = 458, ALT = {start: 1000, per100: 0.01, max: 1.3};
const DISCLAIMER = 'Savings, cost and CO₂ figures are potential, indicative estimates based on a short visual walk-around, kept on the conservative side. A detailed survey with measurements would refine them.';

// ===== App version, update check, exchange-rate sources =====
const APP_VERSION = '2.0.0';
const UPDATE_URL = 'https://easaquickwinapp.github.io/easa-quickwin/version.json';
const RATES_URLS = ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json', 'https://latest.currency-api.pages.dev/v1/currencies/eur.json'];

// ===== Values: built-in set (values.js) or a newer approved set loaded through the update check =====
var COUNTRIES = [], VALUES_META = {version: '?', date: ''};
function applyValues(v) {
  if (!v || !v.meta || !Array.isArray(v.countries)) return false;
  for (const f of FINDINGS) { const x = v.findings?.[f.id]; if (!x) continue; if (x.sev && f.sev) f.sev = x.sev.slice(0, 5); if (x.levels && f.levels) f.levels = x.levels.slice(0, 3); }
  for (const [g, opts] of Object.entries(SITE)) for (const o of opts) { const x = v.site?.[g]?.[o[0]]; if (x != null && isFinite(x)) o[2] = x; }
  COUNTRIES = v.countries.filter(c => c && c[0]);
  const c = v.calc || {};
  if (c.cap) CAP = c.cap; if (c.conservative) CONSERVATIVE = c.conservative; if (c.worldCo2) WORLD_CO2 = c.worldCo2;
  if (Array.isArray(c.sevWeight) && c.sevWeight.length === 5) SEV_WEIGHT = [0, ...c.sevWeight];
  if (c.altitudeStart) ALT.start = c.altitudeStart; if (c.altitudePer100m) ALT.per100 = c.altitudePer100m; if (c.altitudeMax) ALT.max = c.altitudeMax;
  VALUES_META = v.meta; return true;
}
const vNewer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 4; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
applyValues(VALUES);
try { const saved = JSON.parse(localStorage.getItem('qw-values') || 'null'); if (saved && vNewer(saved.meta?.version, VALUES.meta.version)) applyValues(saved); } catch {}
