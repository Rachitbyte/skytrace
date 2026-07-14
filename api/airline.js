// Get airline logo from logo.clearbit.com using airline IATA code
// Airline IATA extracted from callsign first 3 letters

const AIRLINE_MAP = {
  'UAE': { name: 'Emirates', iata: 'EK', domain: 'emirates.com' },
  'AIC': { name: 'Air India', iata: 'AI', domain: 'airindia.com' },
  'IGO': { name: 'IndiGo', iata: '6E', domain: 'goindigo.in' },
  'SIA': { name: 'Singapore Airlines', iata: 'SQ', domain: 'singaporeair.com' },
  'QTR': { name: 'Qatar Airways', iata: 'QR', domain: 'qatarairways.com' },
  'ETH': { name: 'Ethiopian Airlines', iata: 'ET', domain: 'ethiopianairlines.com' },
  'BAW': { name: 'British Airways', iata: 'BA', domain: 'britishairways.com' },
  'DLH': { name: 'Lufthansa', iata: 'LH', domain: 'lufthansa.com' },
  'AFR': { name: 'Air France', iata: 'AF', domain: 'airfrance.com' },
  'KLM': { name: 'KLM', iata: 'KL', domain: 'klm.com' },
  'THA': { name: 'Thai Airways', iata: 'TG', domain: 'thaiairways.com' },
  'FDB': { name: 'flydubai', iata: 'FZ', domain: 'flydubai.com' },
  'AXB': { name: 'Air Arabia', iata: 'G9', domain: 'airarabia.com' },
  'GFA': { name: 'Gulf Air', iata: 'GF', domain: 'gulfair.com' },
  'MSR': { name: 'EgyptAir', iata: 'MS', domain: 'egyptair.com' },
  'SVA': { name: 'Saudia', iata: 'SV', domain: 'saudia.com' },
  'RJA': { name: 'Royal Jordanian', iata: 'RJ', domain: 'rj.com' },
  'THY': { name: 'Turkish Airlines', iata: 'TK', domain: 'turkishairlines.com' },
  'SWR': { name: 'Swiss', iata: 'LX', domain: 'swiss.com' },
  'AUA': { name: 'Austrian Airlines', iata: 'OS', domain: 'austrian.com' },
  'IBE': { name: 'Iberia', iata: 'IB', domain: 'iberia.com' },
  'TAP': { name: 'TAP Air Portugal', iata: 'TP', domain: 'tapairportugal.com' },
  'VIR': { name: 'Virgin Atlantic', iata: 'VS', domain: 'virginatlantic.com' },
  'AAL': { name: 'American Airlines', iata: 'AA', domain: 'aa.com' },
  'UAL': { name: 'United Airlines', iata: 'UA', domain: 'united.com' },
  'DAL': { name: 'Delta Air Lines', iata: 'DL', domain: 'delta.com' },
  'SWA': { name: 'Southwest Airlines', iata: 'WN', domain: 'southwest.com' },
  'CPA': { name: 'Cathay Pacific', iata: 'CX', domain: 'cathaypacific.com' },
  'CCA': { name: 'Air China', iata: 'CA', domain: 'airchina.com' },
  'CSN': { name: 'China Southern', iata: 'CZ', domain: 'csair.com' },
  'CES': { name: 'China Eastern', iata: 'MU', domain: 'ceair.com' },
  'JAL': { name: 'Japan Airlines', iata: 'JL', domain: 'jal.com' },
  'ANA': { name: 'All Nippon Airways', iata: 'NH', domain: 'ana.co.jp' },
  'KAL': { name: 'Korean Air', iata: 'KE', domain: 'koreanair.com' },
  'MAS': { name: 'Malaysia Airlines', iata: 'MH', domain: 'malaysiaairlines.com' },
  'SJX': { name: 'SpiceJet', iata: 'SG', domain: 'spicejet.com' },
  'GOW': { name: 'Go First', iata: 'G8', domain: 'gofirst.in' },
  'IAD': { name: 'Air Asia India', iata: 'I5', domain: 'airasia.com' },
  'VTI': { name: 'Vistara', iata: 'UK', domain: 'airvistara.com' },
  'SEJ': { name: 'SpiceJet', iata: 'SG', domain: 'spicejet.com' },
  'KAC': { name: 'Kuwait Airways', iata: 'KU', domain: 'kuwaitairways.com' },
  'OAL': { name: 'Olympic Air', iata: 'OA', domain: 'olympicair.com' },
  'EZY': { name: 'easyJet', iata: 'U2', domain: 'easyjet.com' },
  'RYR': { name: 'Ryanair', iata: 'FR', domain: 'ryanair.com' },
  'WZZ': { name: 'Wizz Air', iata: 'W6', domain: 'wizzair.com' },
  'EIN': { name: 'Aer Lingus', iata: 'EI', domain: 'aerlingus.com' },
  'RKT': { name: 'Air Arabia', iata: 'G9', domain: 'airarabia.com' },
  'AIQ': { name: 'Air India Express', iata: 'IX', domain: 'airindiaexpress.in' },
  'IST': { name: 'Istanbul Airlines', iata: 'IL', domain: 'istanbul.com' },
  'PIA': { name: 'Pakistan International Airlines', iata: 'PK', domain: 'piac.com.pk' },
  'UZB': { name: 'Uzbekistan Airways', iata: 'HY', domain: 'uzairways.com' },
  'RAM': { name: 'Royal Air Maroc', iata: 'AT', domain: 'royalairmaroc.com' },
  'ETD': { name: 'Etihad Airways', iata: 'EY', domain: 'etihad.com' },
  'FIN': { name: 'Finnair', iata: 'AY', domain: 'finnair.com' },
  'SAS': { name: 'Scandinavian Airlines', iata: 'SK', domain: 'flysas.com' },
  'NOZ': { name: 'Norwegian Air', iata: 'DY', domain: 'norwegian.com' },
  'VLG': { name: 'Vueling', iata: 'VY', domain: 'vueling.com' },
  'TOM': { name: 'TUI Airways', iata: 'BY', domain: 'tui.com' },
  'ELY': { name: 'El Al', iata: 'LY', domain: 'elal.com' },
  'MEA': { name: 'Middle East Airlines', iata: 'ME', domain: 'mea.com.lb' },
  'OMA': { name: 'Oman Air', iata: 'WY', domain: 'omanair.com' },
  'PGT': { name: 'Pegasus Airlines', iata: 'PC', domain: 'flypgs.com' },
  'AGS': { name: 'Air Arabia', iata: 'G9', domain: 'airarabia.com' },
  'BTK': { name: 'Batik Air', iata: 'ID', domain: 'batikair.com' },
  'LNI': { name: 'Lion Air', iata: 'JT', domain: 'lionair.co.id' },
  'GIA': { name: 'Garuda Indonesia', iata: 'GA', domain: 'garuda-indonesia.com' },
  'SLK': { name: 'SriLankan Airlines', iata: 'UL', domain: 'srilankan.com' },
  'PAK': { name: 'Pakistan International Airlines', iata: 'PK', domain: 'piac.com.pk' },
  'BEL': { name: 'Brussels Airlines', iata: 'SN', domain: 'brusselsairlines.com' },
  'CFG': { name: 'Condor', iata: 'DE', domain: 'condor.com' },
  'TUI': { name: 'TUI fly', iata: 'X3', domain: 'tuifly.com' },
  'ACA': { name: 'Air Canada', iata: 'AC', domain: 'aircanada.com' },
  'QFA': { name: 'Qantas', iata: 'QF', domain: 'qantas.com' },
  'JST': { name: 'Jetstar', iata: 'JQ', domain: 'jetstar.com' },
  'ANZ': { name: 'Air New Zealand', iata: 'NZ', domain: 'airnewzealand.com' },
  'FFT': { name: 'Frontier Airlines', iata: 'F9', domain: 'flyfrontier.com' },
  'NKS': { name: 'Spirit Airlines', iata: 'NK', domain: 'spirit.com' },
  'ASA': { name: 'Alaska Airlines', iata: 'AS', domain: 'alaskaair.com' },
  'HAL': { name: 'Hawaiian Airlines', iata: 'HA', domain: 'hawaiianairlines.com' },
  'JBU': { name: 'JetBlue', iata: 'B6', domain: 'jetblue.com' },
  'WJA': { name: 'WestJet', iata: 'WS', domain: 'westjet.com' },
  'VOZ': { name: 'Virgin Australia', iata: 'VA', domain: 'virginaustralia.com' },
  'TGW': { name: 'Thai Smile', iata: 'WE', domain: 'thaismileair.com' },
  'AIX': { name: 'Air India Express', iata: 'IX', domain: 'airindiaexpress.in' },
  'AXM': { name: 'AirAsia', iata: 'AK', domain: 'airasia.com' },
  'XAX': { name: 'Xtra Airways', iata: 'XP', domain: 'xtraairways.com' },
  'APJ': { name: 'Peach Aviation', iata: 'MM', domain: 'flypeach.com' },
  'JJP': { name: 'Jetstar Japan', iata: 'GK', domain: 'jetstar.com' },
  'ABY': { name: 'Air Arabia Abu Dhabi', iata: '3L', domain: 'airarabia.com' },
  'SQC': { name: 'Singapore Airlines Cargo', iata: 'SQ', domain: 'singaporeair.com' },
  'CLX': { name: 'Cargolux', iata: 'CV', domain: 'cargolux.com' },
  'FDX': { name: 'FedEx', iata: 'FX', domain: 'fedex.com' },
  'UPS': { name: 'UPS Airlines', iata: '5X', domain: 'ups.com' },
  'GTI': { name: 'Atlas Air', iata: '5Y', domain: 'atlasair.com' },
  'PAC': { name: 'Polar Air Cargo', iata: 'PO', domain: 'polaraircargo.com' },
  'GEC': { name: 'Lufthansa Cargo', iata: 'LH', domain: 'lufthansa-cargo.com' },
  'KQA': { name: 'Kenya Airways', iata: 'KQ', domain: 'kenya-airways.com' },
  'HVN': { name: 'Vietnam Airlines', iata: 'VN', domain: 'vietnamairlines.com' },
  'PAL': { name: 'Philippine Airlines', iata: 'PR', domain: 'philippineairlines.com' },
  'MGL': { name: 'MIAT Mongolian', iata: 'OM', domain: 'miat.com' },
  'ROT': { name: 'TAROM', iata: 'RO', domain: 'tarom.ro' },
  'CSZ': { name: 'Shenzhen Airlines', iata: 'ZH', domain: 'shenzhenair.com' },
  'CHH': { name: 'Hainan Airlines', iata: 'HU', domain: 'hainanairlines.com' },
  'XMN': { name: 'Xiamen Airlines', iata: 'MF', domain: 'xiamenair.com' },
};

export function getAirlineInfo(callsign) {
  if (!callsign || callsign === 'N/A') return null;
  const prefix = callsign.slice(0, 3).toUpperCase();
  return AIRLINE_MAP[prefix] || null;
}

export function getAirlineLogoUrl(callsign) {
  const info = getAirlineInfo(callsign);
  if (!info || !info.iata) return null;
  // Use aviationstack logo CDN — free, no key needed
  return `https://pics.avs.io/60/60/${info.iata}.png`;
}

export function searchAirlineByName(query) {
  if (!query) return [];
  const q = query.toLowerCase();
  const matches = [];
  for (const [prefix, info] of Object.entries(AIRLINE_MAP)) {
    if (info.name.toLowerCase().includes(q)) {
      matches.push(prefix);
    }
  }
  return matches;
}
