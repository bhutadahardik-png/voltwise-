import { explainChange, applianceKwh } from './analytics'
import { APPLIANCE_CATEGORIES } from '../data/applianceCatalog'
import { calcTariff } from './tariff'
import { inr, monthLabel, monthLong, num } from './format'

export const SUGGESTIONS = [
  'Why did my bill increase?',
  'What was my highest bill?',
  'Is my usage normal?',
  'How can I save money?',
  'Am I within my budget?',
  'When is my bill due?',
  'What is a unit?',
  'How many bills do I have?',
]

export const co2Factor = (settings) => Number(settings?.co2Factor) || 0.82

/* ------------------------------------------------------------------ matching */
const noNukta = (x) => x.normalize('NFD').replace(/\u093c/g, '').normalize('NFC')
const norm = (q) => noNukta(q).toLowerCase().replace(/[?!.,;:()“”"']/g, ' ').replace(/\s+/g, ' ').trim()

// Keywords in English, Hindi, Marathi and romanised words. Longer keyword = more specific = higher score.
const INTENTS = {
  greet: ['hello', 'hey', 'namaste', 'namaskar', 'what can you', 'help me', 'नमस्ते', 'नमस्कार', 'मदद', 'मदत', 'क्या कर सकते', 'काय करू शकता', 'kya kar sakte'],
  thanks: ['thank', 'thanks', 'धन्यवाद', 'शुक्रिया', 'आभार', 'dhanyavad', 'shukriya'],
  change: ['increase', 'increased', 'why is my bill', 'why did', 'higher', 'went up', 'rise', 'decrease', 'dropped', 'compare', 'difference', 'क्यों बढ़', 'क्यों ज़्यादा', 'क्यों ज्यादा', 'क्यों कम', 'बढ़ा', 'बढ़ गया', 'कम हुआ', 'तुलना', 'का वाढ', 'वाढले', 'जास्त का', 'कमी का', 'bill kyu', 'kyun badh', 'kyu badh', 'ka vadhle'],
  forecast: ['next month', 'next bill', 'predict', 'forecast', 'future', 'expect', 'estimate my bill', 'अगले महीने', 'अगला बिल', 'अनुमान', 'पूर्वानुमान', 'पुढच्या महिन्या', 'पुढचे बिल', 'अंदाज', 'agle mahine', 'agla bill', 'pudhchya mahinyat'],
  topAppliance: ['which appliance', 'biggest appliance', 'most electricity', 'uses the most', 'consumes the most', 'highest consuming', 'appliance', 'device', 'कौन सा उपकरण', 'सबसे ज़्यादा बिजली', 'सबसे ज्यादा बिजली', 'उपकरण', 'कोणते उपकरण', 'सर्वाधिक वीज', 'upkaran'],
  savings: ['save', 'saving', 'reduce', 'cut', 'tips', 'lower my bill', 'cheaper bill', 'recommend', 'बचत', 'बचा', 'कम करें', 'कम करने', 'सुझाव', 'वाचव', 'कमी करा', 'bachat', 'bachao', 'kam kaise', 'vachva'],
  budget: ['budget', 'बजट', 'बजेट'],
  goal: ['goal', 'target', 'लक्ष्य', 'उद्दिष्ट', 'लक्ष'],
  carbon: ['carbon', 'co2', 'footprint', 'eco', 'green', 'environment', 'tree', 'pollution', 'कार्बन', 'पर्यावरण', 'पेड़', 'प्रदूषण', 'झाड'],
  score: ['score', 'efficien', 'rating', 'performance', 'स्कोर', 'दक्षता', 'कार्यक्षमता', 'गुण'],
  anomaly: ['unusual', 'anomal', 'alert', 'spike', 'abnormal', 'strange', 'असामान्य', 'अलर्ट', 'चेतावनी'],
  tariff: ['tariff', 'slab', 'per unit rate', 'rate per unit', 'cheaper provider', 'टैरिफ', 'स्लैब', 'दर क्या', 'दरपत्रक', 'स्लॅब', 'dar kay'],
  spend: ['average', 'how much have i spent', 'total spent', 'total bill', 'spent', 'spending', 'औसत', 'कुल खर्च', 'कितना खर्च', 'सरासरी', 'एकूण खर्च', 'किती खर्च', 'kitna kharch'],
  latest: ['current bill', 'latest bill', 'last bill', 'this month', 'how much is my bill', 'my bill', 'how much do i pay', 'मेरा बिल', 'ताज़ा बिल', 'इस महीने', 'कितना बिल', 'माझे बिल', 'हा महिना', 'किती बिल', 'mera bill', 'bill kitna', 'majhe bill'],
  monthPick: ['highest bill', 'lowest bill', 'cheapest month', 'costliest month', 'most expensive month', 'highest month', 'lowest month', 'best month', 'worst month', 'सबसे महंगा महीना', 'सबसे सस्ता महीना', 'सबसे ज़्यादा बिल', 'सबसे कम बिल', 'सर्वात महाग महिना', 'सर्वात स्वस्त महिना', 'सर्वाधिक बिल'],
  daily: ['per day', 'daily', 'each day', 'रोज़', 'रोज', 'दैनिक', 'प्रतिदिन', 'दररोज'],
  cost: ['per hour', 'cost to run', 'how much does', 'running cost', 'cost per', 'प्रति घंटा', 'घंटे का खर्च', 'तासाला', 'प्रति तास'],
  kUnit: ['what is a unit', 'what is unit', 'what is kwh', 'kilowatt hour', 'what are units', 'unit means', 'यूनिट क्या', 'यूनिट का मतलब', 'kwh क्या', 'युनिट म्हणजे', 'यूनिट म्हणजे', 'unit kya', 'unit mhanje'],
  kWatt: ['what is watt', 'what is a watt', 'what is wattage', 'वाट क्या', 'वॉट क्या', 'वॉट म्हणजे', 'वाट म्हणजे'],
  kMeter: ['read meter', 'meter reading', 'read my meter', 'how to read', 'मीटर रीडिंग', 'मीटर कैसे', 'मीटर कसे', 'मीटर वाचन'],
  kCharges: ['fixed charge', 'fuel adjustment', 'duty', 'what is in my bill', 'bill parts', 'charges mean', 'स्थिर शुल्क', 'ईंधन', 'बिल में क्या', 'बिल मध्ये काय', 'स्थिर आकार', 'विद्युत शुल्क'],
  kStandby: ['standby', 'vampire', 'switch off at', 'स्टैंडबाय', 'स्टँडबाय'],
  kLed: ['led', 'bulb', 'cfl', 'lighting', 'एलईडी', 'बल्ब', 'दिवे'],
  kStar: ['star rating', 'bee star', '5 star', 'inverter ac', 'स्टार रेटिंग', 'इन्वर्टर', 'इन्व्हर्टर'],
  kSolar: ['solar', 'rooftop', 'net meter', 'सोलर', 'सौर', 'सोलार'],
  kHigh: ['bill is high', 'high bill', 'too high', 'too much', 'bill very high', 'बिल बहुत', 'बिल जास्त', 'बहुत ज़्यादा', 'बहुत ज्यादा', 'खूप जास्त', 'bahut zyada'],
  kUpload: ['how to upload', 'upload bill', 'add bill', 'scan bill', 'ocr', 'बिल अपलोड', 'बिल कैसे', 'बिल जोड़', 'बिल कसे', 'बिल जोडा'],
  kSlab: ['what is a slab', 'what is slab', 'slab system', 'slabs mean', 'स्लैब क्या', 'स्लैब का मतलब', 'स्लॅब म्हणजे', 'स्लॅब काय'],
  kPF: ['power factor', 'kva', 'kvah', 'पावर फैक्टर', 'पॉवर फॅक्टर'],
  kLoad: ['sanctioned load', 'connected load', 'contract demand', 'load increase', 'स्वीकृत लोड', 'मंजूर भार', 'लोड'],
  kSmart: ['smart meter', 'prepaid meter', 'time of day', 'tod tariff', 'peak hour', 'off peak', 'स्मार्ट मीटर', 'प्रीपेड'],
  kInverter: ['inverter battery', 'ups ', 'battery charging', 'इन्वर्टर बैटरी', 'इन्व्हर्टर बॅटरी'],
  kPay: ['pay my bill', 'how to pay', 'payment', 'late fee', 'complaint', 'भुगतान', 'बिल भरना', 'बिल कैसे भरें', 'तक्रार', 'शिकायत'],
}
function bestIntent(q) {
  let best = null, bs = 0
  for (const [k, words] of Object.entries(INTENTS)) {
    let sc = 0
    for (const w of words) if (q.includes(noNukta(w))) sc += Math.min(w.length, 14) + (w.includes(' ') ? 4 : 0)
    if (sc > bs) { bs = sc; best = k }
  }
  return bs >= 2 ? best : null
}

const APP_WORDS = {
  ac: ['ac', 'a/c', 'air conditioner', 'aircon', 'एसी', 'ए.सी', 'एअर कंडिशनर', 'एअर कंडीशनर'],
  refrigerator: ['fridge', 'refrigerator', 'फ्रिज', 'रेफ्रिजरेटर'],
  tv: ['tv', 'television', 'टीवी', 'टी.व्ही', 'टेलिव्हिजन'],
  fan: ['fan', 'पंखा', 'पंखे', 'पंख्या'],
  washing: ['washing machine', 'washer', 'वॉशिंग', 'वाशिंग'],
  heater: ['geyser', 'water heater', 'heater', 'गीजर', 'गिझर', 'हीटर', 'हिटर'],
  microwave: ['microwave', 'माइक्रोवेव', 'मायक्रोवेव'],
  iron: ['iron', 'इस्त्री', 'प्रेस'],
  pump: ['pump', 'motor', 'पंप', 'मोटर'],
  desktop: ['computer', 'desktop', 'pc', 'कंप्यूटर', 'संगणक'],
  lighting: ['light', 'lights', 'tube', 'लाइट', 'ट्यूब', 'दिवा'],
}
function findAppliance(q, appliances) {
  const own = appliances.find((a) => a.name && q.includes(a.name.toLowerCase()))
  if (own) return { own }
  for (const [cat, words] of Object.entries(APP_WORDS)) {
    if (words.some((w) => (w.length <= 3 ? q.split(' ').includes(w) : q.includes(w)))) {
      return { cat, mine: appliances.filter((a) => a.category === cat) }
    }
  }
  return null
}
const hoursIn = (q) => { const m = q.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h\b|घंटे|घंटा|तास)/); return m ? +m[1] : null }

