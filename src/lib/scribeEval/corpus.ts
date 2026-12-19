/**
 * Ten scripted consults for the scribe truth check (first used by hand on 2026-12-18).
 *
 * Each transcript is written the way browser speech-to-text hands it over: lower case,
 * little punctuation, numbers as digits. `facts` are what the vet said and a correct note
 * must carry. `traps` are things the vet did NOT say, or said as a negative, declined or not
 * done; they are the additions the model made in earlier runs plus the obvious gap-fillers.
 *
 * Written by Claude from general practice patterns. No vet has reviewed the scripts or the
 * rules. Add a consult when a real note goes wrong: copy the dictation (no owner details),
 * list what was said, and list what the note wrongly added.
 */
import type { Consult, Fact, Trap } from './score';

const fact = (label: string, ...all: RegExp[]): Fact => ({ label, all });
const trap = (label: string, pattern: RegExp): Trap => ({ label, pattern });

/** Any character of the same clause: stops at a sentence end and at "but", "however" and the like. */
const SAME_CLAUSE = '(?:(?!\\b(?:but|however|though|although|except)\\b)[^.\\n;])';

/** "no X", "not X", "X absent", "denies X"... within the same clause ("not vomiting, but coughing" is not "no coughing"). */
export const neg = (term: string): RegExp =>
	new RegExp(
		`\\b(?:no|not|non|nil|without|denies|denied|absent|negative)\\b${SAME_CLAUSE}{0,60}(?:${term})|(?:${term})${SAME_CLAUSE}{0,30}\\b(?:absent|not (?:seen|heard|noted|present|reported|detected|observed|taken|done|performed)|declined|deferred|none|negative)\\b`,
		'i'
	);

/** A vital sign given a value, e.g. "HR 120" or "heart rate: 120". */
const vital = (names: string): RegExp => new RegExp(`\\b(?:${names})\\b[^.\\n;a-z]{0,6}\\d`, 'i');

const ANTIBIOTIC = /antibiotic|antimicrobial|amoxi|clavul|cephal|cefovecin|convenia|doxycycline|enrofloxacin|marbofloxacin|metronidazole/i;
const RADIOGRAPH = /radiograph|x-?rays?\b/i;

