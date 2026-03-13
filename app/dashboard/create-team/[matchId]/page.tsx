"use client"

import { useState, useEffect, use } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { matchStore, playerStore, teamStore, type Match, type Player } from "@/lib/db"
import { ArrowLeft, Info, ChevronRight } from "lucide-react"

const ROLE_LIMITS: Record<string, { min: number; max: number; label: string }> = {
  "wicket-keeper": { min: 1, max: 4, label: "WK" },
  batsman: { min: 1, max: 6, label: "BAT" },
  "all-rounder": { min: 1, max: 4, label: "AR" },
  bowler: { min: 1, max: 6, label: "BOWL" },
  goalkeeper: { min: 1, max: 1, label: "GK" },
  defender: { min: 2, max: 5, label: "DEF" },
  midfielder: { min: 2, max: 5, label: "MID" },
  forward: { min: 1, max: 4, label: "FWD" },
}

const ROLE_SHORT: Record<string, string> = {
  "wicket-keeper": "WK", batsman: "BAT", "all-rounder": "AR", bowler: "BOWL",
  goalkeeper: "GK", defender: "DEF", midfielder: "MID", forward: "FWD",
}

export default function CreateTeamPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = use(params)
  const router = useRouter()
  const { user } = useAuth()
  const [match, setMatch] = useState<Match | null>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [captain, setCaptain] = useState<string>("")
  const [viceCaptain, setViceCaptain] = useState<string>("")
  const [step, setStep] = useState<"select" | "captain">("select")
  const [filterTeam, setFilterTeam] = useState<"all" | string>("all")
  const [filterRole, setFilterRole] = useState<string>("all")
  const [teamName, setTeamName] = useState("My Team 1")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const MAX_PLAYERS = 11
  const MAX_CREDITS = 100
  const MAX_PER_TEAM = 7

  useEffect(() => {
    const m = matchStore.getById(matchId)
    if (!m) { router.replace("/dashboard"); return }
    setMatch(m)
    setPlayers(playerStore.getByMatch(matchId).filter((p) => p.isPlaying))
  }, [matchId, router])

  const creditsUsed = selected.reduce((s, pid) => {
    const p = players.find((pl) => pl.id === pid)
    return s + (p?.credits ?? 0)
  }, 0)

  const teamACount = selected.filter((pid) => {
    const p = players.find((pl) => pl.id === pid)
    return p?.team === match?.teamAShort
  }).length

  const teamBCount = selected.filter((pid) => {
    const p = players.find((pl) => pl.id === pid)
    return p?.team === match?.teamBShort
  }).length

  const togglePlayer = (pid: string) => {
    if (selected.includes(pid)) {
      setSelected(selected.filter((x) => x !== pid))
      if (captain === pid) setCaptain("")
      if (viceCaptain === pid) setViceCaptain("")
    } else {
      if (selected.length >= MAX_PLAYERS) { setError(`Max ${MAX_PLAYERS} players allowed.`); return }
      const p = players.find((pl) => pl.id === pid)!
      if (creditsUsed + p.credits > MAX_CREDITS) { setError("Not enough credits."); return }
      const pTeam = p.team
      const teamCount = selected.filter((id) => players.find((pl) => pl.id === id)?.team === pTeam).length
      if (teamCount >= MAX_PER_TEAM) { setError(`Max ${MAX_PER_TEAM} players from one team.`); return }
      setError("")
      setSelected([...selected, pid])
    }
  }

  const saveTeam = () => {
    if (!user) return
    if (selected.length !== MAX_PLAYERS) { setError("Select exactly 11 players."); return }
    if (!captain) { setError("Select a captain."); return }
    if (!viceCaptain) { setError("Select a vice-captain."); return }
    setSaving(true)
    const allTeams = teamStore.getByUser(user.id)
    teamStore.create({
      userId: user.id,
      matchId,
      teamName,
      players: selected,
      captain,
      viceCaptain,
      totalCredits: creditsUsed,
    })
    setTimeout(() => {
      router.push(`/dashboard/match/${matchId}`)
    }, 500)
  }

  const roles = [...new Set(players.map((p) => p.role))]
  const filtered = players.filter((p) => {
    if (filterTeam !== "all" && p.team !== filterTeam) return false
    if (filterRole !== "all" && p.role !== filterRole) return false
    return true
  })

  if (!match) return null

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-card border-b border-border px-4 py-3">
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => step === "select" ? router.back() : setStep("select")} className="flex items-center gap-1 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" />
            {step === "select" ? "Back" : "Players"}
          </button>
          <span className="text-sm font-bold text-foreground">
            {step === "select" ? "Select Players" : "Choose C & VC"}
          </span>
          {step === "select" ? (
            <button
              onClick={() => { if (selected.length === MAX_PLAYERS) { setStep("captain"); setError("") } else setError(`Select ${MAX_PLAYERS - selected.length} more`) }}
              disabled={selected.length !== MAX_PLAYERS}
              className="text-xs font-bold text-primary disabled:text-muted-foreground flex items-center gap-0.5"
            >
              Next <ChevronRight className="w-3 h-3" />
            </button>
          ) : (
            <button onClick={saveTeam} disabled={saving} className="text-xs font-bold text-primary disabled:text-muted-foreground">
              {saving ? "Saving..." : "Save"}
            </button>
          )}
        </div>

        {/* Stats bar */}
        <div className="flex items-center justify-between bg-secondary rounded-xl px-3 py-2">
          <div className="text-center">
            <div className="text-xs text-muted-foreground">Players</div>
            <div className={`text-sm font-bold ${selected.length === MAX_PLAYERS ? "text-primary" : "text-foreground"}`}>
              {selected.length}/{MAX_PLAYERS}
            </div>
          </div>
          <div className="text-center">
            <div className="text-xs text-muted-foreground">Credits</div>
            <div className={`text-sm font-bold ${creditsUsed > MAX_CREDITS ? "text-destructive" : "text-foreground"}`}>
              {(MAX_CREDITS - creditsUsed).toFixed(1)} left
            </div>
          </div>
          <div className="text-center">
            <div className="text-xs text-muted-foreground">{match.teamAShort}</div>
            <div className="text-sm font-bold text-foreground">{teamACount}</div>
          </div>
          <div className="text-center">
            <div className="text-xs text-muted-foreground">{match.teamBShort}</div>
            <div className="text-sm font-bold text-foreground">{teamBCount}</div>
          </div>
        </div>
        {error && <p className="text-destructive text-xs mt-2 text-center">{error}</p>}
      </div>

      {step === "select" && (
        <>
          {/* Filters */}
          <div className="px-4 py-2 flex gap-2 overflow-x-auto border-b border-border bg-background">
            <button
              onClick={() => setFilterTeam("all")}
              className={`flex-shrink-0 text-xs px-3 py-1 rounded-full font-semibold ${filterTeam === "all" ? "bg-primary text-primary-foreground" : "bg-secondary border border-border text-muted-foreground"}`}
            >All</button>
            {[match.teamAShort, match.teamBShort].map((t) => (
              <button key={t} onClick={() => setFilterTeam(t)}
                className={`flex-shrink-0 text-xs px-3 py-1 rounded-full font-semibold ${filterTeam === t ? "bg-primary text-primary-foreground" : "bg-secondary border border-border text-muted-foreground"}`}>{t}</button>
            ))}
            {roles.map((r) => (
              <button key={r} onClick={() => setFilterRole(filterRole === r ? "all" : r)}
                className={`flex-shrink-0 text-xs px-3 py-1 rounded-full font-semibold ${filterRole === r ? "bg-accent text-accent-foreground" : "bg-secondary border border-border text-muted-foreground"}`}>
                {ROLE_SHORT[r] || r}
              </button>
            ))}
          </div>

          {/* Player list */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 pb-6">
            {filtered.map((p) => {
              const sel = selected.includes(p.id)
              return (
                <button
                  key={p.id}
                  onClick={() => togglePlayer(p.id)}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left ${
                    sel ? "bg-primary/10 border-primary/40" : "bg-card border-border hover:border-border/80"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${sel ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                      {p.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-foreground">{p.name}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-xs text-muted-foreground">{p.team}</span>
                        <span className="text-[10px] bg-secondary text-muted-foreground px-1.5 py-0.5 rounded font-medium">
                          {ROLE_SHORT[p.role] || p.role}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-foreground">{p.credits} Cr</div>
                    <div className="text-[10px] text-muted-foreground">{p.selectionPercentage}% sel.</div>
                  </div>
                </button>
              )
            })}
          </div>
        </>
      )}

      {step === "captain" && (
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          <div className="bg-secondary/50 border border-border rounded-xl p-3 mb-4">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-accent mt-0.5" />
              <p className="text-xs text-muted-foreground">Captain earns <span className="text-accent font-bold">2x</span> points, Vice-Captain earns <span className="text-accent font-bold">1.5x</span> points.</p>
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-xs font-medium text-muted-foreground mb-1">Team Name</label>
            <input
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              className="w-full bg-secondary border border-border rounded-xl px-3 py-2 text-foreground text-sm focus:outline-none focus:border-primary"
            />
          </div>

          {selected.map((pid) => {
            const p = players.find((pl) => pl.id === pid)!
            const isCap = captain === pid
            const isVc = viceCaptain === pid
            return (
              <div key={pid} className={`flex items-center justify-between p-3 rounded-xl border ${isCap || isVc ? "bg-primary/10 border-primary/40" : "bg-card border-border"}`}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-foreground">
                    {p.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-foreground">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{p.team} • {ROLE_SHORT[p.role]}</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => { setCaptain(pid === captain ? "" : pid); if (viceCaptain === pid) setViceCaptain("") }}
                    className={`w-8 h-8 rounded-full text-xs font-black border transition-colors ${isCap ? "bg-accent text-accent-foreground border-accent" : "bg-secondary border-border text-muted-foreground hover:border-accent/50"}`}
                  >C</button>
                  <button
                    onClick={() => { setViceCaptain(pid === viceCaptain ? "" : pid); if (captain === pid) setCaptain("") }}
                    className={`w-8 h-8 rounded-full text-xs font-black border transition-colors ${isVc ? "bg-blue-500 text-white border-blue-500" : "bg-secondary border-border text-muted-foreground hover:border-blue-500/50"}`}
                  >VC</button>
                </div>
              </div>
            )
          })}

          {error && <p className="text-destructive text-xs text-center py-2">{error}</p>}

          <button
            onClick={saveTeam}
            disabled={saving || !captain || !viceCaptain}
            className="w-full bg-primary text-primary-foreground font-bold py-3.5 rounded-xl mt-4 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-primary/90 transition-colors glow-green"
          >
            {saving ? "Saving Team..." : "Save Team"}
          </button>
        </div>
      )}
    </div>
  )
}