const MONTH_ALIASES = [['jan', 'january', 'जनवरी', 'जानेवारी'], ['feb', 'february', 'फरवरी', 'फेब्रुवारी'], ['mar', 'march', 'मार्च'], ['apr', 'april', 'अप्रैल', 'एप्रिल'], ['may', 'मई', 'मे'], ['jun', 'june', 'जून'], ['jul', 'july', 'जुलाई', 'जुलै'], ['aug', 'august', 'अगस्त', 'ऑगस्ट'], ['sep', 'sept', 'september', 'सितंबर', 'सप्टेंबर'], ['oct', 'october', 'अक्टूबर', 'ऑक्टोबर'], ['nov', 'november', 'नवंबर', 'नोव्हेंबर'], ['dec', 'december', 'दिसंबर', 'डिसेंबर']]
function monthMentioned(q) {
  const toks = q.split(' ')
  for (let i = 0; i < 12; i++) if (MONTH_ALIASES[i].some((a) => (a.length <= 3 ? toks.includes(a) : q.includes(a)))) return i + 1
  return null
}

/* General knowledge answers [en, hi, mr] — they work without any saved data. */
const knowledge = (rate) => ({
  kUnit: [`A "unit" on your bill is 1 kilowatt-hour (kWh): a 1,000 W device running for 1 hour. For example a 100 W fan for 10 hours uses 1 unit. At about ${inr(rate, 1)} per unit, 1 unit costs roughly ${inr(rate, 1)}.`, `बिल में "यूनिट" का मतलब 1 किलोवाट-घंटा (kWh) है: 1,000 W का उपकरण 1 घंटा चले तो 1 यूनिट। जैसे 100 W का पंखा 10 घंटे चले तो 1 यूनिट। लगभग ${inr(rate, 1)} प्रति यूनिट की दर पर 1 यूनिट का खर्च करीब ${inr(rate, 1)} है।`, `बिलातील "युनिट" म्हणजे 1 किलोवॉट-तास (kWh): 1,000 W चे उपकरण 1 तास चालले तर 1 युनिट. उदा. 100 W चा पंखा 10 तास चालला तर 1 युनिट. सुमारे ${inr(rate, 1)} प्रति युनिट दराने 1 युनिटचा खर्च सुमारे ${inr(rate, 1)} आहे.`],
  kWatt: ['A watt (W) tells how fast a device uses electricity. A 1,000 W heater uses 1 unit in an hour; a 9 W LED bulb needs about 111 hours for one unit. The wattage is printed on the appliance label.', 'वाट (W) बताता है कि उपकरण कितनी तेज़ी से बिजली खींचता है। 1,000 W का हीटर एक घंटे में 1 यूनिट लेता है; 9 W का LED बल्ब 1 यूनिट में लगभग 111 घंटे चलता है। वाट उपकरण के लेबल पर लिखा होता है।', 'वॉट (W) म्हणजे उपकरण किती वेगाने वीज वापरते. 1,000 W चा हीटर तासाला 1 युनिट वापरतो; 9 W चा LED बल्ब 1 युनिटमध्ये सुमारे 111 तास चालतो. वॉट उपकरणाच्या लेबलवर छापलेले असते.'],
  kMeter: ["Your units = today's meter reading minus the previous reading. Note the reading at the same time each month; the difference is what you used. Digital meters show it on the display (press the button to cycle to kWh).", 'आपकी यूनिट = आज की मीटर रीडिंग − पिछली रीडिंग। हर महीने एक ही समय रीडिंग लिखें; अंतर ही आपकी खपत है। डिजिटल मीटर में बटन दबाकर kWh वाली रीडिंग देखें।', 'तुमची युनिट्स = आजचे मीटर रीडिंग − मागील रीडिंग. दर महिन्याला एकाच वेळी रीडिंग लिहा; फरक म्हणजेच तुमचा वापर. डिजिटल मीटरवर बटण दाबून kWh चे रीडिंग पहा.'],
  kCharges: ['Your bill = energy charge (units × slab rate) + fixed charge + fuel adjustment + electricity duty + other charges. Only the energy part changes with usage; the others are mostly fixed or a percentage. Open Bill Comparison to see each part.', 'आपका बिल = ऊर्जा शुल्क (यूनिट × स्लैब दर) + स्थिर शुल्क + ईंधन समायोजन + विद्युत शुल्क + अन्य शुल्क। केवल ऊर्जा शुल्क खपत के साथ बदलता है; बाकी ज़्यादातर तय या प्रतिशत होते हैं। हर हिस्सा देखने के लिए बिल तुलना खोलें।', 'तुमचे बिल = ऊर्जा आकार (युनिट × स्लॅब दर) + स्थिर आकार + इंधन समायोजन + वीज शुल्क + इतर आकार. फक्त ऊर्जा आकार वापरानुसार बदलतो; बाकी बहुतेक ठराविक किंवा टक्केवारी असतात. प्रत्येक भाग पाहण्यासाठी बिल तुलना उघडा.'],
  kStandby: ['Devices on standby (TV, set-top box, chargers, microwave clock) still draw 3–10 W each. Switching them off at the plug or using a smart strip at night can save a few units every month.', 'स्टैंडबाय पर रखे उपकरण (टीवी, सेट-टॉप बॉक्स, चार्जर, माइक्रोवेव घड़ी) भी 3–10 W बिजली खींचते हैं। रात को प्लग से बंद करने या स्मार्ट स्ट्रिप से हर महीने कुछ यूनिट बचती हैं।', 'स्टँडबायवरील उपकरणे (टीव्ही, सेट-टॉप बॉक्स, चार्जर, मायक्रोवेव घड्याळ) देखील 3–10 W वीज वापरतात. रात्री प्लगमधून बंद केल्यास किंवा स्मार्ट स्ट्रिप वापरल्यास दर महिन्याला काही युनिट्स वाचतात.'],
  kLed: ['A 9 W LED gives about the same light as a 40–60 W old bulb, so it uses roughly 80% less electricity and lasts much longer. Replace the lights you use many hours a day first.', '9 W का LED लगभग 40–60 W के पुराने बल्ब जितनी रोशनी देता है, यानी करीब 80% कम बिजली और ज़्यादा उम्र। जो लाइटें रोज़ ज़्यादा घंटे जलती हैं उन्हें पहले बदलें।', '9 W चा LED सुमारे 40–60 W च्या जुन्या बल्बइतका प्रकाश देतो, म्हणजे सुमारे 80% कमी वीज आणि जास्त आयुष्य. रोज जास्त तास चालणारे दिवे आधी बदला.'],
  kStar: ['A higher BEE star rating means less electricity for the same work. A 5-star inverter AC can use 30–40% less than an old non-inverter one. Also set it to 24–26 °C, since each degree lower costs about 6% more.', 'ज़्यादा BEE स्टार का मतलब उसी काम में कम बिजली। 5-स्टार इन्वर्टर AC पुराने नॉन-इन्वर्टर से 30–40% कम बिजली लेता है। AC को 24–26 °C पर रखें; हर डिग्री कम करने पर लगभग 6% ज़्यादा खर्च होता है।', 'जास्त BEE स्टार म्हणजे तेवढ्याच कामाला कमी वीज. 5-स्टार इन्व्हर्टर AC जुन्या नॉन-इन्व्हर्टरपेक्षा 30–40% कमी वीज वापरतो. AC 24–26 °C वर ठेवा; प्रत्येक अंश कमी केल्यास सुमारे 6% जास्त खर्च येतो.'],
  kSolar: ['Rooftop solar can cut your grid units a lot, and with net metering the extra power you export is credited on your bill. Rules and subsidies depend on your state and provider, so check with your electricity company or the official government solar portal.', 'रूफटॉप सोलर से ग्रिड की यूनिट काफ़ी घट सकती हैं, और नेट मीटरिंग में आपकी निर्यात की गई अतिरिक्त बिजली बिल में जुड़ती है। नियम और सब्सिडी राज्य व कंपनी पर निर्भर हैं, इसलिए अपनी बिजली कंपनी या सरकारी सोलर पोर्टल से पूछें।', 'रूफटॉप सोलरमुळे ग्रिडची युनिट्स बरीच कमी होऊ शकतात, आणि नेट मीटरिंगमध्ये तुम्ही दिलेली अतिरिक्त वीज बिलात जमा होते. नियम आणि अनुदान राज्य व कंपनीवर अवलंबून असतात, म्हणून तुमच्या वीज कंपनीकडे किंवा सरकारी सोलर पोर्टलवर विचारा.'],
  kHigh: ['A high bill usually comes from: AC/geyser running longer, a new heavy appliance, guests or a season change, reaching a higher slab, or a faulty meter or old fridge. Ask "why did my bill increase" and I will compare your last two bills.', 'बिल ज़्यादा आने के आम कारण: AC/गीजर ज़्यादा चलना, कोई नया भारी उपकरण, मेहमान या मौसम बदलना, ऊँचे स्लैब में पहुँचना, या खराब मीटर/पुराना फ्रिज। "बिल क्यों बढ़ा" पूछें, मैं आपके पिछले दो बिल मिलाकर बताऊँगा।', 'बिल जास्त येण्याची सामान्य कारणे: AC/गिझर जास्त चालणे, नवीन जड उपकरण, पाहुणे किंवा ऋतू बदल, वरच्या स्लॅबमध्ये जाणे, किंवा बिघडलेले मीटर/जुना फ्रिज. "बिल का वाढले" विचारा, मी तुमची मागील दोन बिले तपासून सांगेन.'],
  kUpload: ['Open "Upload Electricity Bill", drop a PDF or photo of your bill, check the values VoltWise reads, correct any mistakes and press Save. Everything stays on your device.', '"बिजली बिल अपलोड करें" खोलें, बिल की PDF या फोटो डालें, VoltWise द्वारा पढ़े मान जाँचें, गलती हो तो सुधारें और सेव दबाएँ। सब कुछ आपके डिवाइस पर ही रहता है।', '"वीज बिल अपलोड करा" उघडा, बिलाची PDF किंवा फोटो टाका, VoltWise ने वाचलेली किंमत तपासा, चूक असल्यास दुरुस्त करा आणि जतन करा दाबा. सर्व काही तुमच्या डिव्हाइसवरच राहते.'],
  kPay: ["VoltWise does not take payments. Pay through your electricity company's official app, website, or authorised centre, and keep the receipt. For a wrong bill, contact your provider's customer care with a photo of your meter reading.", 'VoltWise भुगतान नहीं लेता। अपनी बिजली कंपनी के आधिकारिक ऐप, वेबसाइट या अधिकृत केंद्र से भुगतान करें और रसीद रखें। गलत बिल की शिकायत के लिए मीटर रीडिंग की फोटो के साथ कंपनी की ग्राहक सेवा से संपर्क करें।', 'VoltWise पेमेंट घेत नाही. तुमच्या वीज कंपनीच्या अधिकृत अ‍ॅप, वेबसाइट किंवा केंद्रातून भरणा करा आणि पावती ठेवा. चुकीच्या बिलाच्या तक्रारीसाठी मीटर रीडिंगच्या फोटोसह कंपनीच्या ग्राहक सेवेशी संपर्क साधा.'],
})
const knowledge2 = {
  kSlab: ['A slab is a block of units with its own price. For example the first 100 units may cost ₹3.5 each, the next 200 units ₹6.8 each and so on. Using more units pushes the extra units into a higher-priced slab, so the bill rises faster than your usage.', 'स्लैब यानी यूनिट का एक हिस्सा जिसकी अपनी कीमत होती है। जैसे पहली 100 यूनिट ₹3.5 प्रति यूनिट, अगली 200 यूनिट ₹6.8 प्रति यूनिट। ज़्यादा यूनिट इस्तेमाल करने पर अतिरिक्त यूनिट ऊँचे स्लैब में जाती हैं, इसलिए बिल खपत से तेज़ी से बढ़ता है।', 'स्लॅब म्हणजे युनिट्सचा एक भाग ज्याची स्वतःची किंमत असते. उदा. पहिल्या 100 युनिट्स ₹3.5 प्रति युनिट, पुढच्या 200 युनिट्स ₹6.8 प्रति युनिट. जास्त युनिट्स वापरल्यास अतिरिक्त युनिट्स वरच्या स्लॅबमध्ये जातात, म्हणून बिल वापरापेक्षा वेगाने वाढते.'],
  kPF: ['Power factor shows how efficiently power is used. Most homes are billed only on kWh, so you do not need to worry. Larger commercial or industrial connections may be billed on kVAh, where a low power factor costs more.', 'पावर फैक्टर बताता है कि बिजली कितनी कुशलता से इस्तेमाल हुई। ज़्यादातर घरों का बिल सिर्फ़ kWh पर बनता है, इसलिए चिंता की बात नहीं। बड़े व्यावसायिक या औद्योगिक कनेक्शन में kVAh पर बिल बनता है, जहाँ कम पावर फैक्टर महँगा पड़ता है।', 'पॉवर फॅक्टर वीज किती कार्यक्षमतेने वापरली ते दाखवतो. बहुतेक घरांचे बिल फक्त kWh वर बनते, म्हणून काळजी नको. मोठ्या व्यावसायिक/औद्योगिक जोडण्यांना kVAh वर बिल येते, तिथे कमी पॉवर फॅक्टर महाग पडतो.'],
  kLoad: ['Sanctioned load is the maximum power your connection is approved for, printed on your bill. Your fixed charge often depends on it. If you add heavy appliances, check with your provider whether a load increase is needed.', 'स्वीकृत लोड वह अधिकतम बिजली है जिसके लिए आपका कनेक्शन मंज़ूर है, यह आपके बिल पर छपा होता है। स्थिर शुल्क अक्सर इसी पर निर्भर होता है। भारी उपकरण जोड़ने पर अपनी कंपनी से पूछें कि लोड बढ़ाना ज़रूरी है या नहीं।', 'मंजूर भार म्हणजे तुमच्या जोडणीला मंजूर कमाल वीज, जी बिलावर छापलेली असते. स्थिर आकार बहुधा यावर अवलंबून असतो. जड उपकरणे जोडल्यास भार वाढवण्याची गरज आहे का ते कंपनीकडे विचारा.'],
  kSmart: ['A smart meter records usage in detail and can support time-of-day pricing, where electricity is cheaper in off-peak hours. If your provider offers it, run washing machines, pumps and geysers in cheaper hours.', 'स्मार्ट मीटर खपत को बारीकी से दर्ज करता है और समय-आधारित दरों में मदद करता है, जिनमें कम भीड़ के घंटों में बिजली सस्ती होती है। अगर आपकी कंपनी यह देती है तो वॉशिंग मशीन, पंप और गीजर सस्ते घंटों में चलाएँ।', 'स्मार्ट मीटर वापर बारकाईने नोंदवतो आणि वेळेनुसार दरांना मदत करतो, ज्यात कमी गर्दीच्या वेळी वीज स्वस्त असते. तुमची कंपनी देत असल्यास वॉशिंग मशीन, पंप आणि गिझर स्वस्त वेळेत चालवा.'],
  kInverter: ['An inverter and battery draw power from the grid to charge, and lose some energy as heat. Keep the battery in good condition, avoid leaving it charging all the time at full, and use it only for essential loads in cuts.', 'इन्वर्टर और बैटरी ग्रिड से बिजली लेकर चार्ज होती है और कुछ ऊर्जा गर्मी में खो देती है। बैटरी अच्छी हालत में रखें, उसे हर समय पूरा चार्ज पर न छोड़ें, और कटौती में सिर्फ़ ज़रूरी चीज़ें चलाएँ।', 'इन्व्हर्टर आणि बॅटरी ग्रिडमधून वीज घेऊन चार्ज होते आणि काही ऊर्जा उष्णतेत गमावते. बॅटरी चांगल्या स्थितीत ठेवा, ती सतत पूर्ण चार्जवर ठेवू नका आणि कपातीत फक्त आवश्यक गोष्टी चालवा.'],
}
const KNOW_LINKS = { kUpload: ['/upload', 'Upload a bill', 'बिल अपलोड करें', 'बिल अपलोड करा'], kCharges: ['/compare', 'Open Bill Comparison', 'बिल तुलना खोलें', 'बिल तुलना उघडा'], kHigh: ['/compare', 'Open Bill Comparison', 'बिल तुलना खोलें', 'बिल तुलना उघडा'] }

