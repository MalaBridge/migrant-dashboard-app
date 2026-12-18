// Static data bundled with the app so setup and time zones work offline.

// country code : currency : Wikipedia language
const RAW = `AD:EUR:ca AE:AED:ar AF:AFN:fa AL:ALL:sq AM:AMD:hy AO:AOA:pt AR:ARS:es AT:EUR:de AU:AUD:en BA:BAM:bs
BB:BBD:en BD:BDT:bn BE:EUR:nl BG:EUR:bg BH:BHD:ar BO:BOB:es BR:BRL:pt BS:BSD:en BY:BYN:ru BZ:BZD:en CA:CAD:en
CH:CHF:de CI:XOF:fr CL:CLP:es CM:XAF:fr CN:CNY:zh CO:COP:es CR:CRC:es CU:CUP:es CV:CVE:pt CY:EUR:el CZ:CZK:cs
DE:EUR:de DK:DKK:da DO:DOP:es DZ:DZD:ar EC:USD:es EE:EUR:et EG:EGP:ar ES:EUR:es ET:ETB:en FI:EUR:fi FJ:FJD:en
FR:EUR:fr GB:GBP:en GE:GEL:ka GH:GHS:en GR:EUR:el GT:GTQ:es GW:XOF:pt GY:GYD:en HK:HKD:zh HN:HNL:es HR:EUR:hr
HT:HTG:fr HU:HUF:hu ID:IDR:id IE:EUR:en IL:ILS:he IN:INR:en IQ:IQD:ar IR:IRR:fa IS:ISK:is IT:EUR:it JM:JMD:en
JO:JOD:ar JP:JPY:ja KE:KES:en KH:KHR:km KR:KRW:ko KW:KWD:ar KZ:KZT:ru LA:LAK:lo LB:LBP:ar LI:CHF:de LK:LKR:en
LT:EUR:lt LU:EUR:fr LV:EUR:lv LY:LYD:ar MA:MAD:ar MC:EUR:fr MD:MDL:ro ME:EUR:sr MK:MKD:mk MM:MMK:my MN:MNT:mn
MT:EUR:en MU:MUR:en MX:MXN:es MY:MYR:ms MZ:MZN:pt NG:NGN:en NI:NIO:es NL:EUR:nl NO:NOK:no NP:NPR:ne NZ:NZD:en
OM:OMR:ar PA:USD:es PE:PEN:es PG:PGK:en PH:PHP:en PK:PKR:en PL:PLN:pl PR:USD:es PT:EUR:pt PY:PYG:es QA:QAR:ar
RO:RON:ro RS:RSD:sr RU:RUB:ru RW:RWF:en SA:SAR:ar SD:SDG:ar SE:SEK:sv SG:SGD:en SI:EUR:sl SK:EUR:sk SM:EUR:it
SN:XOF:fr SR:SRD:nl ST:STN:pt SV:USD:es SY:SYP:ar TH:THB:th TL:USD:pt TN:TND:ar TR:TRY:tr TT:TTD:en TW:TWD:zh
TZ:TZS:sw UA:UAH:uk UG:UGX:en US:USD:en UY:UYU:es VE:VES:es VN:VND:vi XK:EUR:sq YE:YER:ar ZA:ZAR:en ZM:ZMW:en`;

export const COUNTRY = Object.fromEntries(RAW.split(/\s+/).map(r => {
  const [cc, cur, lang] = r.split(':');
  return [cc, { cur, lang }];
}));

export const currencyOf = cc => COUNTRY[cc]?.cur || 'USD';
export const wikiLang = cc => COUNTRY[cc]?.lang || 'en';

let names;
export function countryName(cc) {
  try { names ||= new Intl.DisplayNames(['en'], { type: 'region' }); return names.of(cc) || cc; }
  catch { return cc; }
}

