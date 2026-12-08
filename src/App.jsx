import React, { useEffect, useMemo, useState } from 'react'
import { Plus, Users, Trophy, Settings, Trash2, CalendarDays, Search, ArrowLeft, Check, ChevronRight, RotateCcw } from 'lucide-react'

const STORE = 'lig-kur-v1'
const uid = () => crypto.randomUUID()

function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) } catch { return null }
}

const defaults = { players: [], tournaments: [], settings: { win: 3, draw: 1, loss: 0 } }

function createRoundRobin(ids) {
  const pool = [...ids]
  if (pool.length % 2) pool.push(null)
  const rounds = []
  for (let r = 0; r < pool.length - 1; r++) {
    const matches = []
    for (let i = 0; i < pool.length / 2; i++) {
      const a = pool[i], b = pool[pool.length - 1 - i]
      if (a && b) matches.push({ id: uid(), home: a, away: b, homeScore: '', awayScore: '', played: false })
    }
    rounds.push({ id: uid(), name: `${r + 1}. Hafta`, matches })
    pool.splice(1, 0, pool.pop())
  }
  return rounds
}

export default function App() {
  const [data, setData] = useState(() => load() || defaults)
  const [screen, setScreen] = useState('turnuvalar')
  const [activeId, setActiveId] = useState(null)
  const [query, setQuery] = useState('')

  useEffect(() => localStorage.setItem(STORE, JSON.stringify(data)), [data])
  const active = data.tournaments.find(t => t.id === activeId)

  const addPlayer = (name) => {
    const clean = name.trim()
    if (!clean) return
    setData(d => ({ ...d, players: [...d.players, { id: uid(), name: clean }] }))
  }

  const removePlayer = (id) => setData(d => ({ ...d, players: d.players.filter(p => p.id !== id), tournaments: d.tournaments.map(t => ({ ...t, playerIds: t.playerIds.filter(x => x !== id) })) }))

  const createTournament = (name, ids) => {
    if (!name.trim() || ids.length < 2) return
    const tournament = { id: uid(), name: name.trim(), playerIds: ids, rounds: createRoundRobin(ids), createdAt: Date.now() }
    setData(d => ({ ...d, tournaments: [tournament, ...d.tournaments] }))
    setActiveId(tournament.id)
    setScreen('detay')
  }

  const updateScore = (roundId, matchId, field, value) => {
    if (value !== '' && (!/^\d{0,3}$/.test(value))) return
    setData(d => ({ ...d, tournaments: d.tournaments.map(t => t.id !== activeId ? t : { ...t, rounds: t.rounds.map(r => r.id !== roundId ? r : { ...r, matches: r.matches.map(m => m.id !== matchId ? m : { ...m, [field]: value, played: field === 'homeScore' ? m.awayScore !== '' : m.homeScore !== '' }) }) }) }))
  }

  const standings = useMemo(() => {
    if (!active) return []
    const table = active.playerIds.map(id => ({ id, played: 0, win: 0, draw: 0, loss: 0, gf: 0, ga: 0, gd: 0, points: 0 }))
    const map = Object.fromEntries(table.map(r => [r.id, r]))
    active.rounds.forEach(r => r.matches.forEach(m => {
      if (!m.played || m.homeScore === '' || m.awayScore === '') return
      const h = map[m.home], a = map[m.away]
      if (!h || !a) return
      const hs = Number(m.homeScore), as = Number(m.awayScore)
      h.played++; a.played++; h.gf += hs; h.ga += as; a.gf += as; a.ga += hs
      if (hs > as) { h.win++; h.points += data.settings.win; a.loss++; a.points += data.settings.loss }
      else if (hs < as) { a.win++; a.points += data.settings.win; h.loss++; h.points += data.settings.loss }
      else { h.draw++; h.points += data.settings.draw; a.draw++; a.points += data.settings.draw }
    }))
    table.forEach(r => r.gd = r.gf - r.ga)
    return table.sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf)
  }, [active, data.settings])

  const playerName = id => data.players.find(p => p.id === id)?.name || 'Bilinmeyen'

  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><div className="brandMark"><Trophy size={20}/></div><b>Lig Kur</b></div>
      <nav>
        <button className={screen === 'turnuvalar' ? 'active' : ''} onClick={() => { setScreen('turnuvalar'); setActiveId(null) }}><Trophy size={19}/>Turnuvalar</button>
        <button className={screen === 'kisiler' ? 'active' : ''} onClick={() => setScreen('kisiler')}><Users size={19}/>Kişiler</button>
        <button className={screen === 'ayarlar' ? 'active' : ''} onClick={() => setScreen('ayarlar')}><Settings size={19}/>Ayarlar</button>
      </nav>
    </aside>

    <main>
      {screen === 'turnuvalar' && <Turnuvalar data={data} open={t => { setActiveId(t.id); setScreen('detay') }} onNew={() => setScreen('yeni')}/>} 
      {screen === 'yeni' && <YeniTurnuva players={data.players} onBack={() => setScreen('turnuvalar')} onCreate={createTournament}/>} 
      {screen === 'kisiler' && <Kisiler players={data.players} add={addPlayer} remove={removePlayer}/>} 
      {screen === 'ayarlar' && <Ayarlar settings={data.settings} save={settings => setData(d => ({ ...d, settings }))}/>} 
      {screen === 'detay' && active && <Detay tournament={active} standings={standings} playerName={playerName} onBack={() => setScreen('turnuvalar')} updateScore={updateScore} settings={data.settings}/>} 
    </main>
  </div>
}

