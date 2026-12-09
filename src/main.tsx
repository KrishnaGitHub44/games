import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { getCurrentAccount, signOut, startGoogleSignIn, type GamesAccount } from "./api/auth";
import {
  getCompetition,
  getCompetitions,
  getCompetitionScorers,
  getCompetitionStandings,
  getPlayerMatches,
  getCompetitionTeams,
  getUpcomingCompetitionMatches,
  type CompetitionMatch,
  type CompetitionSummary,
  type PlayerMatch,
  type Scorer,
  type Season,
  type StandingsResponse,
  type CompetitionTeam,
} from "./api/footballData";
import "./style.css";

const dateLabel = (value?: string) => value
  ? new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(value))
  : "Date TBC";

const competitionKey = (competition: CompetitionSummary) => competition.code || String(competition.id);
const seasonStartYear = (season: Season) => new Date(`${season.startDate}T00:00:00Z`).getUTCFullYear();
const seasonLabel = (season: Season) =>
  `${seasonStartYear(season)} / ${new Date(`${season.endDate}T00:00:00Z`).getUTCFullYear().toString().slice(-2)}`;
const kickoffLabel = (value: string) => new Intl.DateTimeFormat("en", {
  month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
}).format(new Date(value));

function App() {
  const [leagues, setLeagues] = useState<CompetitionSummary[]>([]);
  const [leaguesLoading, setLeaguesLoading] = useState(true);
  const [leaguesError, setLeaguesError] = useState("");
  const [account, setAccount] = useState<GamesAccount | null>(null);
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountError, setAccountError] = useState("");
  const [selectedLeagueKey, setSelectedLeagueKey] = useState("");
  const [leagueDetail, setLeagueDetail] = useState<CompetitionSummary | null>(null);
  const [leagueDetailKey, setLeagueDetailKey] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);
  const [seasonId, setSeasonId] = useState<number>();
  const [scorers, setScorers] = useState<Scorer[]>([]);
  const [standings, setStandings] = useState<StandingsResponse | null>(null);
  const [honorsLoading, setHonorsLoading] = useState(false);
  const [dataError, setDataError] = useState("");
  const [selectedPlayerId, setSelectedPlayerId] = useState<number>();
  const [playerMatches, setPlayerMatches] = useState<PlayerMatch[] | null>(null);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [playerError, setPlayerError] = useState("");
  const [leagueTeams, setLeagueTeams] = useState<CompetitionTeam[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamsError, setTeamsError] = useState("");
  const [upcomingMatches, setUpcomingMatches] = useState<CompetitionMatch[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [matchesError, setMatchesError] = useState("");

  useEffect(() => {
    let active = true;
    getCompetitions()
      .then((items) => {
        const leagueItems = items
          .filter((item) => item.type?.toUpperCase() === "LEAGUE")
          .sort((left, right) => left.name.localeCompare(right.name));
        if (!active) return;
        setLeagues(leagueItems);
        setSelectedLeagueKey((current) => current || (leagueItems[0] ? competitionKey(leagueItems[0]) : ""));
      })
      .catch((reason: unknown) => {
        if (active) setLeaguesError(reason instanceof Error ? reason.message : "Unable to load football leagues.");
      })
      .finally(() => { if (active) setLeaguesLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getCurrentAccount()
      .then((result) => { if (active) setAccount(result); })
      .catch(() => { if (active) setAccount(null); })
      .finally(() => { if (active) setAccountLoading(false); });
    return () => { active = false; };
  }, []);

  const selectedLeague = leagues.find((league) => competitionKey(league) === selectedLeagueKey);

  useEffect(() => {
    if (!account || !selectedLeague) {
      setLeagueTeams([]);
      setUpcomingMatches([]);
      setTeamsLoading(false);
      setMatchesLoading(false);
      return;
    }
    let active = true;
    setLeagueTeams([]);
    setUpcomingMatches([]);
    setTeamsLoading(true);
    setMatchesLoading(true);
    setTeamsError("");
    setMatchesError("");

    Promise.allSettled([
      getCompetitionTeams(competitionKey(selectedLeague)),
      getUpcomingCompetitionMatches(competitionKey(selectedLeague)),
    ]).then(([teamsResult, matchesResult]) => {
      if (!active) return;
      if (teamsResult.status === "fulfilled") setLeagueTeams(teamsResult.value);
      else {
        setLeagueTeams([]);
        setTeamsError(teamsResult.reason instanceof Error ? teamsResult.reason.message : "Unable to load league teams.");
      }
      if (matchesResult.status === "fulfilled") setUpcomingMatches(matchesResult.value);
      else {
        setUpcomingMatches([]);
        setMatchesError(matchesResult.reason instanceof Error ? matchesResult.reason.message : "Unable to load upcoming matches.");
      }
    }).finally(() => {
      if (active) {
        setTeamsLoading(false);
        setMatchesLoading(false);
      }
    });
    return () => { active = false; };
  }, [account?.user.id, selectedLeagueKey, leagues.length]);

  useEffect(() => {
    if (!selectedLeague) return;
    let active = true;
    setDetailLoading(true);
    setLeagueDetail(null);
    setLeagueDetailKey("");
    setSeasonId(undefined);
    setScorers([]);
    setStandings(null);
    setPlayerMatches(null);
    setSelectedPlayerId(undefined);
    setDataError("");

    getCompetition(competitionKey(selectedLeague))
      .then((detail) => {
        if (!active) return;
        setLeagueDetail(detail);
        setLeagueDetailKey(competitionKey(selectedLeague));
        const seasons = [...(detail.seasons ?? (detail.currentSeason ? [detail.currentSeason] : []))]
          .sort((a, b) => b.id - a.id)
          .slice(0, 5);
        setSeasonId(detail.currentSeason?.id ?? seasons[0]?.id);
      })
      .catch((reason: unknown) => {
        if (active) setDataError(reason instanceof Error ? reason.message : "Unable to load league seasons.");
      })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [selectedLeagueKey, leagues.length]);

  const activeLeagueDetail = leagueDetailKey === selectedLeagueKey ? leagueDetail : null;
  const seasons = [...(activeLeagueDetail?.seasons ?? (activeLeagueDetail?.currentSeason ? [activeLeagueDetail.currentSeason] : []))]
    .sort((a, b) => b.id - a.id)
    .slice(0, 5);
  const selectedSeason = seasons.find((season) => season.id === seasonId)
    ?? activeLeagueDetail?.currentSeason
    ?? seasons[0];

  useEffect(() => {
    if (!account || !selectedLeague || !selectedSeason) {
      setScorers([]);
      setStandings(null);
      return;
    }
    let active = true;
    setHonorsLoading(true);
    setDataError("");
    setPlayerMatches(null);
    setPlayerError("");

    Promise.allSettled([
      getCompetitionScorers(competitionKey(selectedLeague), seasonStartYear(selectedSeason)),
      getCompetitionStandings(competitionKey(selectedLeague), seasonStartYear(selectedSeason)),
    ])
      .then(([scorerResult, standingsResult]) => {
        if (!active) return;
        const scorerItems = scorerResult.status === "fulfilled" ? scorerResult.value.scorers : [];
        setScorers(scorerItems);
        setStandings(standingsResult.status === "fulfilled" ? standingsResult.value : null);
        setSelectedPlayerId((current) => scorerItems.some((item) => item.player.id === current)
          ? current
          : scorerItems[0]?.player.id);
        const failedResult = scorerResult.status === "rejected" ? scorerResult : standingsResult.status === "rejected" ? standingsResult : null;
        if (failedResult) {
          setDataError(failedResult.reason instanceof Error
            ? failedResult.reason.message
            : "Some season data could not be loaded.");
        }
      })
      .finally(() => { if (active) setHonorsLoading(false); });
    return () => { active = false; };
  }, [account?.user.id, selectedLeagueKey, selectedSeason?.id]);

  const selectedScorer = scorers.find((item) => item.player.id === selectedPlayerId);
  const overallTable = standings?.standings.find((table) => table.type === "TOTAL")?.table
    ?? standings?.standings[0]?.table;
  const winner = selectedSeason?.winner ?? overallTable?.[0]?.team;
  const topScorer = scorers[0];

  const handleSignOut = async () => {
    try {
      await signOut();
      setAccount(null);
      setScorers([]);
      setStandings(null);
      setPlayerMatches(null);
    } catch (reason) {
      setAccountError(reason instanceof Error ? reason.message : "Unable to sign out.");
    }
  };

  const handleViewPlayer = async () => {
    if (!selectedScorer || !selectedLeague || !selectedSeason) return;
    setPlayerLoading(true);
    setPlayerError("");
    setPlayerMatches(null);
    try {
      const matches = await getPlayerMatches(selectedScorer.player.id, competitionKey(selectedLeague), selectedSeason);
      setPlayerMatches(matches);
    } catch (reason) {
      setPlayerError(reason instanceof Error ? reason.message : "Unable to load player match history.");
    } finally {
      setPlayerLoading(false);
    }
  };

  return (
    <main className="app-shell">
      <div className="page-wrap">
        <header className="topbar">
          <a className="brand" href="#top" aria-label="Touchline home">
            <span className="brand-mark">T</span>
            <span>TOUCHLINE<span className="brand-dot">.</span></span>
          </a>
          <div className="account-area">
            {account ? (
              <>
                <span className="member-tag">{account.membership.label}</span>
                {account.user.picture && <img className="avatar" src={account.user.picture} alt="" />}
                <span className="account-name">{account.user.name}</span>
                <button className="button button-quiet" type="button" onClick={handleSignOut}>Sign out</button>
              </>
            ) : (
              <button className="button button-dark" type="button" disabled={accountLoading} onClick={startGoogleSignIn}>
                {accountLoading ? "Checking account..." : "Sign in with Google"}
              </button>
            )}
          </div>
        </header>

        <section className="intro" id="top">
          <div>
            <p className="eyebrow">The season</p>
            <h1>Football, <em>by the numbers.</em></h1>
            <p className="intro-copy">Follow the leagues, the players.</p>
          </div>
          <div className="season-stamp">2025 <span>/</span> 26</div>
        </section>

        {(accountError || dataError) && <p className="notice" role="alert">{accountError || dataError}</p>}

        <section className="league-section" aria-labelledby="league-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Competition index</p>
              <h2 id="league-heading">Football leagues</h2>
            </div>
            <span className="count-label">{leaguesLoading ? "Loading..." : `${leagues.length} available`}</span>
          </div>
          {leaguesError ? (
            <p className="notice" role="alert">{leaguesError}</p>
          ) : leaguesLoading ? (
            <p className="empty-state">Loading leagues from the football data service...</p>
          ) : leagues.length === 0 ? (
            <p className="empty-state">No leagues are available from the backend.</p>
          ) : (
            <div className="league-grid">
              {leagues.map((league) => (
                <button
                  className={`league-row${competitionKey(league) === selectedLeagueKey ? " is-selected" : ""}`}
                  type="button"
                  key={league.id}
                  onClick={() => setSelectedLeagueKey(competitionKey(league))}
                  aria-pressed={competitionKey(league) === selectedLeagueKey}
                >
                  <span className="league-identity">
                    {league.emblem
                      ? <img className="league-emblem" src={league.emblem} alt="" />
                      : <span className="league-emblem emblem-fallback">{league.code?.slice(0, 3) ?? "FC"}</span>}
                    <span><strong>{league.name}</strong><small>{league.area?.name ?? "International"}</small></span>
                  </span>
                  <span className="league-code">{league.code ?? "LEAGUE"}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {account && selectedLeague && (
          <section className="member-dashboard" aria-label="Member season dashboard">
            <div className="section-heading dashboard-heading">
              <div>
                <p className="eyebrow">Member dashboard</p>
                <h2>{selectedLeague.name}</h2>
              </div>
              <label className="select-control">
                <span>Season</span>
                <select
                  value={selectedSeason?.id ?? ""}
                  onChange={(event) => setSeasonId(Number(event.target.value))}
                  disabled={detailLoading || seasons.length === 0}
                >
                  {seasons.map((season) => (
                    <option key={season.id} value={season.id}>
                        {seasonLabel(season)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="league-data-grid">
              <section className="league-data-panel" aria-labelledby="teams-heading">
                <div className="league-data-heading">
                  <div><p className="eyebrow">Competition roster</p><h3 id="teams-heading">Teams</h3></div>
                  {!teamsLoading && !teamsError && <span className="count-label">{leagueTeams.length} teams</span>}
                </div>
                {teamsError ? (
                  <p className="notice" role="alert">{teamsError}</p>
                ) : teamsLoading ? (
                  <p className="empty-state">Loading teams...</p>
                ) : leagueTeams.length === 0 ? (
                  <p className="empty-state">No teams were returned for this league.</p>
                ) : (
                  <div className="team-list">
                    {leagueTeams.map((team) => (
                      <div className="team-item" key={team.id}>
                        {team.crest
                          ? <img src={team.crest} alt="" loading="lazy" />
                          : <span className="team-fallback">{team.tla ?? team.name.slice(0, 2).toUpperCase()}</span>}
                        <span>{team.shortName ?? team.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="league-data-panel" aria-labelledby="upcoming-heading">
                <div className="league-data-heading">
                  <div><p className="eyebrow">Next fixtures</p><h3 id="upcoming-heading">Upcoming matches</h3></div>
                  {!matchesLoading && !matchesError && <span className="count-label">{upcomingMatches.length} scheduled</span>}
                </div>
                {matchesError ? (
                  <p className="notice" role="alert">{matchesError}</p>
                ) : matchesLoading ? (
                  <p className="empty-state">Loading upcoming matches...</p>
                ) : upcomingMatches.length === 0 ? (
                  <p className="empty-state">No upcoming matches are currently scheduled.</p>
                ) : (
                  <div className="fixture-list">
                    {upcomingMatches.map((match) => (
                      <article className="fixture-item" key={match.id}>
                        <time>{kickoffLabel(match.utcDate)}</time>
                        <div className="fixture-teams">
                          <span>{match.homeTeam.shortName ?? match.homeTeam.name}</span>
                          <b>v</b>
                          <span>{match.awayTeam.shortName ?? match.awayTeam.name}</span>
                        </div>
                        <span className="fixture-round">{match.matchday ? `MD ${match.matchday}` : "FIXTURE"}</span>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {detailLoading ? (
              <p className="empty-state">Loading league seasons...</p>
            ) : seasons.length === 0 ? (
              <p className="empty-state">No season history is available for this league.</p>
            ) : (
              <>
                <div className="honors-grid">
                  <article className="honor-panel champion-panel">
                    <span className="panel-kicker">SEASON CHAMPION</span>
                    {winner ? (
                      <div className="honor-content">
                        {winner.crest && <img className="team-crest" src={winner.crest} alt="" />}
                        <div><h3>{winner.name}</h3><p>{selectedSeason ? `${seasonLabel(selectedSeason)} season winner` : "Season winner"}</p></div>
                      </div>
                    ) : (
                      <div><h3>Not decided yet</h3><p>The winner is not recorded for this season.</p></div>
                    )}
                  </article>
                  <article className="honor-panel scorer-panel">
                    <span className="panel-kicker">LEADING SCORER</span>
                    {topScorer ? (
                      <div className="honor-content">
                        <span className="goal-mark">{topScorer.goals}</span>
                        <div><h3>{topScorer.player.name}</h3><p>{topScorer.team.name} · {topScorer.goals} goals</p></div>
                      </div>
                    ) : (
                      <div><h3>{honorsLoading ? "Loading scorers..." : "No scorer data"}</h3><p>Scoring data is not available for this season.</p></div>
                    )}
                  </article>
                </div>

                <section className="player-explorer" aria-labelledby="player-heading">
                  <div className="explorer-heading">
                    <div><p className="eyebrow">Player records</p><h2 id="player-heading">Explore a player</h2></div>
                    <p className="explainer">Choose a player and load their appearances and season totals.</p>
                  </div>
                  <div className="player-controls">
                    <label className="select-control player-select">
                      <span>Top scorers in {selectedSeason ? seasonLabel(selectedSeason) : "selected season"}</span>
                      <select
                        value={selectedPlayerId ?? ""}
                        onChange={(event) => {
                          setSelectedPlayerId(Number(event.target.value));
                          setPlayerMatches(null);
                        }}
                        disabled={honorsLoading || scorers.length === 0}
                      >
                        {scorers.map((scorer) => (
                          <option key={scorer.player.id} value={scorer.player.id}>
                            {scorer.player.name} · {scorer.team.name} · {scorer.goals} goals
                          </option>
                        ))}
                      </select>
                    </label>
                    <button className="button button-accent" type="button" onClick={handleViewPlayer} disabled={!selectedScorer || playerLoading}>
                      {playerLoading ? "Loading player..." : "View season"}
                    </button>
                  </div>

                  {playerError && <p className="notice" role="alert">{playerError}</p>}
                  {selectedScorer && playerMatches && (
                    <div className="player-result">
                      <div className="player-summary">
                        <div>
                          <span className="panel-kicker">{selectedScorer.player.position ?? "PLAYER"} · {selectedScorer.team.name}</span>
                          <h3>{selectedScorer.player.name}</h3>
                        </div>
                        <div className="player-stats">
                          <div><strong>{playerMatches.length}</strong><span>Matches</span></div>
                          <div><strong>{selectedScorer.goals}</strong><span>Goals</span></div>
                          <div><strong>{selectedScorer.assists ?? "-"}</strong><span>Assists</span></div>
                          <div><strong>{selectedScorer.penalties ?? "-"}</strong><span>Penalties</span></div>
                        </div>
                      </div>
                      <div className="match-list-heading"><h4>Season matches</h4><span>{playerMatches.length} listed</span></div>
                      {playerMatches.length === 0 ? (
                        <p className="empty-state compact">No matches were returned for this player in this league and season.</p>
                      ) : (
                        <div className="match-list">
                          {playerMatches.map((match) => (
                            <article className="match-row" key={match.id}>
                              <time>{dateLabel(match.utcDate)}</time>
                              <span className="match-teams">{match.homeTeam.name}<b>v</b>{match.awayTeam.name}</span>
                              <strong className="match-score">
                                {match.score?.fullTime?.home ?? "-"} : {match.score?.fullTime?.away ?? "-"}
                              </strong>
                              <span className="match-status">{match.status.split("_").join(" ")}</span>
                            </article>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              </>
            )}
          </section>
        )}

        {!account && !accountLoading && (
          <p className="member-prompt">Sign in to explore player seasons, match appearances, league winners, and top scorers.</p>
        )}
        <footer className="page-footer"><span>GAME APP.... / FOOTBALL DATA</span><span>League and player data supplied by football-data.org</span></footer>
      </div>
    </main>
  );
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