// Offline city presets: name, region, country, lat, lon, IANA zone
const CITY_RAW = `São Paulo|São Paulo|BR|-23.55|-46.63|America/Sao_Paulo
Rio de Janeiro|Rio de Janeiro|BR|-22.91|-43.17|America/Sao_Paulo
Belo Horizonte|Minas Gerais|BR|-19.92|-43.94|America/Sao_Paulo
Brasília|Distrito Federal|BR|-15.79|-47.88|America/Sao_Paulo
Salvador|Bahia|BR|-12.97|-38.50|America/Bahia
Recife|Pernambuco|BR|-8.05|-34.88|America/Recife
Fortaleza|Ceará|BR|-3.73|-38.53|America/Fortaleza
Manaus|Amazonas|BR|-3.12|-60.02|America/Manaus
Porto Alegre|Rio Grande do Sul|BR|-30.03|-51.23|America/Sao_Paulo
Curitiba|Paraná|BR|-25.43|-49.27|America/Sao_Paulo
Florianópolis|Santa Catarina|BR|-27.60|-48.55|America/Sao_Paulo
Goiânia|Goiás|BR|-16.68|-49.25|America/Sao_Paulo
Belém|Pará|BR|-1.46|-48.49|America/Belem
Campinas|São Paulo|BR|-22.91|-47.06|America/Sao_Paulo
Dublin|Leinster|IE|53.35|-6.26|Europe/Dublin
Cork|Munster|IE|51.90|-8.47|Europe/Dublin
Galway|Connacht|IE|53.27|-9.05|Europe/Dublin
Limerick|Munster|IE|52.66|-8.63|Europe/Dublin
Waterford|Munster|IE|52.26|-7.11|Europe/Dublin
London|England|GB|51.51|-0.13|Europe/London
Manchester|England|GB|53.48|-2.24|Europe/London
Edinburgh|Scotland|GB|55.95|-3.19|Europe/London
Belfast|Northern Ireland|GB|54.60|-5.93|Europe/London
Lisbon|Lisboa|PT|38.72|-9.14|Europe/Lisbon
Porto|Porto|PT|41.15|-8.61|Europe/Lisbon
Madrid|Madrid|ES|40.42|-3.70|Europe/Madrid
Barcelona|Catalonia|ES|41.39|2.17|Europe/Madrid
Paris|Île-de-France|FR|48.86|2.35|Europe/Paris
Berlin|Berlin|DE|52.52|13.40|Europe/Berlin
Munich|Bavaria|DE|48.14|11.58|Europe/Berlin
Amsterdam|North Holland|NL|52.37|4.90|Europe/Amsterdam
Brussels|Brussels|BE|50.85|4.35|Europe/Brussels
Rome|Lazio|IT|41.90|12.50|Europe/Rome
Milan|Lombardy|IT|45.46|9.19|Europe/Rome
Zurich|Zurich|CH|47.38|8.54|Europe/Zurich
Vienna|Vienna|AT|48.21|16.37|Europe/Vienna
Stockholm|Stockholm|SE|59.33|18.07|Europe/Stockholm
Oslo|Oslo|NO|59.91|10.75|Europe/Oslo
Copenhagen|Capital Region|DK|55.68|12.57|Europe/Copenhagen
Helsinki|Uusimaa|FI|60.17|24.94|Europe/Helsinki
Warsaw|Masovia|PL|52.23|21.01|Europe/Warsaw
Prague|Prague|CZ|50.08|14.44|Europe/Prague
Budapest|Budapest|HU|47.50|19.04|Europe/Budapest
Athens|Attica|GR|37.98|23.73|Europe/Athens
Istanbul|Istanbul|TR|41.01|28.98|Europe/Istanbul
Kyiv|Kyiv|UA|50.45|30.52|Europe/Kyiv
New York|New York|US|40.71|-74.01|America/New_York
Boston|Massachusetts|US|42.36|-71.06|America/New_York
Miami|Florida|US|25.76|-80.19|America/New_York
Orlando|Florida|US|28.54|-81.38|America/New_York
Chicago|Illinois|US|41.88|-87.63|America/Chicago
Los Angeles|California|US|34.05|-118.24|America/Los_Angeles
San Francisco|California|US|37.77|-122.42|America/Los_Angeles
Toronto|Ontario|CA|43.65|-79.38|America/Toronto
Vancouver|British Columbia|CA|49.28|-123.12|America/Vancouver
Montreal|Quebec|CA|45.50|-73.57|America/Toronto
Mexico City|CDMX|MX|19.43|-99.13|America/Mexico_City
Buenos Aires|Buenos Aires|AR|-34.60|-58.38|America/Argentina/Buenos_Aires
Santiago|Santiago Metropolitan|CL|-33.45|-70.67|America/Santiago
Bogotá|Bogotá|CO|4.71|-74.07|America/Bogota
Lima|Lima|PE|-12.05|-77.04|America/Lima
Caracas|Capital District|VE|10.48|-66.90|America/Caracas
Montevideo|Montevideo|UY|-34.90|-56.16|America/Montevideo
Sydney|New South Wales|AU|-33.87|151.21|Australia/Sydney
Melbourne|Victoria|AU|-37.81|144.96|Australia/Melbourne
Perth|Western Australia|AU|-31.95|115.86|Australia/Perth
Auckland|Auckland|NZ|-36.85|174.76|Pacific/Auckland
Tokyo|Tokyo|JP|35.68|139.69|Asia/Tokyo
Seoul|Seoul|KR|37.57|126.98|Asia/Seoul
Shanghai|Shanghai|CN|31.23|121.47|Asia/Shanghai
Hong Kong|Hong Kong|HK|22.32|114.17|Asia/Hong_Kong
Singapore|Singapore|SG|1.35|103.82|Asia/Singapore
Mumbai|Maharashtra|IN|19.08|72.88|Asia/Kolkata
Delhi|Delhi|IN|28.61|77.21|Asia/Kolkata
Bengaluru|Karnataka|IN|12.97|77.59|Asia/Kolkata
Kathmandu|Bagmati|NP|27.72|85.32|Asia/Kathmandu
Manila|Metro Manila|PH|14.60|120.98|Asia/Manila
Dubai|Dubai|AE|25.20|55.27|Asia/Dubai
Lagos|Lagos|NG|6.52|3.38|Africa/Lagos
Nairobi|Nairobi|KE|-1.29|36.82|Africa/Nairobi
Johannesburg|Gauteng|ZA|-26.20|28.05|Africa/Johannesburg
Cairo|Cairo|EG|30.04|31.24|Africa/Cairo
Casablanca|Casablanca-Settat|MA|33.57|-7.59|Africa/Casablanca
Luanda|Luanda|AO|-8.84|13.23|Africa/Luanda
Maputo|Maputo|MZ|-25.97|32.57|Africa/Maputo`;