function Topbar({ title, action, back }) {
  return <header className="topbar">{back && <button className="iconBtn" onClick={back}><ArrowLeft size={20}/></button>}<h1>{title}</h1>{action}</header>
}

function Turnuvalar({ data, open, onNew }) {
  return <><Topbar title="Turnuvalar" action={<button className="primary" onClick={onNew}><Plus size={18}/>Yeni Turnuva</button>}/><section className="content"><div className="gridCards">{data.tournaments.length === 0 ? <div className="empty"><div className="emptyIcon"><Trophy/></div><h2>Henüz turnuva yok</h2><p>İlk liglerini oluşturmak için yeni turnuva butonunu kullan.</p><button className="primary" onClick={onNew}><Plus size={18}/>Turnuva Oluştur</button></div> : data.tournaments.map(t => <button className="tournamentCard" key={t.id} onClick={() => open(t)}><div className="cardIcon"><Trophy size={22}/></div><div><h3>{t.name}</h3><p>{t.playerIds.length} kişi · {t.rounds.length} hafta</p></div><ChevronRight size={19}/></button>)}</div></section></>
}

function Kisiler({ players, add, remove }) {
  const [name, setName] = useState('')
  const submit = e => { e.preventDefault(); add(name); setName('') }
  return <><Topbar title="Kişi Listesi"/><section className="content"><form className="addForm" onSubmit={submit}><input value={name} onChange={e => setName(e.target.value)} placeholder="İsim veya takma ad"/><button className="primary"><Plus size={18}/>Ekle</button></form><div className="playerList">{players.map((p, i) => <div className="playerRow" key={p.id}><div className="avatar">{p.name.slice(0,2).toUpperCase()}</div><b>{p.name}</b><button className="dangerIcon" onClick={() => remove(p.id)}><Trash2 size={17}/></button></div>)}</div></section></>
}

function YeniTurnuva({ players, onBack, onCreate }) {
  const [name, setName] = useState('')
  const [selected, setSelected] = useState([])
  const toggle = id => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id])
  return <><Topbar title="Yeni Turnuva" back={onBack}/><section className="content narrow"><label>Turnuva adı</label><input className="wideInput" value={name} onChange={e => setName(e.target.value)} placeholder="Örn: Haftalık Lig"/><div className="sectionTitle"><b>Katılımcılar</b><span>{selected.length} seçili</span></div><div className="selectList">{players.map(p => <button key={p.id} className={selected.includes(p.id) ? 'selected' : ''} onClick={() => toggle(p.id)}><div className="avatar small">{p.name.slice(0,2).toUpperCase()}</div><b>{p.name}</b><span className="check">{selected.includes(p.id) && <Check size={15}/>}</span></button>)}</div><button className="primary bottomCreate" disabled={!name.trim() || selected.length < 2} onClick={() => onCreate(name, selected)}>Turnuvayı Oluştur</button></section></>
}

function Ayarlar({ settings, save }) {
  const [draft, setDraft] = useState(settings)
  return <><Topbar title="Puanlama Ayarları"/><section className="content narrow"><div className="settingsCard"><label>Galibiyet puanı<input type="number" value={draft.win} onChange={e => setDraft({...draft, win: Number(e.target.value)})}/></label><label>Beraberlik puanı<input type="number" value={draft.draw} onChange={e => setDraft({...draft, draw: Number(e.target.value)})}/></label><label>Mağlubiyet puanı<input type="number" value={draft.loss} onChange={e => setDraft({...draft, loss: Number(e.target.value)})}/></label><button className="primary" onClick={() => save(draft)}><Check size={18}/>Kaydet</button></div></section></>
}

function Detay({ tournament, standings, playerName, onBack, updateScore }) {
  const [tab, setTab] = useState('fikstur')
  return <><Topbar title={tournament.name} back={onBack}/><nav className="tabs"><button className={tab === 'fikstur' ? 'active' : ''} onClick={() => setTab('fikstur')}><CalendarDays size={17}/>Fikstür</button><button className={tab === 'puan' ? 'active' : ''} onClick={() => setTab('puan')}><Trophy size={17}/>Puan Durumu</button></nav><section className="content">{tab === 'fikstur' ? <div className="rounds">{tournament.rounds.map(round => <div className="round" key={round.id}><h3>{round.name}</h3>{round.matches.map(m => <div className="match" key={m.id}><b>{playerName(m.home)}</b><div className="scoreBox"><input inputMode="numeric" value={m.homeScore} onChange={e => updateScore(round.id, m.id, 'homeScore', e.target.value)} placeholder="–"/><span>:</span><input inputMode="numeric" value={m.awayScore} onChange={e => updateScore(round.id, m.id, 'awayScore', e.target.value)} placeholder="–"/></div><b>{playerName(m.away)}</b></div>)}</div>)}</div> : <div className="tableWrap"><table><thead><tr><th>#</th><th>Takım / Kişi</th><th>O</th><th>G</th><th>B</th><th>M</th><th>AG</th><th>YG</th><th>AV</th><th>P</th></tr></thead><tbody>{standings.map((r,i) => <tr key={r.id}><td>{i+1}</td><td><b>{playerName(r.id)}</b></td><td>{r.played}</td><td>{r.win}</td><td>{r.draw}</td><td>{r.loss}</td><td>{r.gf}</td><td>{r.ga}</td><td>{r.gd}</td><td><strong>{r.points}</strong></td></tr>)}</tbody></table></div>}</section></>
}
