// English and Hindi words for the game. Children who cannot read yet are
// guided by pictures; the words are for older children and parents.

const WORDS = {
  en: {
    name: 'Tukda',
    tagline: 'Fit every wooden piece into the board',
    sample: 'Prototype · sample puzzles',
    tray: 'Trays',
    trayHelp: 'Fill the whole tray',
    picture: 'Pictures',
    pictureHelp: 'Fill the picture',
    slide: 'Slide puzzles',
    slideHelp: 'Push pieces to make room',
    level: 'Level',
    back: 'Back',
    restart: 'Start again',
    turn: 'Turn',
    flip: 'Flip',
    lift: 'To shelf',
    hint: 'Hint',
    soon: 'coming soon',
    moves: 'Moves',
    par: 'target',
    help: 'Drag a piece onto the board. Tap it to turn it. Push pieces on the board to slide them.',
    helpSlide: 'Pieces with a dot stay in the board: push them to make room for the pieces on the shelf.',
    win: 'Shabash!',
    winMoves: (m, p) => `Done in ${m} moves (target ${p}).`,
    winDone: 'Every piece fits!',
    next: 'Next puzzle',
    puzzles: 'Puzzles',
    settings: 'Settings',
    sound: 'Sound',
    language: 'Language',
    resetProgress: 'Clear stars',
    close: 'Close',
    noServer: 'The puzzles could not be loaded. Start the game with: cargo run --release --bin tukda -- serve',
  },
  hi: {
    name: 'टुकड़ा',
    tagline: 'हर लकड़ी का टुकड़ा बोर्ड में फ़िट करो',
    sample: 'नमूना · उदाहरण पहेलियाँ',
    tray: 'ट्रे',
    trayHelp: 'पूरी ट्रे भरो',
    picture: 'चित्र',
    pictureHelp: 'चित्र को भरो',
    slide: 'खिसकाने वाली पहेलियाँ',
    slideHelp: 'टुकड़े खिसकाकर जगह बनाओ',
    level: 'स्तर',
    back: 'वापस',
    restart: 'फिर से',
    turn: 'घुमाओ',
    flip: 'पलटो',
    lift: 'शेल्फ़ पर',
    hint: 'संकेत',
    soon: 'जल्द आएगा',
    moves: 'चालें',
    par: 'लक्ष्य',
    help: 'टुकड़े को खींचकर बोर्ड पर रखो। घुमाने के लिए टैप करो। बोर्ड पर टुकड़ों को धकेलकर खिसकाओ।',
    helpSlide: 'बिंदी वाले टुकड़े बोर्ड में ही रहते हैं: उन्हें खिसकाकर शेल्फ़ के टुकड़ों के लिए जगह बनाओ।',
    win: 'शाबाश!',
    winMoves: (m, p) => `${m} चालों में पूरा हुआ (लक्ष्य ${p})।`,
    winDone: 'हर टुकड़ा फ़िट हो गया!',
    next: 'अगली पहेली',
    puzzles: 'पहेलियाँ',
    settings: 'सेटिंग्स',
    sound: 'आवाज़',
    language: 'भाषा',
    resetProgress: 'सितारे मिटाओ',
    close: 'बंद करो',
    noServer: 'पहेलियाँ लोड नहीं हो सकीं। गेम ऐसे शुरू करें: cargo run --release --bin tukda -- serve',
  },
};

let lang = localStorage.getItem('tukda.lang') === 'hi' ? 'hi' : 'en';

export function getLang() { return lang; }

export function setLang(l) {
  lang = l === 'hi' ? 'hi' : 'en';
  localStorage.setItem('tukda.lang', lang);
  document.documentElement.lang = lang;
}

export function t(key, ...args) {
  const v = WORDS[lang][key] ?? WORDS.en[key] ?? key;
  return typeof v === 'function' ? v(...args) : v;
}

export function title(p) {
  return lang === 'hi' ? p.title_hi : p.title;
}

document.documentElement.lang = lang;
