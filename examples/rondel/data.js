// The same data and the same functions for both versions. All of it is made up.
(() => {
  const S = (id, name, area, x, y, docks, bikes) => ({ id, name, area, x, y, docks, bikes })
  const stations = [
    S(1, 'Harbour Square', 'Old Town', 415, 235, 24, 22), S(2, 'Mill Lane', 'Old Town', 520, 165, 16, 0), S(3, 'Central Station', 'Old Town', 330, 330, 28, 17),
    S(4, 'Botanic Garden', 'North Bank', 640, 95, 14, 7), S(5, 'University', 'North Bank', 300, 105, 26, 11), S(6, 'Lock House', 'Riverside', 705, 235, 12, 12),
    S(7, 'Tannery Row', 'Riverside', 610, 330, 18, 9), S(8, 'Stadium', 'East End', 860, 175, 30, 19), S(9, 'Glassworks', 'East End', 845, 335, 16, 1),
    S(10, 'Orchard Hill', 'West Side', 145, 185, 14, 6), S(11, 'Market Hall', 'West Side', 185, 330, 20, 13), S(12, 'Ferry Pier', 'Riverside', 480, 420, 18, 10),
  ]
  const PROBLEMS = { brake: 'Front brake is soft', chain: 'Chain slips under load', tyre: 'Rear tyre loses air', light: 'Front light is out', saddle: 'Saddle does not hold its height' }
  const special = { 3: ['Reported', 'brake'], 7: ['In repair', 'chain'], 10: ['Reported', 'light'], 14: ['Missing', ''], 18: ['In repair', 'tyre'], 23: ['Reported', 'saddle'], 27: ['In repair', 'brake'], 31: ['Missing', ''] }
  const bikes = Array.from({ length: 36 }, (_, i) => {
    const [status, part] = special[i] || ['Ready', '']
    const electric = i % 3 !== 1
    return { id: `R-${1042 + i * 37}`, type: electric ? 'Electric' : 'Classic', battery: electric ? 18 + ((i * 41) % 80) : null, station: status === 'In repair' ? 'Workshop' : status === 'Missing' ? 'Last seen at ' + stations[i % 12].name : stations[(i * 5) % 12].name, status, part, problem: PROBLEMS[part] || '', rides: 120 + ((i * 173) % 900), last: status === 'Missing' ? `${2 + (i % 3)} days ago` : `${4 + ((i * 13) % 54)} min ago`, minutes: status === 'Missing' ? 3000 : 4 + ((i * 13) % 54), notes: [] }
  })
  const rides = [6, 3, 2, 1, 4, 18, 62, 148, 196, 121, 88, 97, 134, 126, 109, 142, 171]
  const usual = [5, 4, 2, 2, 5, 20, 70, 139, 170, 118, 84, 90, 118, 112, 104, 131, 178, 204, 166, 112, 74, 51, 33, 17]
  const log = (what) => localStorage.setItem('rondel-log', JSON.stringify([...JSON.parse(localStorage.getItem('rondel-log') || '[]'), what]))
  const station = (id) => stations.find((s) => s.id === Number(id)), bike = (id) => bikes.find((b) => b.id === id)
  const need = (s) => (s.bikes / s.docks <= 0.1 ? 'Empty' : s.bikes / s.docks >= 0.9 ? 'Full' : '')
  window.Rondel = {
    stations, bikes, rides, usual, riding: 184, need, station, bike,
    // Which van trip fixes this station best: from the fullest, or to the emptiest.
    trip(id) {
      const s = station(id), kind = need(s)
      if (!kind) return null
      const others = stations.filter((o) => o !== s).sort((a, b) => a.bikes / a.docks - b.bikes / b.docks)
      const [from, to] = kind === 'Empty' ? [others.at(-1), s] : [s, others[0]]
      return { from, to, n: Math.min(Math.floor(to.docks / 2) - to.bikes, Math.floor(from.bikes / 2)) }
    },
    sendVan(id) { const t = this.trip(id); if (!t) return null; t.from.bikes -= t.n; t.to.bikes += t.n; log(`van ${t.from.id}>${t.to.id} ${t.n}`); return t },
    startRepair(id) { Object.assign(bike(id), { status: 'In repair', station: 'Workshop' }); log(`repair ${id}`) },
    finishRepair(id) { Object.assign(bike(id), { status: 'Ready', problem: '', part: '', station: 'Central Station' }); log(`ready ${id}`) },
    addNote(id, text) { bike(id).notes.push(text); log(`note ${id} ${text}`) },
    retire(id) { bikes.splice(bikes.indexOf(bike(id)), 1); log(`retire ${id}`) },
    exportCsv(list) {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([['id,type,status,station,rides', ...list.map((b) => [b.id, b.type, b.status, b.station, b.rides].join())].join('\n')], { type: 'text/csv' }))
      a.download = 'bikes.csv'; a.click()
    },
  }
})()