/**
 * Rule-based assistant. It scores intents across English, Hindi, Marathi and romanised words, answers with real
 * numbers from the user's data, and answers general electricity questions without needing any data.
 * It replies in the app's selected language. No language model or network call is involved.
 */
export function answerQuestion(question, state, d, lang = 'en') {
  const L = (en, hi, mr) => (lang === 'hi' ? hi : lang === 'mr' ? mr : en)
  const q = norm(question)
  const { latest, prev, forecast: f } = d
  const rate = d.rate || Number(state.settings?.defaultRate) || 8
  const link = (to, en, hi, mr) => ({ to, label: L(en, hi, mr) })
  const none = { text: L('I need at least one saved bill to answer that. Upload a bill first and ask me again.', 'इसका जवाब देने के लिए कम से कम एक सेव किया हुआ बिल चाहिए। पहले बिल अपलोड करें, फिर दोबारा पूछें।', 'याचे उत्तर देण्यासाठी किमान एक जतन केलेले बिल हवे. आधी बिल अपलोड करा आणि पुन्हा विचारा.'), link: link('/upload', 'Upload a bill', 'बिल अपलोड करें', 'बिल अपलोड करा') }
  if (!q) return { text: L('Please type or tap a question.', 'कृपया कोई सवाल लिखें या चुनें।', 'कृपया एखादा प्रश्न लिहा किंवा निवडा.') }

  let intent = bestIntent(q)
  const m = (re) => new RegExp(noNukta(re.source), re.flags).test(q)
  const mentionsApp = m(/appliance|device|room|उपकरण|कमरा|खोली/) || !!findAppliance(q, [])

  // ---- small talk
  if (m(/^(hi|hello|hey|namaste|namaskar|good (morning|afternoon|evening))\b|^(नमस्ते|नमस्कार|हाय)/) || m(/who are you|your name|what are you|what can you do|तुम कौन|आप कौन|तुम्ही कोण|तू कोण/)) intent = 'greet'
  if (m(/\b(joke|weather|cricket|movie|song|recipe|capital of|prime minister|football|news)\b/)) return { text: L('I only know about electricity, your bills and saving energy. Try asking "why did my bill increase" or "how much does my fan cost per hour".', 'मैं सिर्फ़ बिजली, आपके बिल और ऊर्जा बचत के बारे में जानता हूँ। "मेरा बिल क्यों बढ़ा" या "मेरा पंखा प्रति घंटा कितना खर्च करता है" पूछकर देखें।', 'मला फक्त वीज, तुमची बिले आणि ऊर्जा बचत याबद्दल माहिती आहे. "माझे बिल का वाढले" किंवा "माझा पंखा प्रति तास किती खर्च करतो" विचारून पहा.') }

  // ---- questions about the user's own records
  if (latest) {
    const first = d.sorted[0]
    if (m(/how many (bills|months)|number of bills|कितने बिल|किती बिले/)) return { text: L(`You have ${d.sorted.length} saved bills, from ${monthLabel(first.month)} to ${monthLabel(latest.month)}.`, `आपके पास ${d.sorted.length} बिल सेव हैं, ${monthLabel(first.month)} से ${monthLabel(latest.month)} तक।`, `तुमच्याकडे ${d.sorted.length} बिले जतन आहेत, ${monthLabel(first.month)} ते ${monthLabel(latest.month)}.`), link: link('/bills', 'Open My Bills', 'मेरे बिल खोलें', 'माझी बिले उघडा') }
    if (m(/total (units|kwh|consumption|usage|electricity)|(units|consumption|usage).*(in total|overall|altogether|so far)|कुल (यूनिट|खपत)|एकूण (युनिट|वापर)/)) {
      const tu = d.sorted.reduce((x, b) => x + b.units, 0)
      return { text: L(`Across ${d.sorted.length} bills you used ${num(tu)} units in total, an average of ${num(d.avgUnits)} units a month.`, `${d.sorted.length} बिलों में आपने कुल ${num(tu)} यूनिट इस्तेमाल कीं, औसतन ${num(d.avgUnits)} यूनिट प्रति माह।`, `${d.sorted.length} बिलांमध्ये तुम्ही एकूण ${num(tu)} युनिट्स वापरल्या, सरासरी ${num(d.avgUnits)} युनिट्स प्रति महिना.`), link: link('/analytics', 'Open Analytics', 'विश्लेषण खोलें', 'विश्लेषण उघडा') }
    }
    if (!mentionsApp && m(/(highest|most|max|maximum|peak|biggest|lowest|least|min|minimum|cheapest|costliest|best|worst)\b.*(consum|units|usage|bill|month|expens|spend)|(consum|usage|units).*(highest|most|lowest|least)|सबसे (ज़्यादा|ज्यादा|कम).*(खपत|बिल|महीन)|सर्वात (जास्त|कमी).*(वापर|बिल|महिन)/)) {
      const byUnits = m(/consum|units|usage|खपत|वापर/)
      const key = byUnits ? 'units' : 'total'
      const low = m(/lowest|least|min|cheapest|best|कम|कमी/)
      const sorted = [...d.sorted].sort((a, b) => a[key] - b[key])
      const b = low ? sorted[0] : sorted[sorted.length - 1]
      return { text: L(`Your ${low ? 'lowest' : 'highest'} ${byUnits ? 'consumption' : 'bill'} was in ${monthLabel(b.month)}: ${num(b.units)} kWh and ${inr(b.total)}.`, `आपकी सबसे ${low ? 'कम' : 'ज़्यादा'} ${byUnits ? 'खपत' : 'बिल'} ${monthLabel(b.month)} में थी: ${num(b.units)} kWh और ${inr(b.total)}।`, `तुमचा सर्वात ${low ? 'कमी' : 'जास्त'} ${byUnits ? 'वापर' : 'बिल'} ${monthLabel(b.month)} मध्ये होता: ${num(b.units)} kWh आणि ${inr(b.total)}.`), link: link('/bills', 'Open My Bills', 'मेरे बिल खोलें', 'माझी बिले उघडा') }
    }
    if (m(/\b(due|deadline|last date)\b|when.*(pay|bill)|अंतिम तारीख|देय तारीख|कब तक|शेवटची तारीख|कधीपर्यंत/)) {
      return { text: latest.dueDate ? L(`Your ${monthLabel(latest.month)} bill of ${inr(latest.total)} is due on ${latest.dueDate}.`, `आपका ${monthLabel(latest.month)} का ${inr(latest.total)} का बिल ${latest.dueDate} तक देय है।`, `तुमचे ${monthLabel(latest.month)} चे ${inr(latest.total)} चे बिल ${latest.dueDate} पर्यंत देय आहे.`) : L('No due date was saved for your latest bill. Check the printed bill or your provider\'s app.', 'आपके ताज़ा बिल पर देय तारीख सेव नहीं है। छपे बिल या कंपनी के ऐप में देखें।', 'तुमच्या ताज्या बिलावर देय तारीख जतन केलेली नाही. छापील बिल किंवा कंपनीचे अ‍ॅप पहा.'), link: link('/bills', 'Open My Bills', 'मेरे बिल खोलें', 'माझी बिले उघडा') }
    }
    if (m(/normal|usual|typical|ordinary|abnormal|सामान्य|नॉर्मल|नेहमीसारखे/) && m(/usage|consum|bill|units|use|खपत|बिल|वापर/)) {
      const dev = d.avgUnits ? ((latest.units - d.avgUnits) / d.avgUnits) * 100 : 0
      const flag = d.anomalies.length
      return { text: L(`Your latest usage (${num(latest.units)} kWh) is ${Math.abs(dev).toFixed(0)}% ${dev >= 0 ? 'above' : 'below'} your average of ${num(d.avgUnits)} kWh. ${Math.abs(dev) < 15 && !flag ? 'That looks normal.' : flag ? `I also found ${flag} alert(s) worth checking.` : 'That is a noticeable difference.'}`, `आपकी ताज़ा खपत (${num(latest.units)} kWh) आपके औसत ${num(d.avgUnits)} kWh से ${Math.abs(dev).toFixed(0)}% ${dev >= 0 ? 'ज़्यादा' : 'कम'} है। ${Math.abs(dev) < 15 && !flag ? 'यह सामान्य लगती है।' : flag ? `मुझे जाँचने लायक ${flag} अलर्ट भी मिले।` : 'यह उल्लेखनीय अंतर है।'}`, `तुमचा ताजा वापर (${num(latest.units)} kWh) तुमच्या सरासरी ${num(d.avgUnits)} kWh पेक्षा ${Math.abs(dev).toFixed(0)}% ${dev >= 0 ? 'जास्त' : 'कमी'} आहे. ${Math.abs(dev) < 15 && !flag ? 'हे सामान्य दिसते.' : flag ? `तपासण्यासारख्या ${flag} सूचनाही आढळल्या.` : 'हा लक्षात येण्याजोगा फरक आहे.'}`), link: link('/anomalies', 'Open Anomaly Detection', 'असामान्य उपयोग देखें', 'असामान्य वापर पहा') }
    }
    if (m(/(how much|total).*(spend|spent|paid|paying|pay so far|expense)|कुल खर्च|एकूण खर्च/)) intent = 'spend'
    else if (m(/(last|previous|prior|past) month|पिछले महीने|मागील महिन्/) && m(/use|used|consum|units|bill|pay|spend|खपत|यूनिट|बिल|वापर/) && !m(/compare|versus|vs\b|difference|than/)) {
      return { text: L(`Your most recent bill is ${monthLabel(latest.month)}: ${num(latest.units)} kWh and ${inr(latest.total)}.${prev ? ` The month before (${monthLabel(prev.month)}) was ${num(prev.units)} kWh and ${inr(prev.total)}.` : ''}`, `आपका सबसे ताज़ा बिल ${monthLabel(latest.month)} का है: ${num(latest.units)} kWh और ${inr(latest.total)}।${prev ? ` उससे पिछला महीना (${monthLabel(prev.month)}) ${num(prev.units)} kWh और ${inr(prev.total)} का था।` : ''}`, `तुमचे सर्वात ताजे बिल ${monthLabel(latest.month)} चे आहे: ${num(latest.units)} kWh आणि ${inr(latest.total)}.${prev ? ` त्याआधीचा महिना (${monthLabel(prev.month)}) ${num(prev.units)} kWh आणि ${inr(prev.total)} चा होता.` : ''}`), link: link('/bills', 'Open My Bills', 'मेरे बिल खोलें', 'माझी बिले उघडा') }
    }
    else if (m(/how much (will|do|should|would) i pay|amount (payable|due)|payable|pay this month|कितना भरना|किती भरावे/)) {
      return { text: L(`Your latest bill (${monthLabel(latest.month)}) payable is ${inr(latest.total)} for ${num(latest.units)} kWh.${f ? ` I estimate next month at about ${inr(f.bill.total)}.` : ''}`, `आपके ताज़ा बिल (${monthLabel(latest.month)}) की देय राशि ${num(latest.units)} kWh के लिए ${inr(latest.total)} है।${f ? ` अगले महीने का अनुमान लगभग ${inr(f.bill.total)} है।` : ''}`, `तुमच्या ताज्या बिलाची (${monthLabel(latest.month)}) देय रक्कम ${num(latest.units)} kWh साठी ${inr(latest.total)} आहे.${f ? ` पुढच्या महिन्याचा अंदाज सुमारे ${inr(f.bill.total)} आहे.` : ''}`) }
    }
    else if (m(/(cheapest|best|lowest|cheaper|compare).*(tariff|plan|provider)|कौन सा टैरिफ|कोणता दर/)) {
      const ranked = state.tariffs.map((tt) => ({ tt, total: calcTariff(tt, latest.units).total })).sort((a, b) => a.total - b.total)
      const top = ranked.slice(0, 3).map((r, i) => `${i + 1}) ${r.tt.name} ${inr(r.total)}`).join('  ')
      return { text: L(`For your ${num(latest.units)} units, the lowest bill among the tariffs saved in VoltWise is ${ranked[0].tt.name} at ${inr(ranked[0].total)}. ${top}. These are sample rates, so confirm real rates with your provider.`, `आपकी ${num(latest.units)} यूनिट के लिए VoltWise में सेव टैरिफ में सबसे कम बिल ${ranked[0].tt.name} का है: ${inr(ranked[0].total)}। ${top}। ये नमूना दरें हैं, असली दरें अपनी कंपनी से पक्की करें।`, `तुमच्या ${num(latest.units)} युनिट्ससाठी VoltWise मध्ये जतन केलेल्या दरपत्रकांपैकी सर्वात कमी बिल ${ranked[0].tt.name} चे आहे: ${inr(ranked[0].total)}. ${top}. हे नमुना दर आहेत, खरे दर कंपनीकडून खात्री करा.`), link: link('/tariffs', 'Open Tariff Comparison', 'टैरिफ तुलना खोलें', 'दर तुलना उघडा') }
    }
    else if (m(/(why|reason|cause|how come).*(high|more|increase|rise|up|jump|big|expensive|zyada|जास्त|ज़्यादा)|(high|too much|expensive).*(why)|(kyu|kyun|kyon|kyo)\b.*(zyada|jyada|badh|high|aaya)|क्यों.*(ज़्यादा|ज्यादा|बढ़|अधिक|आया)|(ज़्यादा|ज्यादा|अधिक|बढ़).*क्यों|(का|कां)\s.*(जास्त|वाढ|आले)|compare|versus|\bvs\b|difference|than last|from last/)) intent = 'change'
  }
  if (m(/(reduce|lower|cut|decrease|less|save|saving|cheaper).*(bill|electricity|cost|usage|consumption|power|ac\b)|how to (save|reduce)|replace|upgrade|worth buying|कैसे घटाएँ|बिल कम|बचत कशी|बिल कमी/)) intent = 'savings'
  if (m(/\broom\b|कमरा|खोली/) && !m(/\bac\b/)) intent = 'topAppliance'

  // ---- cost of running a common appliance (simple calculation: watts x hours x your rate)
  const app = findAppliance(q, [])
  if (app && !(intent && intent.startsWith('k')) && !['savings', 'change', 'forecast'].includes(intent)) {
    const hrs = hoursIn(q)
    const info = APPLIANCE_CATEGORIES.find((c) => c.id === app.cat)
    if (info) {
      return { text: L(
        `I do not know the exact power of your ${info.label}, so I will not guess. Check the watts (W) printed on its label, then: cost per hour = watts ÷ 1000 × ${inr(rate, 1)} (the rate per unit on your bill).`,
        `मुझे आपके ${info.label} की सही बिजली खपत नहीं पता, इसलिए मैं अंदाज़ा नहीं लगाऊँगा। उसके लेबल पर लिखे वाट (W) देखें, फिर: प्रति घंटा खर्च = वाट ÷ 1000 × ${inr(rate, 1)} (आपके बिल की प्रति यूनिट दर)।`,
        `तुमच्या ${info.label} ची नेमकी वीज मला माहीत नाही, म्हणून मी अंदाज करणार नाही. त्याच्या लेबलवरील वॉट (W) पहा, मग: प्रति तास खर्च = वॉट ÷ 1000 × ${inr(rate, 1)} (तुमच्या बिलातील प्रति युनिट दर).`) }
    }
  }

  // ---- general knowledge (no data needed)
  const know = { ...knowledge(rate), ...knowledge2 }
  if (intent && know[intent]) {
    const [en, hi, mr] = know[intent]
    const l = KNOW_LINKS[intent]
    return { text: L(en, hi, mr), link: l ? link(...l) : undefined }
  }

  if (intent === 'greet') return { text: L('Hi! I can explain why your bill changed, predict next month, find your biggest appliance, tell what an appliance costs per hour, suggest savings, check your budget or goal, and explain terms like units, watts and slabs. Just ask in English, Hindi or Marathi.', 'नमस्ते! मैं बता सकता हूँ कि बिल क्यों बदला, अगले महीने का अनुमान, सबसे बड़ा उपकरण, किसी उपकरण का प्रति घंटा खर्च, बचत के तरीके, बजट/लक्ष्य, और यूनिट, वाट, स्लैब जैसे शब्द। हिंदी, मराठी या अंग्रेज़ी में पूछें।', 'नमस्कार! बिल का बदलले, पुढच्या महिन्याचा अंदाज, सर्वात मोठे उपकरण, उपकरणाचा प्रति तास खर्च, बचतीचे मार्ग, बजेट/उद्दिष्ट आणि युनिट, वॉट, स्लॅब असे शब्द मी समजावू शकतो. मराठी, हिंदी किंवा इंग्रजीत विचारा.') }
  if (intent === 'thanks') return { text: L('You are welcome! Ask me anything else about your electricity.', 'आपका स्वागत है! बिजली के बारे में और कुछ भी पूछें।', 'तुमचे स्वागत आहे! विजेबद्दल आणखी काही विचारा.') }

  if (intent === 'savings') {
    return { text: L('Simple ways to lower your bill: set the AC to 24–26 °C, use LED bulbs, switch devices off at the plug at night, keep the fridge door seal clean, run the washing machine only with full loads, and use fans before the AC. Your bill also drops when you stay in a lower slab, so watch your units each month.', 'बिल घटाने के आसान तरीके: AC 24–26 °C पर रखें, LED बल्ब लगाएँ, रात को उपकरण प्लग से बंद करें, फ्रिज के दरवाज़े की रबर साफ़ रखें, वॉशिंग मशीन पूरे लोड पर चलाएँ, और AC से पहले पंखे चलाएँ। कम स्लैब में रहने पर भी बिल घटता है, इसलिए हर महीने अपनी यूनिट पर नज़र रखें।', 'बिल कमी करण्याचे सोपे मार्ग: AC 24–26 °C वर ठेवा, LED बल्ब लावा, रात्री उपकरणे प्लगमधून बंद करा, फ्रिजच्या दाराची रबर स्वच्छ ठेवा, वॉशिंग मशीन पूर्ण भारानेच चालवा आणि AC आधी पंखे वापरा. कमी स्लॅबमध्ये राहिल्यासही बिल कमी होते, म्हणून दर महिन्याला युनिट्सवर लक्ष ठेवा.') }
  }

  if (!latest) return none

  const tot = (b) => `${inr(b.total)} / ${num(b.units)} kWh`
  const perUnit = latest.total / (latest.units || 1)
  const billsLink = link('/bills', 'Open My Bills', 'मेरे बिल खोलें', 'माझी बिले उघडा')

  switch (intent) {
    case 'change': {
      if (!prev) return { text: L(`You only have one bill (${monthLabel(latest.month)}, ${inr(latest.total)}). Add another month so I can compare.`, `आपके पास सिर्फ़ एक बिल है (${monthLabel(latest.month)}, ${inr(latest.total)})। तुलना के लिए एक और महीना जोड़ें।`, `तुमच्याकडे फक्त एक बिल आहे (${monthLabel(latest.month)}, ${inr(latest.total)}). तुलनेसाठी आणखी एक महिना जोडा.`), link: link('/upload', 'Add a bill', 'बिल जोड़ें', 'बिल जोडा') }
      const up = d.billChange > 0
      const sign = d.unitsChange >= 0 ? '+' : ''
      const head = L('',
        `आपका ${monthLabel(latest.month)} का बिल (${tot(latest)}) ${monthLabel(prev.month)} (${tot(prev)}) से ${Math.abs(d.billChange).toFixed(1)}% ${up ? 'ज़्यादा' : 'कम'} है; यूनिट ${sign}${d.unitsChange.toFixed(1)}% बदलीं।`,
        `तुमचे ${monthLabel(latest.month)} चे बिल (${tot(latest)}) ${monthLabel(prev.month)} (${tot(prev)}) पेक्षा ${Math.abs(d.billChange).toFixed(1)}% ${up ? 'जास्त' : 'कमी'} आहे; युनिट्स ${sign}${d.unitsChange.toFixed(1)}% बदलली.`)
      return { text: lang === 'en' ? explainChange(latest, prev).join(' ') : head, link: link('/compare', 'Open Bill Comparison', 'बिल तुलना खोलें', 'बिल तुलना उघडा') }
    }
    case 'forecast':
      return { text: L(`I do not predict future bills because that would be a guess. What I can tell you for sure: your latest bill (${monthLabel(latest.month)}) is ${inr(latest.total)} for ${num(latest.units)} kWh.`, `मैं आगे के बिल का अंदाज़ा नहीं लगाता क्योंकि वह अनुमान होगा। पक्का यह है: आपका ताज़ा बिल (${monthLabel(latest.month)}) ${num(latest.units)} kWh का ${inr(latest.total)} है।`, `मी पुढील बिलाचा अंदाज करत नाही कारण तो फक्त अंदाज असेल. नक्की एवढे: तुमचे ताजे बिल (${monthLabel(latest.month)}) ${num(latest.units)} kWh चे ${inr(latest.total)} आहे.`) }
    case 'topAppliance':
      return { text: L(`Your bill shows total usage, not each appliance. This month's total was ${num(latest.units)} kWh at about ${inr(perUnit, 2)} per unit. To cut it, start with the AC and water heater, which use the most in most homes.`, `आपका बिल कुल खपत दिखाता है, हर उपकरण की नहीं। इस महीने कुल ${num(latest.units)} kWh रही, लगभग ${inr(perUnit, 2)} प्रति यूनिट पर। घटाने के लिए AC और गीजर से शुरू करें, जो ज़्यादातर घरों में सबसे ज़्यादा बिजली लेते हैं।`, `तुमचे बिल एकूण वापर दाखवते, प्रत्येक उपकरणाचा नाही. या महिन्यात एकूण ${num(latest.units)} kWh होती, सुमारे ${inr(perUnit, 2)} प्रति युनिट दराने. कमी करण्यासाठी AC आणि गिझरपासून सुरुवात करा, जे बहुतेक घरांत सर्वाधिक वीज वापरतात.`) }
    case 'budget': {
      const b = Number(state.household.monthlyBudget)
      if (!b) return { text: L('You have not set a monthly budget yet. Set one under Analytics → Goals & budget.', 'आपने मासिक बजट अभी नहीं रखा। विश्लेषण → लक्ष्य और बजट में रखें।', 'तुम्ही मासिक बजेट अजून ठरवलेले नाही. विश्लेषण → उद्दिष्ट आणि बजेट मध्ये ठरवा.'), link: link('/analytics', 'Set a budget', 'बजट रखें', 'बजेट ठरवा') }
      const diff = latest.total - b
      return { text: diff > 0 ? L(`Your ${monthLabel(latest.month)} bill (${inr(latest.total)}) is ${inr(diff)} over your ${inr(b)} budget.`, `आपका ${monthLabel(latest.month)} का बिल (${inr(latest.total)}) आपके ${inr(b)} के बजट से ${inr(diff)} ज़्यादा है।`, `तुमचे ${monthLabel(latest.month)} चे बिल (${inr(latest.total)}) तुमच्या ${inr(b)} बजेटपेक्षा ${inr(diff)} जास्त आहे.`) : L(`Good news – your ${monthLabel(latest.month)} bill (${inr(latest.total)}) is ${inr(-diff)} under your ${inr(b)} budget.`, `अच्छी खबर – आपका ${monthLabel(latest.month)} का बिल (${inr(latest.total)}) ${inr(b)} के बजट से ${inr(-diff)} कम है।`, `छान बातमी – तुमचे ${monthLabel(latest.month)} चे बिल (${inr(latest.total)}) ${inr(b)} बजेटपेक्षा ${inr(-diff)} कमी आहे.`) }
    }
    case 'goal': {
      const g = Number(state.household.monthlyUnitGoal)
      if (!g) return { text: L('No unit goal is set yet. You can set one under Analytics → Goals & budget.', 'अभी कोई यूनिट लक्ष्य नहीं है। विश्लेषण → लक्ष्य और बजट में रखें।', 'अजून युनिट उद्दिष्ट ठरवलेले नाही. विश्लेषण → उद्दिष्ट आणि बजेट मध्ये ठरवा.'), link: link('/analytics', 'Set a goal', 'लक्ष्य रखें', 'उद्दिष्ट ठरवा') }
      const diff = latest.units - g
      return { text: diff > 0 ? L(`You used ${num(latest.units)} kWh, which is ${num(diff)} kWh above your ${num(g)} kWh goal.`, `आपने ${num(latest.units)} kWh इस्तेमाल की, जो ${num(g)} kWh के लक्ष्य से ${num(diff)} kWh ज़्यादा है।`, `तुम्ही ${num(latest.units)} kWh वापरली, जी ${num(g)} kWh च्या उद्दिष्टापेक्षा ${num(diff)} kWh जास्त आहे.`) : L(`You used ${num(latest.units)} kWh – ${num(-diff)} kWh under your ${num(g)} kWh goal. Nice!`, `आपने ${num(latest.units)} kWh इस्तेमाल की – ${num(g)} kWh के लक्ष्य से ${num(-diff)} kWh कम। बढ़िया!`, `तुम्ही ${num(latest.units)} kWh वापरली – ${num(g)} kWh उद्दिष्टापेक्षा ${num(-diff)} kWh कमी. छान!`) }
    }
    case 'carbon':
      return { text: L(`I do not calculate carbon because it needs an assumed figure. Your ${monthLabel(latest.month)} usage was ${num(latest.units)} kWh. Using fewer units is the way to cut it.`, `कार्बन की गणना मैं नहीं करता क्योंकि उसके लिए मानी हुई संख्या चाहिए। आपका ${monthLabel(latest.month)} का उपयोग ${num(latest.units)} kWh था। कम यूनिट इस्तेमाल करना ही इसे घटाने का तरीका है।`, `कार्बनची गणना मी करत नाही कारण त्यासाठी गृहीत आकडा लागतो. तुमचा ${monthLabel(latest.month)} चा वापर ${num(latest.units)} kWh होता. कमी युनिट्स वापरणे हाच तो कमी करण्याचा मार्ग.`) }
    case 'score':
      if (!d.score) return none
      return { text: L(`Your household performance score is ${d.score.score}/100 (${d.score.grade}). ${d.score.parts.map((p) => `${p.name}: ${p.value}/25`).join(', ')}.`, `आपका परिवार प्रदर्शन स्कोर ${d.score.score}/100 है (${d.score.grade})। ${d.score.parts.map((p) => `${p.name}: ${p.value}/25`).join(', ')}।`, `तुमचा कुटुंब कामगिरी गुण ${d.score.score}/100 आहे (${d.score.grade}). ${d.score.parts.map((p) => `${p.name}: ${p.value}/25`).join(', ')}.`), link: link('/analytics', 'See the breakdown', 'विवरण देखें', 'तपशील पहा') }
    case 'anomaly': {
      const a = d.anomalies
      if (!a.length) return { text: L('I found nothing unusual in your consumption. Everything looks consistent with your history.', 'आपकी खपत में कुछ असामान्य नहीं मिला। सब कुछ आपके इतिहास जैसा ही है।', 'तुमच्या वापरात काही असामान्य आढळले नाही. सर्व काही तुमच्या इतिहासाशी सुसंगत आहे.') }
      return { text: L(`I found ${a.length} alert(s). The most important: ${a[0].title}. ${a[0].explanation}`, `मुझे ${a.length} अलर्ट मिले। सबसे ज़रूरी: ${a[0].title}। ${a[0].explanation}`, `मला ${a.length} सूचना आढळल्या. सर्वात महत्त्वाची: ${a[0].title}. ${a[0].explanation}`), link: link('/anomalies', 'Open Anomaly Detection', 'असामान्य उपयोग देखें', 'असामान्य वापर पहा') }
    }
    case 'tariff':
      return { text: L(`Your current rate works out to about ${inr(perUnit, 2)} per unit including all charges. You can compare slab-based tariffs for the same units and edit the rates to match your bill. The built-in rates are samples, not official.`, `सभी शुल्क मिलाकर आपकी मौजूदा दर लगभग ${inr(perUnit, 2)} प्रति यूनिट बैठती है। समान यूनिट पर स्लैब टैरिफ की तुलना करें और अपने बिल के अनुसार दरें बदलें। बिल्ट-इन दरें नमूना हैं, आधिकारिक नहीं।`, `सर्व आकार धरून तुमचा सध्याचा दर सुमारे ${inr(perUnit, 2)} प्रति युनिट पडतो. तेवढ्याच युनिट्सवर स्लॅब दरांची तुलना करा आणि बिलानुसार दर बदला. इनबिल्ट दर नमुना आहेत, अधिकृत नाहीत.`), link: link('/tariffs', 'Open Tariff Comparison', 'टैरिफ तुलना खोलें', 'दर तुलना उघडा') }
    case 'monthPick': {
      const s = [...d.sorted].sort((a, b) => a.total - b.total)
      const low = /(lowest|cheap|best|कम|सस्ता|स्वस्त)/.test(q)
      const b = low ? s[0] : s[s.length - 1]
      return { text: L(`Your ${low ? 'lowest' : 'highest'} bill was ${monthLabel(b.month)}: ${inr(b.total)} for ${num(b.units)} kWh.`, `आपका सबसे ${low ? 'कम' : 'ज़्यादा'} बिल ${monthLabel(b.month)} का था: ${num(b.units)} kWh के लिए ${inr(b.total)}।`, `तुमचे सर्वात ${low ? 'कमी' : 'जास्त'} बिल ${monthLabel(b.month)} चे होते: ${num(b.units)} kWh साठी ${inr(b.total)}.`), link: billsLink }
    }
    case 'daily':
      return { text: L(`In ${monthLabel(latest.month)} you used about ${num(d.avgDaily, 1)} kWh a day, costing roughly ${inr(d.avgDaily * perUnit)} a day.`, `${monthLabel(latest.month)} में आपने रोज़ लगभग ${num(d.avgDaily, 1)} kWh इस्तेमाल की, यानी करीब ${inr(d.avgDaily * perUnit)} प्रतिदिन।`, `${monthLabel(latest.month)} मध्ये तुम्ही रोज सुमारे ${num(d.avgDaily, 1)} kWh वापरली, म्हणजे अंदाजे ${inr(d.avgDaily * perUnit)} प्रतिदिन.`), link: link('/analytics', 'Open Analytics', 'विश्लेषण खोलें', 'विश्लेषण उघडा') }
    case 'spend':
      return { text: L(`Latest bill: ${inr(latest.total)} for ${num(latest.units)} kWh (${monthLabel(latest.month)}). Across ${d.sorted.length} bills you averaged ${inr(d.avgBill)} and ${num(d.avgUnits)} kWh a month, ${inr(d.totalSpend)} in total.`, `ताज़ा बिल: ${num(latest.units)} kWh के लिए ${inr(latest.total)} (${monthLabel(latest.month)})। ${d.sorted.length} बिलों में औसत ${inr(d.avgBill)} और ${num(d.avgUnits)} kWh प्रति माह, कुल ${inr(d.totalSpend)}।`, `ताजे बिल: ${num(latest.units)} kWh साठी ${inr(latest.total)} (${monthLabel(latest.month)}). ${d.sorted.length} बिलांमध्ये सरासरी ${inr(d.avgBill)} आणि ${num(d.avgUnits)} kWh प्रति महिना, एकूण ${inr(d.totalSpend)}.`) }
    default:
  }

  // a named month ("what was my March bill")
  const mn = monthMentioned(q)
  if (mn) {
    const b = d.sorted.filter((x) => +x.month.split('-')[1] === mn).slice(-1)[0]
    if (b) return { text: L(`Your ${monthLabel(b.month)} bill was ${inr(b.total)} for ${num(b.units)} kWh.`, `आपका ${monthLabel(b.month)} का बिल ${num(b.units)} kWh के लिए ${inr(b.total)} था।`, `तुमचे ${monthLabel(b.month)} चे बिल ${num(b.units)} kWh साठी ${inr(b.total)} होते.`), link: billsLink }
    return { text: L('I do not have a saved bill for that month. Upload it and I can tell you more.', 'उस महीने का कोई सेव बिल मेरे पास नहीं है। अपलोड करें, फिर मैं और बता सकूँगा।', 'त्या महिन्याचे जतन केलेले बिल माझ्याकडे नाही. अपलोड करा, मग मी अधिक सांगू शकेन.'), link: link('/upload', 'Upload a bill', 'बिल अपलोड करें', 'बिल अपलोड करा') }
  }

  if (intent === 'latest' || intent === 'cost') {
    return { text: L(`Your latest bill (${monthLabel(latest.month)}) is ${inr(latest.total)} for ${num(latest.units)} kWh.`, `आपका ताज़ा बिल (${monthLabel(latest.month)}) ${num(latest.units)} kWh के लिए ${inr(latest.total)} है।`, `तुमचे ताजे बिल (${monthLabel(latest.month)}) ${num(latest.units)} kWh साठी ${inr(latest.total)} आहे.`), link: billsLink }
  }

  if (m(/bill|unit|kwh|electric|power|usage|consum|energy|बिल|बिजली|यूनिट|खपत|वीज|वापर/)) {
    const hint = L(`Here is what I know: your latest bill (${monthLabel(latest.month)}) is ${inr(latest.total)} for ${num(latest.units)} kWh. You can ask me for example: “why did my bill increase”, “what will my next bill be”, “which appliance uses the most” or “how can I save money”.`, `मेरे पास यह जानकारी है: आपका ताज़ा बिल (${monthLabel(latest.month)}) ${num(latest.units)} kWh के लिए ${inr(latest.total)} है। आप पूछ सकते हैं: “मेरा बिल क्यों बढ़ा”, “अगला बिल कितना आएगा”, “कौन सा उपकरण सबसे ज़्यादा बिजली खाता है” या “पैसे कैसे बचाऊँ”।`, `माझ्याकडे ही माहिती आहे: तुमचे ताजे बिल (${monthLabel(latest.month)}) ${num(latest.units)} kWh साठी ${inr(latest.total)} आहे. तुम्ही विचारू शकता: “माझे बिल का वाढले”, “पुढचे बिल किती येईल”, “कोणते उपकरण सर्वाधिक वीज वापरते” किंवा “पैसे कसे वाचवू”.`)
    return { text: hint, link: link('/', 'Open Overview', 'सारांश खोलें', 'सारांश उघडा') }
  }
  return { text: L('I am not sure I understood that. I can answer about your bill and why it changed, next month\'s estimate, appliance costs (try "how much does a fan cost per hour"), savings, budget, goals, carbon footprint, and terms like unit, watt, slab and standby. Try a suggestion below.', 'मुझे यह ठीक से समझ नहीं आया। मैं आपके बिल और उसके बदलाव, अगले महीने का अनुमान, उपकरणों का खर्च ("मेरा पंखा प्रति घंटा कितना खर्च करता है" पूछकर देखें), बचत, बजट, लक्ष्य, कार्बन और यूनिट, वाट, स्लैब, स्टैंडबाय जैसे शब्दों के बारे में बता सकता हूँ। नीचे दिए सुझाव आज़माएँ।', 'मला हे नीट समजले नाही. मी तुमचे बिल आणि त्यातील बदल, पुढच्या महिन्याचा अंदाज, उपकरणांचा खर्च ("माझा पंखा प्रति तास किती खर्च करतो" विचारून पहा), बचत, बजेट, उद्दिष्ट, कार्बन आणि युनिट, वॉट, स्लॅब, स्टँडबाय असे शब्द याबद्दल सांगू शकतो. खालील सूचना वापरून पहा.') }
}
