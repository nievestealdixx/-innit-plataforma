/* Pronunciation patterns, with the teacher's own respellings.
   Silent letters: write the silent letter in brackets, e.g. "de(b)t".
   Stress: write syllables with a dot and the strong one in CAPITALS, e.g. "pho.TO.gra.pher". */
(function () {
  function silent(list) {
    return list.map(function (x) {
      var w = '', idx = [], s = x[0];
      for (var i = 0; i < s.length; i++) {
        if (s[i] === '(') { idx.push(w.length); w += s[i + 1]; i += 2; } else w += s[i];
      }
      return { w: w, silent: idx, r: x[1] || '' };
    });
  }
  function stress(list) {
    return list.map(function (x) {
      var syl = x[0].split('.'), s = 0;
      syl.forEach(function (p, i) { if (p === p.toUpperCase() && /[A-Z]/.test(p)) s = i; });
      return { w: syl.join('').toLowerCase(), syl: syl.map(function (p) { return p.toLowerCase(); }), s: s, r: x[1] || '' };
    });
  }
  function sort(list) { return list.map(function (x) { return { w: x[0], b: x[1], r: x[2] || '' }; }); }

  window.INNIT_SOUNDS = {
    ed: {
      title: '-ed in the past', short: 'worked /t/ or needed /id/?', type: 'sort', ask: 'How do you say the -ed?',
      rule: 'Most verbs: the -ed sounds <b>/t/</b> and you <b>don\'t</b> add a syllable: worked /WERKT/, played /PLEIT/.<br>Only after <b>t</b> or <b>d</b> you add <b>/id/</b>: needed /NÍDID/, started /STÁRTID/.',
      ruleES: 'Casi siempre suena /t/ y no agrega sílaba. Solo después de t o d se agrega /id/.',
      buckets: [{ id: 't', label: '/t/', sub: 'no extra syllable' }, { id: 'id', label: '/id/', sub: 'after t or d' }],
      examples: [{ w: 'worked', r: '/WERKT/' }, { w: 'played', r: '/PLEIT/' }, { w: 'based', r: '/BEIST/' }, { w: 'managed', r: '/MÁNICHT/' }, { w: 'needed', r: '/NÍDID/' }, { w: 'decided', r: '/DISÁIDID/' }, { w: 'wanted', r: '/WÓNTID/' }, { w: 'visited', r: '/VÍSITID/' }],
      items: sort([['worked', 't', '/WERKT/'], ['traveled', 't', '/TRÁVELT/'], ['turned', 't', '/TERNT/'], ['played', 't', '/PLEIT/'], ['lived', 't', '/LIVT/'], ['based', 't', '/BEIST/'], ['watched', 't', '/WOCHT/'], ['managed', 't', '/MÁNICHT/'], ['developed', 't', '/DIVÉLOPT/'], ['climbed', 't', '/KLÁIMT/'], ['stayed', 't', '/STEIT/'], ['cooked', 't', '/KUKT/'], ['needed', 'id', '/NÍDID/'], ['decided', 'id', '/DISÁIDID/'], ['attended', 'id', '/ATÉNDID/'], ['included', 'id', '/INKLÚDID/'], ['provided', 'id', '/PROVÁIDID/'], ['wanted', 'id', '/WÓNTID/'], ['started', 'id', '/STÁRTID/'], ['created', 'id', '/KRIÉITID/'], ['invited', 'id', '/INVÁITID/'], ['visited', 'id', '/VÍSITID/']]),
      rounds: 10
    },
    s: {
      title: '-s and -es', short: 'works /s/ or watches /is/?', type: 'sort', ask: 'Does it add a syllable?',
      rule: 'After <b>s, x, z, sh, ch</b> and <b>-ge</b>, the -s or -es sounds <b>/is/</b> and adds a syllable: classes /KLÁSIS/, watches /WÓCHIS/, changes /CHÉINCHIS/.<br>With other words it\'s just <b>/s/</b>: works, plays, likes.',
      ruleES: 'Después de s, x, z, sh, ch y -ge suena /is/ (una sílaba más). Si no, es solo /s/.',
      buckets: [{ id: 's', label: '/s/', sub: 'no extra syllable' }, { id: 'is', label: '/is/', sub: 'one more syllable' }],
      examples: [{ w: 'classes', r: '/KLÁSIS/' }, { w: 'watches', r: '/WÓCHIS/' }, { w: 'uses', r: '/IÚSIS/' }, { w: 'changes', r: '/CHÉINCHIS/' }, { w: 'damages', r: '/DÁMICHIS/' }, { w: 'works', r: '/WERKS/' }],
      items: sort([['races', 'is', '/RÉISIS/'], ['buses', 'is', '/BÁSIS/'], ['boxes', 'is', '/BÓKSIS/'], ['prizes', 'is', '/PRÁISIS/'], ['classes', 'is', '/KLÁSIS/'], ['matches', 'is', '/MÁCHIS/'], ['dishes', 'is', '/DÍSHIS/'], ['changes', 'is', '/CHÉINCHIS/'], ['uses', 'is', '/IÚSIS/'], ['watches', 'is', '/WÓCHIS/'], ['fixes', 'is', '/FÍKSIS/'], ['teaches', 'is', '/TÍCHIS/'], ['works', 's', '/WERKS/'], ['plays', 's', '/PLEIS/'], ['likes', 's', '/LAIKS/'], ['cooks', 's', '/KUKS/'], ['lives', 's', '/LIVS/'], ['gets', 's', '/GUETS/'], ['makes', 's', '/MEIKS/'], ['wants', 's', '/WONTS/']]),
      rounds: 10
    },
    vowels: {
      title: 'Spelling and sound', short: 'turn, August, just', type: 'sort', ask: 'Which sound?',
      rule: '<b>ur / ir</b> sound <b>/er/</b>: turn /TERN/, first /FERST/.<br><b>au, al, ought, aught</b> sound <b>/o/</b>: August /ÓGOST/, always /ÓLWEIS/, bought /BOT/.<br><b>u</b> often sounds <b>/a/</b>: just /YAST/, cut /KAT/.',
      ruleES: 'ur e ir suenan /er/; au, al, ought y aught suenan /o/; la u muchas veces suena /a/.',
      buckets: [{ id: 'er', label: '/er/', sub: 'turn' }, { id: 'o', label: '/o/', sub: 'August' }, { id: 'a', label: '/a/', sub: 'just' }],
      examples: [{ w: 'Thursday', r: '/ZÉRSDEI/' }, { w: 'birthday', r: '/BÉRZDEI/' }, { w: 'bought', r: '/BOT/' }, { w: 'thought', r: '/ZOT/' }, { w: 'also', r: '/ÓLSOU/' }, { w: 'customer', r: '/KÁSTOMER/' }],
      items: sort([['turn', 'er', '/TERN/'], ['first', 'er', '/FERST/'], ['third', 'er', '/ZERD/'], ['Thursday', 'er', '/ZÉRSDEI/'], ['birthday', 'er', '/BÉRZDEI/'], ['urgent', 'er', '/ÉRYENT/'], ['confirm', 'er', '/KONFÉRM/'], ['dirty', 'er', '/DÉRTI/'], ['August', 'o', '/ÓGOST/'], ['author', 'o', '/ÓZOR/'], ['bought', 'o', '/BOT/'], ['caught', 'o', '/KOT/'], ['taught', 'o', '/TOT/'], ['always', 'o', '/ÓLWEIS/'], ['also', 'o', '/ÓLSOU/'], ['almost', 'o', '/ÓLMOUST/'], ['up', 'a', '/AP/'], ['just', 'a', '/YAST/'], ['customer', 'a', '/KÁSTOMER/'], ['cut', 'a', '/KAT/'], ['must', 'a', '/MAST/'], ['club', 'a', '/KLAB/'], ['difficult', 'a', '/DÍFIKALT/'], ['supply', 'a', '/SAPLÁI/']]),
      rounds: 10
    },
    endings: {
      title: 'Word endings', short: '-age, -ture, -tion', type: 'sort', ask: 'How does it end?',
      rule: '<b>-age</b> at the end sounds <b>/ich/</b>: language /LÁNGUICH/, message /MÉSICH/.<br><b>-ture</b> sounds <b>/cher/</b>: culture /KÁLCHER/, future /FIÚCHER/.<br><b>-tion</b> sounds <b>/shon/</b> and the strong part is just before it: proDUCtion, inforMAtion.',
      ruleES: '-age suena /ich/, -ture suena /cher/ y -tion suena /shon/ (se acentúa la sílaba de antes).',
      buckets: [{ id: 'ich', label: '/ich/', sub: '-age' }, { id: 'cher', label: '/cher/', sub: '-ture' }, { id: 'shon', label: '/shon/', sub: '-tion' }],
      examples: [{ w: 'language', r: '/LÁNGUICH/' }, { w: 'luggage', r: '/LÁGUICH/' }, { w: 'average', r: '/ÁVERICH/' }, { w: 'picture', r: '/PÍKCHER/' }, { w: 'production', r: '/PRODÁKSHON/' }, { w: 'instruction', r: '/INSTRÁKSHON/' }],
      items: sort([['language', 'ich', '/LÁNGUICH/'], ['message', 'ich', '/MÉSICH/'], ['luggage', 'ich', '/LÁGUICH/'], ['average', 'ich', '/ÁVERICH/'], ['village', 'ich', '/VÍLICH/'], ['image', 'ich', '/ÍMICH/'], ['percentage', 'ich', '/PERSÉNTICH/'], ['storage', 'ich', '/STÓRICH/'], ['culture', 'cher', '/KÁLCHER/'], ['future', 'cher', '/FIÚCHER/'], ['picture', 'cher', '/PÍKCHER/'], ['nature', 'cher', '/NÉICHER/'], ['adventure', 'cher', '/ADVÉNCHER/'], ['feature', 'cher', '/FÍCHER/'], ['structure', 'cher', '/STRÁKCHER/'], ['production', 'shon', '/PRODÁKSHON/'], ['instruction', 'shon', '/INSTRÁKSHON/'], ['information', 'shon', '/INFORMÉISHON/'], ['station', 'shon', '/STÉISHON/'], ['situation', 'shon', '/SICHUÉISHON/'], ['education', 'shon', '/EDIUKÉISHON/']]),
      rounds: 10
    },
    ch: {
      title: 'Three sounds of ch', short: 'much, school, machine', type: 'sort', ask: 'How do you say the ch?',
      rule: 'Most words: <b>/ch/</b> like much. Words from Greek: <b>/k/</b> like school, architect. Words from French: <b>/sh/</b> like machine, brochure.',
      ruleES: 'Casi siempre /ch/. En palabras de origen griego suena /k/ y en las de origen francés, /sh/.',
      buckets: [{ id: 'ch', label: '/ch/', sub: 'much' }, { id: 'k', label: '/k/', sub: 'school' }, { id: 'sh', label: '/sh/', sub: 'machine' }],
      items: sort([['much', 'ch'], ['champion', 'ch'], ['cheese', 'ch'], ['church', 'ch'], ['children', 'ch'], ['beach', 'ch'], ['architect', 'k'], ['stomach', 'k', '/STÁMAK/'], ['character', 'k', '/KÁRAKTER/'], ['school', 'k'], ['chaos', 'k', '/KÉIOS/'], ['ache', 'k', '/EIK/'], ['mechanical', 'k'], ['schedule', 'k', '/SKÉDIUL/'], ['machine', 'sh', '/MASHÍN/'], ['moustache', 'sh'], ['champagne', 'sh', '/SHAMPÉIN/'], ['chic', 'sh', '/SHIK/'], ['brochure', 'sh', '/BRÓUSHER/']]),
      rounds: 9
    },
    silent: {
      title: 'Silent letters', short: 'write, listen, Wednesday', type: 'silent',
      rule: 'Some letters are written but <b>not said</b>: the w in write, the t in listen, the d in Wednesday, the l in walk.',
      ruleES: 'Hay letras que se escriben pero no se pronuncian.',
      examples: [{ w: 'write', r: '/RAIT/' }, { w: 'listen', r: '/LÍSEN/' }, { w: 'Wednesday', r: '/WÉNSDEI/' }, { w: 'walk', r: '/WOK/' }, { w: 'hour', r: '/ÁUER/' }, { w: 'know', r: '/NOU/' }],
      items: silent([['(w)rite', '/RAIT/'], ['(w)rong', '/RONG/'], ['ans(w)er', '/ÁNSER/'], ['lis(t)en', '/LÍSEN/'], ['of(t)en', '/ÓFEN/'], ['cas(t)le', '/KÁSEL/'], ['We(d)nesday', '/WÉNSDEI/'], ['san(d)wich', '/SÁNWICH/'], ['wa(l)k', '/WOK/'], ['ta(l)k', '/TOK/'], ['ha(l)f', '/JAF/'], ['shou(l)d', '/SHUD/'], ['cou(l)d', '/KUD/'], ['(h)our', '/ÁUER/'], ['(h)onest', '/ÓNEST/'], ['(k)now', '/NOU/'], ['(k)nife', '/NAIF/'], ['(k)nee', '/NI/'], ['clim(b)', '/KLAIM/'], ['thum(b)', '/ZAM/'], ['de(b)t', '/DET/'], ['i(s)land', '/ÁILAND/'], ['frie(i)nd'.replace('(i)', 'i'), ''], ['frui(t)'.replace('(t)', 't'), '']].filter(function (x) { return x[0].indexOf('(') >= 0; }))
    },
    silentPro: {
      title: 'Silent letters (advanced)', short: 'receipt, subtle, mortgage', type: 'silent',
      rule: 'Silent letters that even advanced speakers say by mistake. Say them without the letter in brackets.',
      examples: [{ w: 'receipt', r: '/RISÍT/' }, { w: 'subtle', r: '/SÁTEL/' }, { w: 'mortgage', r: '/MÓRGUICH/' }, { w: 'salmon', r: '/SÁMON/' }, { w: 'Christmas', r: '/KRÍSMAS/' }, { w: 'foreigner', r: '/FÓRENER/' }],
      items: silent([['recei(p)t', '/RISÍT/'], ['su(b)tle', '/SÁTEL/'], ['mor(t)gage', '/MÓRGUICH/'], ['sa(l)mon', '/SÁMON/'], ['Chris(t)mas', '/KRÍSMAS/'], ['forei(g)ner', '/FÓRENER/'], ['ai(s)le', '/AIL/'], ['de(b)t', '/DET/'], ['dou(b)t', '/DAUT/'], ['plum(b)er', '/PLÁMER/'], ['(h)eir', '/ER/'], ['rhyt(h)m'.replace('(h)', 'h'), ''], ['ca(l)m', '/KAM/'], ['han(d)some', '/JÁNSAM/'], ['(p)sychology', '/SAIKÓLOYI/'], ['ex(h)austed', '/IGSÓSTID/'], ['colum(n)', '/KÓLAM/'], ['ve(g)etable'.replace('(g)', 'g'), '']].filter(function (x) { return x[0].indexOf('(') >= 0; }))
    },
    stress: {
      title: 'Word stress', short: 'the strong part of the word', type: 'stress',
      rule: 'In long words one part is <b>strong</b>. With <b>-tion, -ic, -ical, -ity</b> the strong part is just before the ending: inforMAtion, ecoNOMic, possiBIlity. Some words move the stress: PHOtograph, phoTOgrapher, photoGRAPHic.',
      examples: [{ w: 'information', r: 'in-for-MA-tion' }, { w: 'economic', r: 'e-co-NO-mic' }, { w: 'photographer', r: 'pho-TO-gra-pher' }, { w: 'comfortable', r: 'COM-for-ta-ble' }, { w: 'development', r: 'de-VE-lop-ment' }, { w: 'analysis', r: 'a-NA-ly-sis' }],
      items: stress([['in.for.MA.tion', 'in-for-MA-tion'], ['pro.nun.ci.A.tion', 'pro-nun-ci-A-tion'], ['com.mu.ni.CA.tion', 'com-mu-ni-CA-tion'], ['e.co.NO.mic', 'e-co-NO-mic'], ['e.CO.no.my', 'e-CO-no-my'], ['PHO.to.graph', 'PHO-to-graph'], ['pho.TO.gra.pher', 'pho-TO-gra-pher'], ['pho.to.GRA.phic', 'pho-to-GRA-phic'], ['A.na.lyse', 'A-na-lyse'], ['a.NA.ly.sis', 'a-NA-ly-sis'], ['a.na.LY.ti.cal', 'a-na-LY-ti-cal'], ['COM.for.ta.ble', 'COM-for-ta-ble'], ['VE.ge.ta.ble', 'VEG-ta-ble'], ['IN.te.res.ting', 'IN-tres-ting'], ['de.VE.lop.ment', 'de-VE-lop-ment'], ['de.TER.mine', 'de-TER-mine'], ['CA.te.go.ry', 'CA-te-go-ry'], ['ho.TEL', 'ho-TEL'], ['ca.REER', 'ca-REER'], ['pos.si.BI.li.ty', 'pos-si-BI-li-ty'], ['per.so.NA.li.ty', 'per-so-NA-li-ty'], ['ad.VAN.tage', 'ad-VAN-tage'], ['FUNC.tion', 'FUNC-tion'], ['func.tio.NA.li.ty', 'func-tio-NA-li-ty']]),
      rounds: 10
    }
  };
})();
