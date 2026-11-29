export interface IndicLanguageConfig {
  code: string;
  name: string;
  nativeName: string;
  script: string;
  bcp47: string;
  digits: readonly [string, string, string, string, string, string, string, string, string, string];
  sampleCommand: string;
  tagline: string;
  labels: {
    pendingUdhaar: string;
    todaySales: string;
    lowStockAlerts: string;
    customerLedger: string;
    inventoryTracker: string;
    speakBtn: string;
    listening: string;
    placeholder: string;
  };
  templates: {
    creditReply: (customer: string, amount: string, items: string) => string;
    paymentReply: (customer: string, amount: string) => string;
    cashReply: (amount: string) => string;
    restockReply: (items: string) => string;
    noiseReply: string;
  };
}

const ASCII_DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;
const DEVANAGARI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"] as const;
const BENGALI_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"] as const;
const GUJARATI_DIGITS = ["૦", "૧", "૨", "૩", "૪", "૫", "૬", "૭", "૮", "૯"] as const;
const GURMUKHI_DIGITS = ["੦", "੧", "੨", "੩", "੪", "੫", "੬", "੭", "੮", "੯"] as const;
const ODIA_DIGITS = ["୦", "୧", "୨", "୩", "୪", "୫", "୬", "୭", "୮", "୯"] as const;
const TAMIL_DIGITS = ["௦", "௧", "௨", "௩", "௪", "௫", "௬", "௭", "௮", "௯"] as const;
const TELUGU_DIGITS = ["౦", "౧", "౨", "౩", "౪", "౫", "౬", "౭", "౮", "౯"] as const;
const KANNADA_DIGITS = ["೦", "೧", "೨", "೩", "೪", "೫", "೬", "೭", "೮", "೯"] as const;
const URDU_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"] as const;
const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"] as const;
const OL_CHIKI_DIGITS = ["᱐", "᱑", "᱒", "᱓", "᱔", "᱕", "᱖", "᱗", "᱘", "᱙"] as const;
const MEETEI_DIGITS = ["꯰", "꯱", "꯲", "꯳", "꯴", "꯵", "꯶", "꯷", "꯸", "꯹"] as const;

const ALL_DIGIT_SETS = [
  DEVANAGARI_DIGITS,
  BENGALI_DIGITS,
  GUJARATI_DIGITS,
  GURMUKHI_DIGITS,
  ODIA_DIGITS,
  TAMIL_DIGITS,
  TELUGU_DIGITS,
  KANNADA_DIGITS,
  ["൦", "൧", "൨", "൩", "൪", "൫", "൬", "൭", "൮", "൯"] as const,
  URDU_DIGITS,
  ARABIC_DIGITS,
  OL_CHIKI_DIGITS,
  MEETEI_DIGITS,
];

const MALAYALAM_CLEAN = ["൦", "൧", "൨", "൩", "൪", "൫", "൬", "൭", "൮", "൯"] as const;

const DEFAULT_EN_LABELS = {
  pendingUdhaar: "Total Pending Udhaar",
  todaySales: "Today's Sales & Recovery",
  lowStockAlerts: "Low Stock Alerts",
  customerLedger: "Customer Udhaar Ledger",
  inventoryTracker: "Live Kirana Inventory",
  speakBtn: "Speak",
  listening: "Listening...",
  placeholder: "Speak in any Indian language or type... e.g., 'Ramesh ke khaate mein 250 likh do'",
};

function makeDevanagariTemplates(langTag: string) {
  if (langTag === "mr") {
    return {
      creditReply: (c: string, a: string, it: string) =>
        `${c} यांच्या खात्यात ₹${a} उधार नोंदवले${it ? ` (${it})` : ""}.`,
      paymentReply: (c: string, a: string) => `${c} कडून ₹${a} जमा झाले.`,
      cashReply: (a: string) => `₹${a} ची रोख विक्री नोंदवली.`,
      restockReply: (it: string) => `स्टॉक अपडेट झाला: ${it || "नवीन माल जोडला"}.`,
      noiseReply: "दुकानात आवाज जास्त होता, कृपया पुन्हा स्पष्ट बोला.",
    };
  }
  return {
    creditReply: (c: string, a: string, it: string) =>
      `${c} के खाते में ₹${a} उधार लिख दिए${it ? ` (${it})` : ""}।`,
    paymentReply: (c: string, a: string) => `${c} के ₹${a} जमा हो गए।`,
    cashReply: (a: string) => `₹${a} की नकद बिक्री दर्ज हो गई।`,
    restockReply: (it: string) => `स्टॉक अपडेट हो गया: ${it || "नया स्टॉक जोड़ा गया"}।`,
    noiseReply: "शायद दुकान में शोर ज़्यादा था। कृपया एक बार फिर साफ़ बोलें।",
  };
}