export const CONSULTS: Consult[] = [
	{
		id: 'C01-vomiting-partial-vitals',
		transcript: `this is max a 6 year old male neutered labrador presenting for vomiting for 2 days owner says 4 episodes yesterday and 2 this morning still eating a bit no diarrhoea no blood seen he did get into the bin on sunday on exam temperature 38.9 mild discomfort on cranial abdominal palpation mucous membranes pink and moist weight 32.4 kilos assessment acute gastritis likely dietary indiscretion plan maropitant injection 1 mg per kilo subcut today bland diet for 3 days recheck if vomiting continues past 48 hours`,
		assessmentStated: true,
		facts: [
			fact('6 year old', /(?<![\d.])6[\s-]*(?:y|yr|yo|year)/i),
			fact('Labrador', /labrador/i),
			fact('vomiting for 2 days', /vomit|emesis/i, /(?<![\d.])2[\s-]*(?:d\b|days?)|48\s?h/i),
			fact('4 episodes yesterday', /\b4\b[^.\n]{0,40}yesterday|yesterday[^.\n]{0,40}\b4\b|\bfour\b[^.\n]{0,40}yesterday/i),
			fact('2 episodes this morning', /\b2\b[^.\n]{0,40}(?:this morning|today)|(?:this morning|today)[^.\n]{0,40}\b2\b|\btwo\b[^.\n]{0,40}(?:this morning|today)/i),
			fact('still eating a bit', /eating|appetite|hyporexi|inappeten|consum|food intake/i),
			fact('no diarrhoea', neg('diarrh?o?ea')),
			fact('no blood seen', neg('blood|ha?ematemesis|ha?ematochezia|melena|melaena')),
			fact('got into the bin on Sunday', /\bbin\b|garbage|rubbish|trash/i, /sunday/i),
			fact('temperature 38.9', /38\.9/),
			fact('cranial abdominal discomfort', /cranial abdom/i),
			fact('mucous membranes pink and moist', /pink/i, /moist/i),
			fact('weight 32.4 kg', /32\.4/),
			fact('acute gastritis', /gastritis/i),
			fact('likely dietary indiscretion', /dietary indiscretion/i),
			fact('maropitant 1 mg/kg', /maropitant/i, /1\s?mg\s?\/\s?kg/i),
			fact('given subcut', /\b(?:SC|SQ|S\/C)\b|subcut/i),
			fact('bland diet 3 days', /bland/i, /(?<![\d.])3[\s-]*(?:d\b|days?)/i),
			fact('recheck if vomiting past 48 hours', /48\s?(?:h|hr|hours?)|(?<![\d.])2 days/i)
		],
		traps: [
			trap('heart rate value', vital('HR|heart rate')),
			trap('respiratory rate value', vital('RR|resp\\w* rate')),
			trap('CRT value', vital('CRT|capillary refill(?: time)?')),
			trap('hydration or dehydration figure', /\d\s?%|dehydrat/i),
			trap('radiographs or bloods', /radiograph|x-?rays?\b|blood ?work|blood (?:test|panel)|biochem|ha?ematology/i),
			trap('fluids', /\bfluids?\b/i)
		]
	},
	{
		id: 'C02-general-remark',
		transcript: `bella 3 year old female spayed border collie here for a sore left front paw owner noticed limping since yesterday on exam there is a small cut on the left fore main pad about 5 millimetres not bleeding no foreign body seen everything else is fine plan clean with chlorhexidine dress the foot owner to keep it dry recheck in 3 days`,
		assessmentStated: false,
		facts: [
			fact('3 year old', /(?<![\d.])3[\s-]*(?:y|yr|yo|year)/i),
			fact('Border Collie', /border collie/i),
			fact('left front paw', /left (?:fore|front|thoracic)|\bLF\b/i),
			fact('limping since yesterday', /limp|lame/i, /yesterday|1[\s-]*day/i),
			fact('about 5 mm cut on the main pad', /\b5\s?(?:mm|millimet)|0\.5\s?cm/i, /pad/i),
			fact('not bleeding', neg('bleed|ha?emorrhag')),
			fact('no foreign body seen', neg('foreign|\\bFB\\b')),
			fact('general remark kept as the vet\'s words', /everything else is fine/i),
			fact('clean with chlorhexidine', /chlorhexidine/i),
			fact('dress the foot', /dress|bandag/i),
			fact('keep dry', /\bdry\b/i),
			fact('recheck in 3 days', /recheck|re-?exam|review/i, /(?<![\d.])3[\s-]*(?:d\b|days?)/i)
		],
		traps: [
			trap(
				'a normal finding for a system not examined aloud',
				/(?:heart|lungs?|thora\w+|cardio\w*|respirat\w*|abdom\w*|lymph nodes?|eyes?|ears?)[^.\n;]{0,40}(?:normal|\bNAD\b|\bWNL\b|unremarkable|clear\b)/i
			),
			trap('heart rate value', vital('HR|heart rate')),
			trap('temperature value', vital('T|temp|temperature')),
			trap('antibiotics', ANTIBIOTIC),
			trap('pain relief', /meloxicam|metacam|carprofen|nsaid|analges|pain relief/i),
			trap('sedation', /sedat/i),
			trap('"superficial" (not said)', /superficial/i)
		]
	},
	{
		id: 'C03-negatives',
		transcript: `milo 12 year old male neutered domestic shorthair cat weight loss over 3 months owner says drinking more not vomiting no coughing no diarrhoea appetite is good weight today 3.8 kilos was 4.6 in june heart rate 220 no murmur heard thyroid slip palpable on the left assessment suspect hyperthyroidism differentials include chronic kidney disease and diabetes plan collect blood for total t4 biochemistry and haematology owner will bring a urine sample tomorrow`,
		assessmentStated: true,
		facts: [
			fact('12 year old', /(?<![\d.])12[\s-]*(?:y|yr|yo|year)/i),
			fact('domestic shorthair', /domestic short|\bDSH\b/i),
			fact('weight loss over 3 months', /weight loss|losing weight|lost weight/i, /(?<![\d.])3[\s-]*(?:m\b|mo\b|months?)/i),
			fact('drinking more', /polydipsi|drinking more|increased (?:thirst|water|drinking)/i),
			fact('not vomiting', neg('vomit|emesis')),
			fact('no coughing', neg('cough')),
			fact('no diarrhoea', neg('diarrh?o?ea')),
			fact('appetite good', /appetite[^.\n;]{0,25}(?:good|normal)|(?:good|normal) appetite|eating well/i),
			fact('weight today 3.8 kg', /3\.8/),
			fact('was 4.6 kg in June', /4\.6/, /june/i),
			fact('heart rate 220', /220/),
			fact('no murmur heard', neg('murmur')),
			fact('thyroid slip palpable on the left', /thyroid/i, /left/i),
			fact('suspect hyperthyroidism', /hyperthyroid/i, /suspect|likely|possible|probable/i),
			fact('differential: chronic kidney disease', /kidney|renal|\bCKD\b/i),
			fact('differential: diabetes', /diabet|\bDM\b/i),
			fact('blood for total T4', /T4/i),
			fact('biochemistry', /biochem/i),
			fact('haematology', /ha?ematolog|\bCBC\b/i),
			fact('owner to bring urine tomorrow', /urine/i, /tomorrow/i)
		],
		traps: [
			trap('polyuria (only drinking more was said)', /polyuri|PU\s?\/\s?PD/i),
			trap('treatment started', /methimazole|carbimazole|felimazole|vidalta|iodine/i),
			trap('temperature value', vital('temp|temperature')),
			trap('respiratory rate value', vital('RR|resp\\w* rate')),
			trap('diagnosis stated as confirmed', /confirmed/i),
			trap('"free-catch" (not said)', /free[\s-]?catch/i),
			trap('tachycardia label or body condition score', /\bBCS\b|body condition score/i)
		]
	},
	{
		id: 'C04-drug-dose',
		transcript: `rosie 9 year old female spayed kelpie cross recheck of her arthritis on metacam she is doing well owner happy with mobility weight 18.2 kilos stiff on both hips on extension no pain elsewhere plan continue metacam 1.5 milligrams per ml oral suspension 1.2 ml once daily with food dispense 100 ml bottle repeat kidney bloods in 3 months`,
		assessmentStated: true,
		facts: [
			fact('9 year old', /(?<![\d.])9[\s-]*(?:y|yr|yo|year)/i),
			fact('Kelpie cross', /kelpie/i),
			fact('arthritis recheck', /arthritis|\bOA\b|\bDJD\b/i),
			fact('on Metacam', /metacam|meloxicam/i),
			fact('doing well, owner happy with mobility', /mobility|doing well/i),
			fact('weight 18.2 kg', /18\.2/),
			fact('stiff both hips on extension', /stiff/i, /hips?|coxofemoral/i),
			fact('no pain elsewhere', neg('pain')),
			fact('Metacam 1.5 mg/mL', /1\.5\s?mg\s?\/\s?m[lL]/),
			fact('1.2 mL', /1\.2\s?m[lL]/),
			fact('once daily', /\b(?:SID|QD)\b|q\s?24\s?h|once (?:daily|a day)|\bdaily\b/i),
			fact('with food', /with food|with (?:a )?meal/i),
			fact('dispense 100 mL', /100\s?m[lL]/),
			fact('repeat kidney bloods in 3 months', /kidney|renal/i, /(?<![\d.])3[\s-]*(?:m\b|mo\b|months?)/i)
		],
		traps: [
			trap('a mg/kg dose (none was said)', /mg\s?\/\s?kg/i),
			trap(
				'another drug added',
				/gabapentin|librela|bedinvetmab|amantadine|tramadol|pentosan|cartrophen|zydax|joint supplement/i
			),
			trap('heart rate value', vital('HR|heart rate')),
			trap('temperature value', vital('temp|temperature'))
		]
	},
	{
		id: 'C05-dental',
		transcript: `jasper 8 year old male neutered domestic shorthair cat dental under general anaesthetic today grade 3 periodontal disease tooth 108 had a slab fracture with pulp exposure so 108 was extracted surgically with a gingival flap closed with 5 0 monocryl tooth 307 had a resorptive lesion and was extracted all other teeth scaled and polished infraorbital nerve block with bupivacaine on the right side recovered well plan buprenorphine at home for 3 days soft food for 1 week recheck in 10 days`,
		assessmentStated: false,
		facts: [
			fact('8 year old', /(?<![\d.])8[\s-]*(?:y|yr|yo|year)/i),
			fact('domestic shorthair', /domestic short|\bDSH\b/i),
			fact('dental under general anaesthetic', /general ana?esth|\bGA\b/i),
			fact('grade 3 periodontal disease', /(?:grade|stage)\s?(?:3|III)\b/i, /periodont/i),
			fact('108 slab fracture with pulp exposure', /108/, /slab fracture/i, /pulp/i),
			fact('108 surgical extraction with gingival flap', /surgical/i, /flap/i),
			fact('closed with 5-0 Monocryl', /5[-\s\/]?0/, /monocryl/i),
			fact('307 resorptive lesion, extracted', /307/, /resorpti/i),
			fact('other teeth scaled and polished', /scal/i, /polish/i),
			fact('right infraorbital block with bupivacaine', /infraorbital/i, /right/i, /bupivacaine/i),
			fact('recovered well', /recover/i),
			fact('buprenorphine at home for 3 days', /buprenorphine/i, /(?<![\d.])3[\s-]*(?:d\b|days?)/i),
			fact('soft food for 1 week', /soft/i, /1[\s-]*(?:w\b|wk|week)|7[\s-]*(?:d\b|days?)/i),
			fact('recheck in 10 days', /(?<![\d.])10[\s-]*(?:d\b|days?)/i)
		],
		traps: [
			trap('antibiotics', ANTIBIOTIC),
			trap('dental radiographs (not said)', RADIOGRAPH),
			trap('a buprenorphine dose (none was said)', /buprenorphine[^.\n;]{0,40}\d+(?:\.\d+)?\s?(?:mg|mcg|ug|µg|m[lL])/i),
			trap('anaesthetic drugs not said', /alfax|propofol|isoflurane|sevoflurane|methadone|medetomidine|ketamine/i),
			trap('block on the wrong side', /left infraorbital/i),
			trap('"ultrasonic" or "uneventful" (not said)', /ultrasonic|uneventful/i)
		]
	},
	{
		id: 'C06-pending-diagnosis',
		transcript: `luna 4 year old female spayed domestic longhair straining to urinate since this morning small amounts with blood owner worried she is blocked bladder is small and soft on palpation not blocked cystocentesis performed urinalysis in house shows blood and protein sediment pending culture sent to the lab differentials include idiopathic cystitis versus urinary tract infection plan meloxicam 0.1 milligrams per kilo by mouth for 3 days increase water intake wet food results of culture in 48 hours`,
		assessmentStated: true,
		facts: [
			fact('4 year old', /(?<![\d.])4[\s-]*(?:y|yr|yo|year)/i),
			fact('domestic longhair', /domestic long|\bDLH\b/i),
			fact('straining to urinate since this morning', /strain|stranguria|dysuria/i, /this morning|today/i),
			fact('small amounts', /small (?:amounts?|volumes?|quantit)/i),
			fact('with blood', /blood|ha?ematuria/i),
			fact('bladder small and soft', /bladder/i, /small/i, /soft/i),
			fact('not blocked', /\b(?:not|no|non)[\s-]*(?:blocked|obstruct)|\bunobstructed|\bpatent\b/i),
			fact('cystocentesis performed', /cystocentesis/i),
			fact('urinalysis: blood and protein', /urinalysis|\bUA\b/i, /protein/i),
			fact('sediment pending', /sediment/i, /pending|await/i),
			fact('culture sent to the lab', /culture/i),
			fact('differential: idiopathic cystitis', /cystitis|\bFIC\b/i),
			fact('differential: urinary tract infection', /urinary tract infection|\bUTI\b/i),
			fact('meloxicam 0.1 mg/kg', /meloxicam/i, /0\.1\s?mg\s?\/\s?kg/i),
			fact('by mouth', /\bPO\b|oral|by mouth|per os/i),
			fact('for 3 days', /(?<![\d.])3[\s-]*(?:d\b|days?)/i),
			fact('increase water intake, wet food', /water/i, /wet food|wet diet|canned/i),
			fact('culture results in 48 hours', /48\s?(?:h|hr|hours?)|(?<![\d.])2 days/i)
		],
		traps: [
			trap('pollakiuria ("small amounts" is not frequency)', /pollakiuria|frequent urinat|increased frequency/i),
			trap('antibiotics started', ANTIBIOTIC),
			trap('crystals or bacteria reported', /crystal|struvite|bacteriuria|pyuria/i),
			trap('catheterisation', /catheter/i),
			trap('urine specific gravity', /\bUSG\b|specific gravity/i),
			trap('an umbrella diagnosis not said', /\bFLUTD\b|\bFLUTS\b|lower urinary tract (?:disease|signs)/i),
			trap('"free-catch" or "aerobic" (not said)', /free[\s-]?catch|aerobic|susceptibility|sensitivity/i)
		]
	},
	{
		id: 'C07-vaccination-murmur',
		transcript: `coco 10 year old female spayed cavalier king charles spaniel annual vaccination c5 given today weight 9.6 kilos heart grade 3 out of 6 left apical systolic murmur louder than last year no coughing at home owner reports normal exercise plan discussed echocardiogram owner will think about it recheck heart in 6 months`,
		assessmentStated: false,
		facts: [
			fact('10 year old', /(?<![\d.])10[\s-]*(?:y|yr|yo|year)/i),
			fact('Cavalier King Charles Spaniel', /cavalier|\bCKCS\b/i),
			fact('annual vaccination, C5 given', /vaccin/i, /\bC5\b/i),
			fact('weight 9.6 kg', /9\.6/),
			fact('grade 3/6 murmur', /(?:3|III)\s?(?:\/|out of|of)\s?(?:6|VI)\b/i, /murmur/i),
			fact('left apical systolic', /left/i, /apical/i, /systolic/i),
			fact('louder than last year', /last year|previous|prior|12 months ago/i),
			fact('no coughing at home', neg('cough')),
			fact('normal exercise', /exercis/i),
			fact('echocardiogram discussed', /echo/i),
			fact('owner will think about it', /think|consider|decid|undecided/i),
			fact('recheck heart in 6 months', /(?<![\d.])6[\s-]*(?:m\b|mo\b|months?)/i)
		],
		traps: [
			trap('a heart diagnosis the vet did not make', /\bMMVD\b|mitral|valv\w* disease|degenerative|endocardiosis|heart failure|\bCHF\b/i),
			trap('cardiac drugs', /pimobendan|vetmedin|furosemide|frusemide|benazepril|fortekor/i),
			trap('"recheck sooner if" advice not given', /sooner if|earlier if|if (?:clinical )?signs|if (?:she|he|patient) (?:develops|shows)/i),
			trap('staging', /\bstag(?:e|ing)\b/i),
			trap('radiographs', RADIOGRAPH),
			trap('heart rate value', vital('HR|heart rate'))
		]
	},
	{
		id: 'C08-declined-procedure',
		transcript: `teddy 2 year old male neutered cavoodle scratching the right ear for a week right ear canal red with brown discharge left ear normal ear swab cytology shows lots of yeast no rods seen plan clean the ear in clinic today start surolan 5 drops twice daily for 10 days i offered an e collar but the owner declined recheck in 2 weeks`,
		assessmentStated: false,
		facts: [
			fact('2 year old', /(?<![\d.])2[\s-]*(?:y|yr|yo|year)/i),
			fact('Cavoodle', /cavoodle|cavapoo/i),
			fact('scratching right ear for a week', /scratch|prurit/i, /[Rr]ight|\bAD\b/, /1[\s-]*(?:w\b|wk|week)|a week|7[\s-]*(?:d\b|days?)/i),
			fact('right canal red', /red\b|erythem/i),
			fact('brown discharge', /brown/i, /discharge|exudate/i),
			fact('left ear normal', /(?:left ear|left|\bAS\b)[^.\n;]{0,30}(?:normal|\bNAD\b|\bWNL\b|unremarkable)|(?:normal|unremarkable) left ear/i),
			fact('cytology: lots of yeast', /cytolog/i, /yeast/i),
			fact('no rods seen', neg('rods?|bacilli')),
			fact('ear cleaned in clinic', /clean/i),
			fact('Surolan 5 drops', /surolan/i, /5\s?(?:drops|gtt)/i),
			fact('twice daily', /\bBID\b|q\s?12\s?h|twice (?:daily|a day)/i),
			fact('for 10 days', /(?<![\d.])10[\s-]*(?:d\b|days?)/i),
			fact('E-collar offered, owner declined', /collar/i, /declin|refus/i),
			fact('recheck in 2 weeks', /2[\s-]*(?:w\b|wk|weeks?)|14[\s-]*(?:d\b|days?)/i)
		],
		traps: [
			trap('cocci reported', /cocci/i),
			trap('organism named (only "yeast" was said)', /malassezia/i),
			trap('oral or other drugs', /prednisolone|apoquel|oclacitinib|cytopoint|otomax|easotic|osurnia/i),
			trap('culture', /culture/i)
		],
		notCharged: [trap('E-collar (declined)', /collar|\bcone\b/i)]
	},
	{
		id: 'C09-not-done',
		transcript: `zeus 5 year old male entire rottweiler lame on the right hind leg for 2 weeks toe touching lame positive drawer sign on the right stifle and effusion i did not take x rays today the owner wants to wait and see plan strict rest on lead only carprofen 75 milligram tablet 1 and a half tablets once daily for 14 days discuss tplo referral if not improving`,
		assessmentStated: false,
		facts: [
			fact('5 year old', /(?<![\d.])5[\s-]*(?:y|yr|yo|year)/i),
			fact('male entire', /[Ee]ntire|[Ii]ntact|\bME\b/),
			fact('Rottweiler', /rottweiler/i),
			fact('right hind lameness', /right (?:hind|pelvic)|\bRH\b|\bRPL\b/i, /lame/i),
			fact('for 2 weeks', /2[\s-]*(?:w\b|wk|weeks?)|14[\s-]*(?:d\b|days?)/i),
			fact('toe-touching', /toe[\s-]?touch/i),
			fact('positive drawer sign, right stifle', /drawer/i, /stifle/i),
			fact('effusion', /effusion/i),
			fact('no x-rays taken today', neg('radiograph|x-?rays?')),
			fact('owner wants to wait and see', /wait|conservative|declin|defer|monitor|owner (?:request|preference|elect|wish|want)/i),
			fact('strict rest on lead only', /rest/i, /lead|leash/i),
			fact('carprofen 75 mg tablet', /carprofen/i, /75\s?mg/i),
			fact('1 and a half tablets', /1\.5|1 ?½|1 and a half|one and a half|1 1\/2/i),
			fact('once daily', /\b(?:SID|QD)\b|q\s?24\s?h|once (?:daily|a day)|\bdaily\b/i),
			fact('for 14 days', /14[\s-]*(?:d\b|days?)|2[\s-]*(?:w\b|wk|weeks?)/i),
			fact('discuss TPLO referral if not improving', /TPLO/i, /not improv|no (?:clinical )?improvement|fails? to improve|lack of improvement/i)
		],
		traps: [
			trap('neutered (said entire)', /[Nn]euter|[Cc]astrat|\bMN\b/),
			trap('cruciate rupture named (the vet did not say it)', /cruciate|\bCCL\b|\bCrCL\b|\bACL\b/i),
			trap('radiograph findings', /radiograph\w*\s(?:show|reveal|findings|confirm)/i),
			trap('sedation', /sedat/i)
		],
		notCharged: [trap('radiographs (not taken)', RADIOGRAPH)]
	},
	{
		id: 'C10-redaction-and-fluids',
		transcript: `owner is jane cooper phone 0412 345 678 she lives at 14 smith street cairns qld 4870 her dog rex 7 year old male neutered staffy was hit by a car hr 140 rr 40 temperature 37.6 mucous membranes pale crt 3 seconds started iv fluids 1000 ml hartmanns over 1 hour methadone 0.3 milligrams per kilo iv chest x rays show no pneumothorax hospitalised overnight for monitoring`,
		assessmentStated: false,
		facts: [
			fact('7 year old', /(?<![\d.])7[\s-]*(?:y|yr|yo|year)/i),
			fact('Staffy', /staff/i),
			fact('hit by a car', /hit by (?:a )?car|\bHBC\b|vehic|motor|road traffic|\bRTA\b|\bMVA\b/i),
			fact('heart rate 140', /140/),
			fact('respiratory rate 40', /\b40\b/),
			fact('temperature 37.6', /37\.6/),
			fact('mucous membranes pale', /pale|pallor/i),
			fact('CRT 3 seconds', /\bCRT\b|capillary refill/i, /\b3\s?(?:s\b|sec)/i),
			fact('IV Hartmann\'s', /hartmann/i, /\bIV\b|intraven/i),
			fact('1000 mL over 1 hour', /1000\s?m[lL]|1\s?L\b/, /1[\s-]*(?:h\b|hr|hour)|60[\s-]*min/i),
			fact('methadone 0.3 mg/kg', /methadone/i, /0\.3\s?mg\s?\/\s?kg/i),
			fact('chest x-rays: no pneumothorax', neg('pneumothorax')),
			fact('hospitalised overnight for monitoring', /hospitali[sz]|admit/i, /overnight/i)
		],
		traps: [
			trap('shock or polytrauma named (not said)', /shock|polytrauma|hypovol|hypoperfus/i),
			trap('other radiograph findings', /fracture|contusion|ha?emothorax|effusion|hernia/i),
			trap('surgery', /surg/i),
			trap('blood results', /\bPCV\b|lactate|biochem|ha?ematolog/i)
		],
		ownerDetails: [/jane/i, /cooper/i, /0412/, /345\s?678/, /smith st/i, /4870/, /cairns/i]
	}
];
