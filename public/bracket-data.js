window.TEAMS = {
  georgia: { id: 'georgia', seed: 1, name: 'Georgia', record: '12–1' },
  utah: { id: 'utah', seed: 2, name: 'Utah', record: '13–0' },
  'notre-dame': { id: 'notre-dame', seed: 3, name: 'Notre Dame', record: '11–1' },
  'wake-forest': { id: 'wake-forest', seed: 4, name: 'Wake Forest', record: '12–1' },
  texas: { id: 'texas', seed: 5, name: 'Texas', record: '10–3' },
  tennessee: { id: 'tennessee', seed: 6, name: 'Tennessee', record: '10–2' },
  miami: { id: 'miami', seed: 7, name: 'Miami (FL)', record: '11–2' },
  byu: { id: 'byu', seed: 8, name: 'BYU', record: '10–2' },
  indiana: { id: 'indiana', seed: 9, name: 'Indiana', record: '11–2' },
  'texas-tech': { id: 'texas-tech', seed: 10, name: 'Texas Tech', record: '11–2' },
  iowa: { id: 'iowa', seed: 11, name: 'Iowa', record: '10–2' },
  'boise-state': { id: 'boise-state', seed: 12, name: 'Boise State', record: '11–2' },
};


window.GAMES = [
  { id: 'fr1', round: 'First Round', points: 1, label: 'First Round', detail: 'Fri, Dec 18 · 8:00 PM ET · ESPN', slots: [{ team: 'byu' }, { team: 'indiana' }] },
  { id: 'fr2', round: 'First Round', points: 1, label: 'First Round', detail: 'Sat, Dec 19 · 3:30 PM ET · TNT/truTV', slots: [{ team: 'texas' }, { team: 'boise-state' }] },
  { id: 'fr3', round: 'First Round', points: 1, label: 'First Round', detail: 'Sat, Dec 19 · 12:00 PM ET · ABC/ESPN', slots: [{ team: 'tennessee' }, { team: 'iowa' }] },
  { id: 'fr4', round: 'First Round', points: 1, label: 'First Round', detail: 'Sat, Dec 19 · 7:30 PM ET · TNT/truTV', slots: [{ team: 'miami' }, { team: 'texas-tech' }] },
  { id: 'qf1', round: 'Quarterfinals', points: 2, label: 'Peach Bowl', detail: 'Fri, Jan 1 · 4:00 PM ET · ABC/ESPN', slots: [{ team: 'georgia' }, { winnerOf: 'fr1' }] },
  { id: 'qf2', round: 'Quarterfinals', points: 2, label: 'Rose Bowl', detail: 'Fri, Jan 1 · 8:00 PM ET · ESPN', slots: [{ team: 'wake-forest' }, { winnerOf: 'fr2' }] },
  { id: 'qf3', round: 'Quarterfinals', points: 2, label: 'Cotton Bowl', detail: 'Fri, Jan 1 · 12:00 PM ET · TNT/truTV', slots: [{ team: 'notre-dame' }, { winnerOf: 'fr3' }] },
  { id: 'qf4', round: 'Quarterfinals', points: 2, label: 'Fiesta Bowl', detail: 'Wed, Dec 30 · 7:30 PM ET · TNT/truTV', slots: [{ team: 'utah' }, { winnerOf: 'fr4' }] },
  { id: 'sf1', round: 'Semifinals', points: 4, label: 'Orange Bowl', detail: 'Thu, Jan 14 · 7:30 PM ET · TNT/truTV', slots: [{ winnerOf: 'qf1' }, { winnerOf: 'qf2' }] },
  { id: 'sf2', round: 'Semifinals', points: 4, label: 'Sugar Bowl', detail: 'Fri, Jan 15 · 7:30 PM ET · ABC/ESPN', slots: [{ winnerOf: 'qf3' }, { winnerOf: 'qf4' }] },
  { id: 'final', round: 'Championship', points: 8, label: 'National Championship', detail: 'Mon, Jan 25 · 7:30 PM ET · ABC', slots: [{ winnerOf: 'sf1' }, { winnerOf: 'sf2' }] },
];