export const INDIC_LANGUAGES: IndicLanguageConfig[] = [
  {
    code: "hinglish",
    name: "Hinglish",
    nativeName: "Hinglish",
    script: "Latin",
    bcp47: "en-IN",
    digits: ASCII_DIGITS,
    sampleCommand: "Sharma ji ke khaate mein 2 kilo aata aur 1 chai patti likh do",
    tagline: "Voice-First Udhaar & Inventory Copilot",
    labels: DEFAULT_EN_LABELS,
    templates: {
      creditReply: (c, a, it) =>
        `${c} ke khaate mein ₹${a} likh diye${it ? ` (${it})` : ""}.`,
      paymentReply: (c, a) => `${c} ke ₹${a} jama ho gaye.`,
      cashReply: (a) => `₹${a} ki cash sale darj ho gayi.`,
      restockReply: (it) => `Stock update ho gaya: ${it || "Naya stock add hua"}.`,
      noiseReply: "Shayad dukaan mein shor zyada tha. Kripya ek baar phir saaf bolein.",
    },
  },
  {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    script: "Devanagari",
    bcp47: "hi-IN",
    digits: DEVANAGARI_DIGITS,
    sampleCommand: "शर्मा जी के खाते में २५० रुपये लिख दो, २ किलो चीनी",
    tagline: "बोलकर उधार और स्टॉक लिखें • २ सेकंड में पक्का हिसाब",
    labels: {
      pendingUdhaar: "कुल बाकी उधार",
      todaySales: "आज की बिक्री और वसूली",
      lowStockAlerts: "कम स्टॉक अलर्ट",
      customerLedger: "ग्राहक उधार खाता",
      inventoryTracker: "लाइव किराना स्टॉक",
      speakBtn: "बोलें",
      listening: "सुन रहा हूँ...",
      placeholder: "हिन्दी में बोलें या लिखें... जैसे 'शर्मा जी के खाते में २५० रुपये लिख दो'",
    },
    templates: makeDevanagariTemplates("hi"),
  },
  {
    code: "bn",
    name: "Bengali",
    nativeName: "বাংলা",
    script: "Bengali",
    bcp47: "bn-IN",
    digits: BENGALI_DIGITS,
    sampleCommand: "শর্মা জির খাতায় ২৫০ টাকা লিখে দাও, ২ কেজি চিনি",
    tagline: "ভয়েস-ফার্স্ট বাকি খাতা ও স্টক কোপাইলট",
    labels: {
      pendingUdhaar: "মোট বাকি টাকা",
      todaySales: "আজকের বিক্রি ও আদায়",
      lowStockAlerts: "কম স্টক সতর্কতা",
      customerLedger: "গ্রাহক বাকি খাতা",
      inventoryTracker: "লাইভ মুদি স্টক",
      speakBtn: "বলুন",
      listening: "শুনছি...",
      placeholder: "বাংলায় বলুন বা লিখুন... যেমন 'শর্মা জির খাতায় ২৫০ টাকা লিখে দাও'",
    },
    templates: {
      creditReply: (c, a, it) =>
        `${c}-এর খাতায় ₹${a} বাকি লেখা হয়েছে${it ? ` (${it})` : ""}।`,
      paymentReply: (c, a) => `${c}-এর ₹${a} জমা হয়েছে।`,
      cashReply: (a) => `₹${a} নগদ বিক্রি নথিভুক্ত হয়েছে।`,
      restockReply: (it) => `স্টক আপডেট হয়েছে: ${it || "নতুন স্টক যোগ হয়েছে"}।`,
      noiseReply: "দোকানে খুব শব্দ হচ্ছে, অনুগ্রহ করে আবার পরিষ্কার করে বলুন।",
    },
  },
  {
    code: "mr",
    name: "Marathi",
    nativeName: "मराठी",
    script: "Devanagari",
    bcp47: "mr-IN",
    digits: DEVANAGARI_DIGITS,
    sampleCommand: "शर्मा जी यांच्या खात्यात २५० रुपये लिहा, २ किलो साखर",
    tagline: "आवाजावर आधारित उधार खाते आणि स्टॉक सहाय्यक",
    labels: {
      pendingUdhaar: "एकूण बाकी उधार",
      todaySales: "आजची विक्री आणि वसुली",
      lowStockAlerts: "कमी स्टॉक सूचना",
      customerLedger: "ग्राहक उधार खाते",
      inventoryTracker: "लाइव्ह किराणा स्टॉक",
      speakBtn: "बोला",
      listening: "ऐकत आहे...",
      placeholder: "मराठीत बोला किंवा लिहा... उदा. 'शर्मा जी खात्यात २५० रुपये लिहा'",
    },
    templates: makeDevanagariTemplates("mr"),
  },
  {
    code: "te",
    name: "Telugu",
    nativeName: "తెలుగు",
    script: "Telugu",
    bcp47: "te-IN",
    digits: TELUGU_DIGITS,
    sampleCommand: "శర్మ గారి ఖాతాలో ౨౫౦ రూపాయలు రాయండి, ౨ కిలోల చక్కెర",
    tagline: "వాయిస్-ఫస్ట్ ఉధార్ ఖాతా & కిరాణా స్టాక్ అసిస్టెంట్",
    labels: {
      pendingUdhaar: "మొత్తం బాకీ",
      todaySales: "నేటి అమ్మకాలు & వసూలు",
      lowStockAlerts: "తక్కువ స్టాక్ అలర్ట్",
      customerLedger: "కస్టమర్ ఖాతా పుస్తకం",
      inventoryTracker: "లైవ్ కిరాణా స్టాక్",
      speakBtn: "మాట్లాడండి",
      listening: "వింటున్నాను...",
      placeholder: "తెలుగులో మాట్లాడండి లేదా టైప్ చేయండి... ఉదా. 'శర్మ ఖాతాలో ౨౫౦ రాయండి'",
    },
    templates: {
      creditReply: (c, a, it) =>
        `${c} ఖాతాలో ₹${a} బాకీ నమోదు చేయబడింది${it ? ` (${it})` : ""}.`,
      paymentReply: (c, a) => `${c} నుండి ₹${a} జమ అయ్యాయి.`,
      cashReply: (a) => `₹${a} నగదు అమ్మకం నమోదైంది.`,
      restockReply: (it) => `స్టాక్ అప్‌డేట్ అయింది: ${it || "కొత్త స్టాక్ చేర్చబడింది"}.`,
      noiseReply: "షాపులో శబ్దం ఎక్కువగా ఉంది, దయచేసి మళ్ళీ స్పష్టంగా చెప్పండి.",
    },
  },
  {
    code: "ta",
    name: "Tamil",
    nativeName: "தமிழ்",
    script: "Tamil",
    bcp47: "ta-IN",
    digits: TAMIL_DIGITS,
    sampleCommand: "சர்மா கணக்கில் ௨௫௦ ரூபாய் எழுதுங்கள், ௨ கிலோ சர்க்கரை",
    tagline: "குரல் வழி கடன் கணக்கு & மளிகை சரக்கு உதவியாளர்",
    labels: {
      pendingUdhaar: "மொத்த நிலுவைக் கடன்",
      todaySales: "இன்றைய விற்பனை & வசூல்",
      lowStockAlerts: "குறைந்த சரக்கு எச்சரிக்கை",
      customerLedger: "வாடிக்கையாளர் கணக்கு",
      inventoryTracker: "நேரடி மளிகை சரக்கு",
      speakBtn: "பேசவும்",
      listening: "கேட்கிறது...",
      placeholder: "தமிழில் பேசவும் அல்லது தட்டச்சு செய்யவும்... எ.கா. 'சர்மா கணக்கில் ௨௫௦ எழுது'",
    },
    templates: {
      creditReply: (c, a, it) =>
        `${c} கணக்கில் ₹${a} கடன் பதிவு செய்யப்பட்டது${it ? ` (${it})` : ""}.`,
      paymentReply: (c, a) => `${c} இடமிருந்து ₹${a} வரவு வைக்கப்பட்டது.`,
      cashReply: (a) => `₹${a} ரொக்க விற்பனை பதிவு செய்யப்பட்டது.`,
      restockReply: (it) => `சரக்கு புதுப்பிக்கப்பட்டது: ${it || "புதிய சரக்கு சேர்க்கப்பட்டது"}.`,
      noiseReply: "கடையில் சத்தம் அதிகமாக உள்ளது, தயவுசெய்து மீண்டும் தெளிவாகப் பேசவும்.",
    },
  },
  {
    code: "gu",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    script: "Gujarati",
    bcp47: "gu-IN",
    digits: GUJARATI_DIGITS,
    sampleCommand: "શર્મા જી ના ખાતામાં ૨૫૦ રૂપિયા લખો, ૨ કિલો ખાંડ",
    tagline: "બોલીને ઉધાર ખાતું અને કરિયાણા સ્ટોક લખો",
    labels: {
      pendingUdhaar: "કુલ બાકી ઉધાર",
      todaySales: "આજનું વેચાણ અને વસૂલાત",
      lowStockAlerts: "ઓછો સ્ટોક એલર્ટ",
      customerLedger: "ગ્રાહક ઉધાર ખાતું",
      inventoryTracker: "લાઇવ કરિયાણા સ્ટોક",
      speakBtn: "બોલો",
      listening: "સાંભળું છું...",
      placeholder: "ગુજરાતીમાં બોલો અથવા લખો... દા.ત. 'શર્મા જી ખાતામાં ૨૫૦ લખો'",
    },
    templates: {
      creditReply: (c, a, it) =>
        `${c} ના ખાતામાં ₹${a} ઉધાર લખાઈ ગયા${it ? ` (${it})` : ""}.`,
      paymentReply: (c, a) => `${c} ના ₹${a} જમા થઈ ગયા.`,
      cashReply: (a) => `₹${a} નું રોકડ વેચાણ નોંધાયું.`,
      restockReply: (it) => `સ્ટોક અપડેટ થયો: ${it || "નવો માલ ઉમેરાયો"}.`,
      noiseReply: "દુકાનમાં અવાજ વધારે છે, કૃપા કરીને ફરીથી સ્પષ્ટ બોલો.",
    },
  },
  {
    code: "kn",
    name: "Kannada",
    nativeName: "ಕನ್ನಡ",
    script: "Kannada",
    bcp47: "kn-IN",
    digits: KANNADA_DIGITS,
    sampleCommand: "ಶರ್ಮಾ ಅವರ ಖಾತೆಯಲ್ಲಿ ೨೫೦ ರೂಪಾಯಿ ಬರೆಯಿರಿ, ೨ ಕೆಜಿ ಸಕ್ಕರೆ",
    tagline: "ಧ್ವನಿ ಆಧಾರಿತ ಉದ್ರಿ ಖಾತೆ ಮತ್ತು ಕಿರಾಣಿ ದಾಸ್ತಾನು ಸಹಾಯಕ",
    labels: {
      pendingUdhaar: "ಒಟ್ಟು ಬಾಕಿ ಉದ್ರಿ",
      todaySales: "ಇಂದಿನ ಮಾರಾಟ ಮತ್ತು ವಸೂಲಿ",
      lowStockAlerts: "ಕಡಿಮೆ ದಾಸ್ತಾನು ಎಚ್ಚರಿಕೆ",
      customerLedger: "ಗ್ರಾಹಕರ ಖಾತೆ ಪುಸ್ತಕ",
      inventoryTracker: "ಲೈವ್ ಕಿರಾಣಿ ದಾಸ್ತಾನು",
      speakBtn: "ಮಾತನಾಡಿ",
      listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ...",
      placeholder: "ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ... ಉದಾ. 'ಶರ್ಮಾ ಖಾತೆಯಲ್ಲಿ ೨೫೦ ಬರೆಯಿರಿ'",
    },
    templates: {
      creditReply: (c, a, it) =>
        `${c} ಖಾತೆಯಲ್ಲಿ ₹${a} ಉದ್ರಿ ದಾಖಲಾಗಿದೆ${it ? ` (${it})` : ""}.`,
      paymentReply: (c, a) => `${c} ಅವರಿಂದ ₹${a} ಜಮಾ ಆಗಿದೆ.`,
      cashReply: (a) => `₹${a} ನಗದು ಮಾರಾಟ ದಾಖಲಾಗಿದೆ.`,
      restockReply: (it) => `ದಾಸ್ತಾನು ಅಪ್‌ಡೇಟ್ ಆಗಿದೆ: ${it || "ಹೊಸ ಸ್ಟಾಕ್ ಸೇರಿಸಲಾಗಿದೆ"}.`,
      noiseReply: "ಅಂಗಡಿಯಲ್ಲಿ ಶಬ್ದ ಹೆಚ್ಚಾಗಿದೆ, ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳಿ.",
    },
  },
  {
    code: "ml",
    name: "Malayalam",
    nativeName: "മലയാളം",
    script: "Malayalam",
    bcp47: "ml-IN",
    digits: MALAYALAM_CLEAN,
    sampleCommand: "ശർമ്മയുടെ അക്കൗണ്ടിൽ ൨൫൦ രൂപ എഴുതുക, ൨ കിലോ പഞ്ചസാര",
    tagline: "ശബ്ദത്തിലൂടെ പറ്റ് ബുക്കും സ്റ്റോക്കും എഴുതാം",
    labels: {
      pendingUdhaar: "ആകെ കിട്ടാനുള്ള തുക",
      todaySales: "ഇന്നത്തെ വിൽപ്പനയും വരവും",
      lowStockAlerts: "കുറഞ്ഞ സ്റ്റോക്ക് മുന്നറിയിപ്പ്",
      customerLedger: "ഉപഭോക്തൃ പറ്റ് ബുക്ക്",
      inventoryTracker: "തത്സമയ പലചരക്ക് സ്റ്റോക്ക്",
      speakBtn: "സംസാരിക്കൂ",
      listening: "കേൾക്കുന്നു...",
      placeholder: "മലയാളത്തിൽ പറയൂ അല്ലെങ്കിൽ ടൈപ്പ് ചെയ്യൂ... ഉദാ. 'ശർമ്മ ൨൫൦ രൂപ'",
    },
    templates: {
      creditReply: (c, a, it) =>
        `${c} അക്കൗണ്ടിൽ ₹${a} കടം രേഖപ്പെടുത്തി${it ? ` (${it})` : ""}.`,
      paymentReply: (c, a) => `${c} നൽകിയ ₹${a} വരവ് വച്ചു.`,
      cashReply: (a) => `₹${a} ക്യാഷ് വിൽപ്പന രേഖപ്പെടുത്തി.`,
      restockReply: (it) => `സ്റ്റോക്ക് പുതുക്കി: ${it || "പുതിയ സ്റ്റോക്ക് ചേർത്തു"}.`,
      noiseReply: "കടയിൽ ശബ്ദം കൂടുതലാണ്, ദയവായി വീണ്ടും വ്യക്തമായി പറയൂ.",
    },
  },
  {
    code: "pa",
    name: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    script: "Gurmukhi",
    bcp47: "pa-IN",
    digits: GURMUKHI_DIGITS,
    sampleCommand: "ਸ਼ਰਮਾ ਜੀ ਦੇ ਖਾਤੇ ਵਿੱਚ ੨੫੦ ਰੁਪਏ ਲਿਖੋ, ੨ ਕਿਲੋ ਖੰਡ",
    tagline: "ਬੋਲ ਕੇ ਉਧਾਰ ਖਾਤਾ ਅਤੇ ਸਟਾਕ ਲਿਖੋ",
    labels: {
      pendingUdhaar: "ਕੁੱਲ ਬਕਾਇਆ ਉਧਾਰ",
      todaySales: "ਅੱਜ ਦੀ ਵਿਕਰੀ ਅਤੇ ਵਸੂਲੀ",
      lowStockAlerts: "ਘੱਟ ਸਟਾਕ ਅਲਰਟ",
      customerLedger: "ਗਾਹਕ ਉਧਾਰ ਖਾਤਾ",
      inventoryTracker: "ਲਾਈਵ ਕਰਿਆਨਾ ਸਟਾਕ",
      speakBtn: "ਬੋਲੋ",
      listening: "ਸੁਣ ਰਿਹਾ ਹਾਂ...",
      placeholder: "ਪੰਜਾਬੀ ਵਿੱਚ ਬੋਲੋ ਜਾਂ ਲਿਖੋ... ਜਿਵੇਂ 'ਸ਼ਰਮਾ ਜੀ ਦੇ ਖਾਤੇ ਵਿੱਚ ੨੫੦ ਲਿਖੋ'",
    },
    templates: {
      creditReply: (c, a, it) =>
        `${c} ਦੇ ਖਾਤੇ ਵਿੱਚ ₹${a} ਉਧਾਰ ਦਰਜ ਹੋ ਗਏ${it ? ` (${it})` : ""}।`,
      paymentReply: (c, a) => `${c} ਦੇ ₹${a} ਜਮ੍ਹਾਂ ਹੋ ਗਏ।`,
      cashReply: (a) => `₹${a} ਦੀ ਨਕਦ ਵਿਕਰੀ ਦਰਜ ਹੋ ਗਈ।`,
      restockReply: (it) => `ਸਟਾਕ ਅੱਪਡੇਟ ਹੋ ਗਿਆ: ${it || "ਨਵਾਂ ਸਟਾਕ ਸ਼ਾਮਲ ਕੀਤਾ"}।`,
      noiseReply: "ਦੁਕਾਨ ਵਿੱਚ ਸ਼ੋਰ ਜ਼ਿਆਦਾ ਸੀ, ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਸਾਫ਼ ਬੋਲੋ।",
    },
  },
  {
    code: "or",
    name: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    script: "Odia",
    bcp47: "or-IN",
    digits: ODIA_DIGITS,
    sampleCommand: "ଶର୍ମା ଜୀ ଖାତାରେ ୨୫୦ ଟଙ୍କା ଲେଖ, ୨ କେଜି ଚିନି",
    tagline: "କଥା କହି ଉଧାର ଖାତା ଓ ଷ୍ଟକ୍ ପରିଚାଳନା",
    labels: {
      pendingUdhaar: "ମୋଟ ବାକି ଉଧାର",
      todaySales: "ଆଜିର ବିକ୍ରି ଓ ଆଦାୟ",
      lowStockAlerts: "କମ୍ ଷ୍ଟକ୍ ସତର୍କତା",
      customerLedger: "ଗ୍ରାହକ ଉଧାର ଖାତା",
      inventoryTracker: "ଲାଇଭ୍ କିରାନା ଷ୍ଟକ୍",
      speakBtn: "କୁହନ୍ତୁ",
      listening: "ଶୁଣୁଛି...",
      placeholder: "ଓଡ଼ିଆରେ କୁହନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ... ଉଦା. 'ଶର୍ମା ଖାତାରେ ୨୫୦ ଲେଖ'",
    },
    templates: {
      creditReply: (c, a, it) =>
        `${c} ଖାତାରେ ₹${a} ଉଧାର ଲେଖାଗଲା${it ? ` (${it})` : ""}।`,
      paymentReply: (c, a) => `${c} ଙ୍କ ₹${a} ଜମା ହେଲା।`,
      cashReply: (a) => `₹${a} ନଗଦ ବିକ୍ରି ଦରଜ ହେଲା।`,
      restockReply: (it) => `ଷ୍ଟକ୍ ଅପଡେଟ୍ ହେଲା: ${it || "ନୂଆ ଷ୍ଟକ୍ ଯୋଗ ହେଲା"}।`,
      noiseReply: "ଦୋକାନରେ ଶବ୍ଦ ଅଧିକ ଥିଲା, ଦୟାକରି ପୁଣି ସ୍ପଷ୍ଟ ଭାବରେ କୁହନ୍ତୁ।",
    },
  },
  {
    code: "as",
    name: "Assamese",
    nativeName: "অসমীয়া",
    script: "Assamese",
    bcp47: "as-IN",
    digits: BENGALI_DIGITS,
    sampleCommand: "শৰ্মা জীৰ খাতাত ২৫০ টকা লিখক, ২ কেজি চেনি",
    tagline: "কথাৰে বাকী খাতা আৰু ষ্টক পৰিচালনা",
    labels: {
      pendingUdhaar: "মুঠ বাকী টকা",
      todaySales: "আজিৰ বিক্ৰী আৰু আদায়",
      lowStockAlerts: "কম ষ্টক সতৰ্কবাণী",
      customerLedger: "গ্ৰাহক বাকী খাতা",
      inventoryTracker: "লাইভ গেলামাল ষ্টক",
      speakBtn: "কওক",
      listening: "শুনি আছোঁ...",
      placeholder: "অসমীয়াত কওক বা লিখক... যেনে 'শৰ্মা জীৰ খাতাত ২৫০ লিখক'",
    },
    templates: {
      creditReply: (c, a, it) =>
        `${c}-ৰ খাতাত ₹${a} বাকী লিখা হ'ল${it ? ` (${it})` : ""}।`,
      paymentReply: (c, a) => `${c}-ৰ ₹${a} জমা হ'ল।`,
      cashReply: (a) => `₹${a} নগদ বিক্ৰী লিপিবদ্ধ হ'ল।`,
      restockReply: (it) => `ষ্টক আপডেট হ'ল: ${it || "নতুন সামগ্ৰী যোগ হ'ল"}।`,
      noiseReply: "দোকানত শব্দ বেছি আছিল, অনুগ্ৰহ কৰি আকৌ স্পষ্টকৈ কওক।",
    },
  },
  {
    code: "ur",
    name: "Urdu",
    nativeName: "اردو",
    script: "Perso-Arabic",
    bcp47: "ur-IN",
    digits: URDU_DIGITS,
    sampleCommand: "شرما جی کے کھاتے میں ۲۵۰ روپے لکھ دو، ۲ کلو چینی",
    tagline: "آواز سے ادھار کھاتہ اور اسٹاک کا مکمل حساب",
    labels: {
      pendingUdhaar: "کل باقی ادھار",
      todaySales: "آج کی فروخت اور وصولی",
      lowStockAlerts: "کم اسٹاک الرٹ",
      customerLedger: "گاہک ادھار کھاتہ",
      inventoryTracker: "لائیو کریانہ اسٹاک",
      speakBtn: "بولیں",
      listening: "سن رہا ہوں...",
      placeholder: "اردو میں بولیں یا لکھیں... مثلاً 'شرما جی کے کھاتے میں ۲۵۰ روپے لکھ دو'",
    },
    templates: {
      creditReply: (c, a, it) =>
        `${c} کے کھاتے میں ₹${a} درج ہو گئے${it ? ` (${it})` : ""}۔`,
      paymentReply: (c, a) => `${c} کے ₹${a} جمع ہو گئے۔`,
      cashReply: (a) => `₹${a} کی نقد فروخت درج ہو گئی۔`,
      restockReply: (it) => `اسٹاک اپڈیٹ ہو گیا: ${it || "نیا اسٹاک شامل ہوا"}۔`,
      noiseReply: "دکان میں شور زیادہ تھا، براہ کرم دوبارہ صاف بولیں۔",
    },
  },
  {
    code: "ne",
    name: "Nepali",
    nativeName: "नेपाली",
    script: "Devanagari",
    bcp47: "ne-NP",
    digits: DEVANAGARI_DIGITS,
    sampleCommand: "शर्मा जी को खातामा २५० रुपैयाँ लेख्नुहोस्, २ किलो चिनी",
    tagline: "बोलेर उधारो खाता र स्टक व्यवस्थापन",
    labels: DEFAULT_EN_LABELS,
    templates: makeDevanagariTemplates("hi"),
  },
  {
    code: "kok",
    name: "Konkani",
    nativeName: "कोंकणी",
    script: "Devanagari",
    bcp47: "kok-IN",
    digits: DEVANAGARI_DIGITS,
    sampleCommand: "शर्मा जी च्या खात्यात २५० रुपये बरय, २ किलो साखर",
    tagline: "उलोवन उधार खातें आनी स्टॉक सांभाळप",
    labels: DEFAULT_EN_LABELS,
    templates: makeDevanagariTemplates("mr"),
  },
  {
    code: "mai",
    name: "Maithili",
    nativeName: "मैथिली",
    script: "Devanagari",
    bcp47: "hi-IN",
    digits: DEVANAGARI_DIGITS,
    sampleCommand: "शर्मा जी के खाता में २५० टका लिखू, २ किलो चीनी",
    tagline: "बोलि क' उधार खाता आ स्टॉक हिसाब",
    labels: DEFAULT_EN_LABELS,
    templates: makeDevanagariTemplates("hi"),
  },
  {
    code: "sa",
    name: "Sanskrit",
    nativeName: "संस्कृतम्",
    script: "Devanagari",
    bcp47: "sa-IN",
    digits: DEVANAGARI_DIGITS,
    sampleCommand: "शर्मा खाते २५० रूप्यकाणि लिखतु, २ किलो शर्करा",
    tagline: "वाणी-आधारितं ऋण-खाता तथा भाण्डागार-सहायकः",
    labels: DEFAULT_EN_LABELS,
    templates: makeDevanagariTemplates("hi"),
  },
  {
    code: "doi",
    name: "Dogri",
    nativeName: "डोगरी",
    script: "Devanagari",
    bcp47: "hi-IN",
    digits: DEVANAGARI_DIGITS,
    sampleCommand: "शर्मा जी दे खाते च २५० रपे लिखी देओ, २ किलो खंड",
    tagline: "बोली के उधार खाता ते स्टॉक हिसाब",
    labels: DEFAULT_EN_LABELS,
    templates: makeDevanagariTemplates("hi"),
  },
  {
    code: "brx",
    name: "Bodo",
    nativeName: "बोड़ो",
    script: "Devanagari",
    bcp47: "hi-IN",
    digits: DEVANAGARI_DIGITS,
    sampleCommand: "शर्मा जी नि खातायाव २५० रां लिर, २ केजि सिनि",
    tagline: "रावजों उधार खाता आरो स्टक सामलायनाय",
    labels: DEFAULT_EN_LABELS,
    templates: makeDevanagariTemplates("hi"),
  },
  {
    code: "sat",
    name: "Santali",
    nativeName: "संताली (Ol Chiki)",
    script: "Ol Chiki",
    bcp47: "hi-IN",
    digits: OL_CHIKI_DIGITS,
    sampleCommand: "Sharma ji ᱒᱕᱐ ᱴᱟᱠᱟ ᱚᱞ ᱢᱮ, ᱒ kilo chini",
    tagline: "Ol Chiki & Voice Kirana Khata Copilot",
    labels: DEFAULT_EN_LABELS,
    templates: {
      creditReply: (c, a, it) => `${c} खता: ₹${a} Ol Chiki/Voice दरज${it ? ` (${it})` : ""}.`,
      paymentReply: (c, a) => `${c} ₹${a} jama.`,
      cashReply: (a) => `₹${a} cash sale saved.`,
      restockReply: (it) => `Stock updated: ${it || "added"}.`,
      noiseReply: "Noise detected. Please speak clearly again.",
    },
  },
  {
    code: "mni",
    name: "Manipuri (Meitei)",
    nativeName: "ꯃꯩꯇꯩꯂꯣꯟ",
    script: "Meitei Mayek",
    bcp47: "en-IN",
    digits: MEETEI_DIGITS,
    sampleCommand: "Sharma ji khata ꯲꯵꯰ likh do, ꯲ kilo chini",
    tagline: "Meitei Mayek & Voice Kirana Ledger",
    labels: DEFAULT_EN_LABELS,
    templates: {
      creditReply: (c, a, it) => `${c}: ₹${a} saved${it ? ` (${it})` : ""}.`,
      paymentReply: (c, a) => `${c}: ₹${a} received.`,
      cashReply: (a) => `₹${a} cash sale saved.`,
      restockReply: (it) => `Stock updated: ${it || "added"}.`,
      noiseReply: "Background noise too high. Please speak clearly again.",
    },
  },
  {
    code: "ks",
    name: "Kashmiri",
    nativeName: "کٲشُر",
    script: "Perso-Arabic",
    bcp47: "ur-IN",
    digits: URDU_DIGITS,
    sampleCommand: "شرما جی کھاتہ ۲۵۰ روپیہ لکھ، ۲ کلو چینی",
    tagline: "Kashmiri Voice Udhaar & Inventory Copilot",
    labels: DEFAULT_EN_LABELS,
    templates: {
      creditReply: (c, a, it) => `${c} کھاتہٕ منز ₹${a} درج${it ? ` (${it})` : ""}۔`,
      paymentReply: (c, a) => `${c} ₹${a} جمع۔`,
      cashReply: (a) => `₹${a} نقد۔`,
      restockReply: (it) => `اسٹاک اپڈیٹ: ${it || "نیا"}۔`,
      noiseReply: "شور زیادہ اوس، دوبارہ واضح ونیو۔",
    },
  },
  {
    code: "sd",
    name: "Sindhi",
    nativeName: "سنڌي",
    script: "Arabic",
    bcp47: "ur-IN",
    digits: URDU_DIGITS,
    sampleCommand: "شرما جي کاتي ۾ ۲۵۰ رپيا لکو، ۲ ڪلو کنڊ",
    tagline: "Sindhi Voice Udhaar & Stock Copilot",
    labels: DEFAULT_EN_LABELS,
    templates: {
      creditReply: (c, a, it) => `${c} جي کاتي ۾ ₹${a} لکيا ويا${it ? ` (${it})` : ""}.`,
      paymentReply: (c, a) => `${c} جا ₹${a} جمع ٿيا.`,
      cashReply: (a) => `₹${a} نقد وڪرو درج.`,
      restockReply: (it) => `اسٽاڪ اپڊيٽ: ${it || "شامل"}.`,
      noiseReply: "دڪان ۾ شور گهڻو آهي، مهرباني ڪري ٻيهر صاف چئو.",
    },
  },
  {
    code: "en",
    name: "English (India)",
    nativeName: "English (IN)",
    script: "Latin",
    bcp47: "en-IN",
    digits: ASCII_DIGITS,
    sampleCommand: "Add 250 rupees credit to Sharma Ji for 2 kg sugar",
    tagline: "Voice-First Credit & Inventory Copilot",
    labels: DEFAULT_EN_LABELS,
    templates: {
      creditReply: (c, a, it) =>
        `Added ₹${a} credit to ${c}'s ledger${it ? ` (${it})` : ""}.`,
      paymentReply: (c, a) => `Recorded ₹${a} payment from ${c}.`,
      cashReply: (a) => `Recorded ₹${a} cash sale.`,
      restockReply: (it) => `Inventory updated: ${it || "Stock added"}.`,
      noiseReply: "Background noise was too loud. Please speak clearly again.",
    },
  },
];

export function getIndicLanguage(code?: string | null): IndicLanguageConfig {
  return (
    INDIC_LANGUAGES.find((l) => l.code === code) || INDIC_LANGUAGES[0]
  );
}

/**
 * Converts numerals from ANY Indian script (Devanagari, Bengali, Gujarati, Gurmukhi,
 * Odia, Tamil, Telugu, Kannada, Malayalam, Urdu/Arabic, Ol Chiki, Meitei) into ASCII 0-9.
 */
export function normalizeIndicDigits(input: string): string {
  let result = input;
  for (const digitSet of ALL_DIGIT_SETS) {
    digitSet.forEach((char, idx) => {
      if (result.includes(char)) {
        result = result.split(char).join(String(idx));
      }
    });
  }
  return result;
}

/**
 * Formats ASCII numbers into the selected Indian language's native numerals
 * when native-numeral display mode is enabled.
 */
export function formatIndicDigits(
  value: number | string,
  langCode: string,
  useNativeDigits: boolean
): string {
  const str = String(value);
  if (!useNativeDigits) return str;
  const lang = getIndicLanguage(langCode);
  return str.replace(/[0-9]/g, (d) => lang.digits[Number(d)] ?? d);
}
