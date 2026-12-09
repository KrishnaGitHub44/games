import { backendRequest } from "./backend";

const CACHE_DURATION_MS = 5 * 60 * 1000;
const requestCache = new Map<string, { expiresAt: number; promise: Promise<unknown> }>();

function cachedRequest<T>(key: string, load: () => Promise<T>): Promise<T> {
  const cached = requestCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.promise as Promise<T>;

  const promise = load();
  requestCache.set(key, { expiresAt: Date.now() + CACHE_DURATION_MS, promise });
  promise.catch(() => {
    if (requestCache.get(key)?.promise === promise) requestCache.delete(key);
  });
  return promise;
}

export interface CompetitionSummary {
  id: number;
  name: string;
  code?: string | null;
  type?: string;
  emblem?: string | null;
  area?: { id: number; name: string };
  currentSeason?: Season | null;
  seasons?: Season[];
}

export interface Season {
  id: number;
  startDate: string;
  endDate: string;
  winner?: { name: string; crest?: string | null } | null;
}

export interface FootballDataPlayer {
  id: number;
  name: string;
  position?: string | null;
}

export interface CompetitionTeam {
  id: number;
  name: string;
  shortName?: string | null;
  tla?: string | null;
  crest?: string | null;
}

export interface Scorer {
  player: FootballDataPlayer;
  team: { name: string };
  goals: number;
  assists?: number;
  penalties?: number;
}

export interface ScorersResponse {
  scorers: Scorer[];
}

export interface ResourceCollection<T> {
  items: T[];
}

export interface StandingsResponse {
  standings: Array<{
    type: string;
    table: Array<{
      team: { name: string; crest?: string | null };
    }>;
  }>;
}

export interface PlayerMatch {
  id: number;
  utcDate: string;
  status: string;
  homeTeam: { name: string };
  awayTeam: { name: string };
  score?: { fullTime?: { home?: number | null; away?: number | null } };
}

export interface CompetitionMatch {
  id: number;
  utcDate: string;
  status: string;
  matchday?: number | null;
  homeTeam: CompetitionTeam;
  awayTeam: CompetitionTeam;
  score?: { fullTime?: { home?: number | null; away?: number | null } };
}

export async function getCompetitions(): Promise<CompetitionSummary[]> {
  return cachedRequest("competitions", async () => {
    const data = await backendRequest<ResourceCollection<CompetitionSummary>>("competitions");
    return data.items;
  });
}

export function getCompetition(id: string | number): Promise<CompetitionSummary> {
  const key = String(id);
  return cachedRequest(`competition:${key}`, () =>
    backendRequest<CompetitionSummary>(`competitions/${encodeURIComponent(key)}`)
  );
}

export function getCompetitionScorers(competition: string | number, season: number): Promise<ScorersResponse> {
  const key = `scorers:${competition}:${season}`;
  return cachedRequest(key, () =>
    backendRequest<ScorersResponse>(
      `competitions/${encodeURIComponent(String(competition))}/scorers`,
      { query: { season, limit: 20 } }
    )
  );
}

export function getCompetitionStandings(competition: string | number, season: number): Promise<StandingsResponse> {
  const key = `standings:${competition}:${season}`;
  return cachedRequest(key, () =>
    backendRequest<StandingsResponse>(
      `competitions/${encodeURIComponent(String(competition))}/standings`,
      { query: { season } }
    )
  );
}

export function getCompetitionTeams(competition: string | number): Promise<CompetitionTeam[]> {
  const key = `teams:${competition}`;
  return cachedRequest(key, async () => {
    const data = await backendRequest<ResourceCollection<CompetitionTeam>>(
      `competitions/${encodeURIComponent(String(competition))}/teams`
    );
    return data.items;
  });
}

export function getUpcomingCompetitionMatches(competition: string | number): Promise<CompetitionMatch[]> {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const endDate = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const key = `upcoming-matches:${competition}:${today}:${endDate}`;
  return cachedRequest(key, async () => {
    const data = await backendRequest<ResourceCollection<CompetitionMatch>>(
      `competitions/${encodeURIComponent(String(competition))}/matches`,
      { query: { dateFrom: today, dateTo: endDate } }
    );
    const requestTime = now.getTime();
    return data.items
      .filter((match) =>
        new Date(match.utcDate).getTime() >= requestTime
        && (match.status === "TIMED" || match.status === "SCHEDULED")
      )
      .sort((left, right) => left.utcDate.localeCompare(right.utcDate))
      .slice(0, 10);
  });
}

export async function getPlayerMatches(
  playerId: number,
  competitionId: string | number,
  season: Season
): Promise<PlayerMatch[]> {
  const data = await backendRequest<ResourceCollection<PlayerMatch>>(
    `persons/${playerId}/matches`,
    {
      query: {
        competitions: competitionId,
        dateFrom: season.startDate,
        dateTo: season.endDate,
        limit: 100,
      },
    }
  );
  return data.items;
}