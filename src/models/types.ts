export interface Team {
  id: number;
  name: string;
  logo: string;
}

export interface Player {
  id: number;
  name: string;
  age: number;
  position: string;
}

export interface Match {
  id: number;
  TeamOne: Team;
  TeamTwo: Team;
  date: string;
  status: 'scheduled' | 'live' | 'finished';
  winner?: Team;
}