export const CITIES = CITY_RAW.split('\n').map(l => {
  const [name, admin1, cc, lat, lon, tz] = l.split('|');
  return { name, admin1, cc, lat: +lat, lon: +lon, tz };
});

// Major airports for flight deep links: IATA, city, lat, lon
const AIR_RAW = `GRU São_Paulo -23.43 -46.47|GIG Rio -22.81 -43.25|CNF Belo_Horizonte -19.63 -43.97|BSB Brasília -15.87 -47.92
SSA Salvador -12.91 -38.33|REC Recife -8.13 -34.92|FOR Fortaleza -3.78 -38.53|MAO Manaus -3.04 -60.05|POA Porto_Alegre -29.99 -51.17
CWB Curitiba -25.53 -49.18|BEL Belém -1.38 -48.48|GYN Goiânia -16.63 -49.22|FLN Florianópolis -27.67 -48.55|VCP Campinas -23.01 -47.13
DUB Dublin 53.42 -6.27|ORK Cork 51.84 -8.49|SNN Shannon 52.70 -8.92|NOC Knock 53.91 -8.82|BFS Belfast 54.66 -6.22
LHR London 51.47 -0.45|MAN Manchester 53.35 -2.27|EDI Edinburgh 55.95 -3.37|BHX Birmingham 52.45 -1.75
LIS Lisbon 38.77 -9.13|OPO Porto 41.24 -8.68|FAO Faro 37.01 -7.97|MAD Madrid 40.49 -3.57|BCN Barcelona 41.30 2.08
CDG Paris 49.01 2.55|FRA Frankfurt 50.04 8.56|MUC Munich 48.35 11.79|BER Berlin 52.37 13.50|AMS Amsterdam 52.31 4.76
BRU Brussels 50.90 4.48|FCO Rome 41.80 12.25|MXP Milan 45.63 8.72|ZRH Zurich 47.46 8.55|VIE Vienna 48.11 16.57
CPH Copenhagen 55.62 12.65|ARN Stockholm 59.65 17.92|OSL Oslo 60.19 11.10|HEL Helsinki 60.32 24.96|WAW Warsaw 52.17 20.97
PRG Prague 50.10 14.26|BUD Budapest 47.44 19.26|ATH Athens 37.94 23.94|IST Istanbul 41.26 28.74|KBP Kyiv 50.35 30.89
JFK New_York 40.64 -73.78|BOS Boston 42.36 -71.01|MIA Miami 25.79 -80.29|MCO Orlando 28.43 -81.31|ORD Chicago 41.98 -87.90
LAX Los_Angeles 33.94 -118.41|SFO San_Francisco 37.62 -122.38|ATL Atlanta 33.64 -84.43|IAD Washington 38.95 -77.46
DFW Dallas 32.90 -97.04|YYZ Toronto 43.68 -79.63|YVR Vancouver 49.19 -123.18|YUL Montreal 45.47 -73.74|MEX Mexico_City 19.44 -99.07
EZE Buenos_Aires -34.82 -58.54|SCL Santiago -33.39 -70.79|BOG Bogotá 4.70 -74.15|LIM Lima -12.02 -77.11|CCS Caracas 10.60 -66.99
MVD Montevideo -34.84 -56.03|PTY Panama 9.07 -79.38|SYD Sydney -33.95 151.18|MEL Melbourne -37.67 144.84|PER Perth -31.94 115.97
AKL Auckland -37.01 174.79|HND Tokyo 35.55 139.78|ICN Seoul 37.46 126.44|PVG Shanghai 31.14 121.81|PEK Beijing 40.08 116.58
HKG Hong_Kong 22.31 113.91|SIN Singapore 1.36 103.99|BOM Mumbai 19.09 72.87|DEL Delhi 28.56 77.10|BLR Bengaluru 13.20 77.71
KTM Kathmandu 27.70 85.36|MNL Manila 14.51 121.02|BKK Bangkok 13.69 100.75|DXB Dubai 25.25 55.36|DOH Doha 25.27 51.61
LOS Lagos 6.58 3.32|NBO Nairobi -1.32 36.93|JNB Johannesburg -26.14 28.24|CPT Cape_Town -33.97 18.60|CAI Cairo 30.12 31.41
CMN Casablanca 33.37 -7.59|LAD Luanda -8.86 13.23|MPM Maputo -25.92 32.57`;

export const AIRPORTS = AIR_RAW.split(/[|\n]/).map(s => {
  const [iata, city, lat, lon] = s.trim().split(' ');
  return { iata, city: city.replace(/_/g, ' '), lat: +lat, lon: +lon };
});

function km(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearestAirport(place) {
  if (!place || place.lat == null) return '';
  let best = AIRPORTS[0], d = Infinity;
  for (const a of AIRPORTS) { const k = km(place, a); if (k < d) { d = k; best = a; } }
  return best.iata;
}

// Suggested news outlets per country (domain|label). Anything else can be typed in.
const NEWS_RAW = {
  BR: 'g1.globo.com|g1 folha.uol.com.br|Folha estadao.com.br|Estadão uol.com.br|UOL cnnbrasil.com.br|CNN Brasil agenciabrasil.ebc.com.br|Agência Brasil brasildefato.com.br|Brasil de Fato poder360.com.br|Poder360',
  IE: 'rte.ie|RTÉ irishtimes.com|The Irish Times independent.ie|Irish Independent thejournal.ie|TheJournal.ie irishexaminer.com|Irish Examiner breakingnews.ie|BreakingNews.ie',
  GB: 'bbc.co.uk|BBC theguardian.com|The Guardian independent.co.uk|The Independent news.sky.com|Sky News ft.com|Financial Times',
  PT: 'publico.pt|Público rtp.pt|RTP expresso.pt|Expresso observador.pt|Observador jn.pt|Jornal de Notícias',
  US: 'apnews.com|AP News npr.org|NPR nytimes.com|New York Times washingtonpost.com|Washington Post reuters.com|Reuters',
  ES: 'elpais.com|El País elmundo.es|El Mundo rtve.es|RTVE lavanguardia.com|La Vanguardia',
  FR: 'lemonde.fr|Le Monde francetvinfo.fr|Franceinfo lefigaro.fr|Le Figaro liberation.fr|Libération',
  DE: 'tagesschau.de|Tagesschau spiegel.de|Der Spiegel zeit.de|Die Zeit dw.com|DW',
  IT: 'ansa.it|ANSA corriere.it|Corriere della Sera repubblica.it|la Repubblica',
  NL: 'nos.nl|NOS nu.nl|NU.nl volkskrant.nl|de Volkskrant',
  CA: 'cbc.ca|CBC theglobeandmail.com|The Globe and Mail ctvnews.ca|CTV News',
  AU: 'abc.net.au|ABC News smh.com.au|Sydney Morning Herald theguardian.com|Guardian Australia',
  NZ: 'rnz.co.nz|RNZ nzherald.co.nz|NZ Herald stuff.co.nz|Stuff',
  AR: 'clarin.com|Clarín lanacion.com.ar|La Nación pagina12.com.ar|Página/12',
  MX: 'eluniversal.com.mx|El Universal jornada.com.mx|La Jornada milenio.com|Milenio',
  CO: 'eltiempo.com|El Tiempo elespectador.com|El Espectador semana.com|Semana',
  IN: 'thehindu.com|The Hindu indianexpress.com|Indian Express ndtv.com|NDTV',
  ZA: 'news24.com|News24 dailymaverick.co.za|Daily Maverick iol.co.za|IOL',
  NG: 'premiumtimesng.com|Premium Times punchng.com|Punch channelstv.com|Channels TV',
  AO: 'jornaldeangola.ao|Jornal de Angola novojornal.co.ao|Novo Jornal',
  MZ: 'opais.co.mz|O País cartamz.com|Carta de Moçambique',
};
export function newsPresets(cc) {
  const s = NEWS_RAW[cc]; if (!s) return [];
  return s.split(/ (?=[a-z0-9.-]+\.[a-z]{2,}\|)/).map(x => { const [d, l] = x.split('|'); return { d, l }; });
}
/** "https://www.rte.ie/news/" -> "rte.ie"; returns '' if it doesn't look like a website. */
export function cleanDomain(s) {
  const d = String(s).trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[/?#\s]/)[0];
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(d) ? d : '';
}
export function outletLabel(cc, d) { return newsPresets(cc).find(p => p.d === d)?.l || d; }

// Words that tie a Wikipedia "on this day" event to a country
const DEMONYM = { BR: 'Brazil|Brazilian', IE: 'Ireland|Irish', GB: 'United Kingdom|British|England|English|Scotland|Scottish|Wales|Welsh|London',
  PT: 'Portugal|Portuguese', US: 'United States|American', ES: 'Spain|Spanish', FR: 'France|French', DE: 'Germany|German', IT: 'Italy|Italian',
  NL: 'Netherlands|Dutch', CA: 'Canada|Canadian', AU: 'Australia|Australian', NZ: 'New Zealand', AR: 'Argentina|Argentine', MX: 'Mexico|Mexican',
  CO: 'Colombia|Colombian', IN: 'India|Indian', ZA: 'South Africa', NG: 'Nigeria|Nigerian', AO: 'Angola|Angolan', MZ: 'Mozambique', JP: 'Japan|Japanese',
  CN: 'China|Chinese', PL: 'Poland|Polish', UA: 'Ukraine|Ukrainian', CL: 'Chile|Chilean', PE: 'Peru|Peruvian', VE: 'Venezuela|Venezuelan' };
export function placeWords(place) {
  return [...new Set([place.name, countryName(place.cc), ...(DEMONYM[place.cc] || '').split('|')].filter(Boolean))];
}
