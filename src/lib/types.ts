export interface Movie {
  id: number;
  title: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  rating: number;
  voteCount: number;
  popularity: number;
  genreIds: number[];
  language: string;
  adult: boolean;
  runtime?: number | null;
}

export interface Recommendation extends Movie {
  /** Facts checked against TMDB data. */
  reasons: string[];
  /** Optional model-written sentence, shown separately from verified reasons. */
  aiNote?: string;
  /** Internal ranking score (0-1). Not a rating. */
  score: number;
}

export interface Person { id: number; name: string; role: string; profilePath: string | null }
export interface Provider { id: number; name: string; logoPath: string | null }

export interface MovieDetails extends Movie {
  tagline: string;
  runtime: number | null;
  genres: { id: number; name: string }[];
  cast: Person[];
  directors: string[];
  companies: string[];
  countries: string[];
  status: string;
  budget: number;
  revenue: number;
  trailerKey: string | null;
  similar: Movie[];
  recommended: Movie[];
  providers: { link: string | null; stream: Provider[]; rent: Provider[]; buy: Provider[] };
  region: string;
}

/** The subset of a movie that is stored in a watchlist, ratings and so on. */
export interface SavedMovie {
  id: number;
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
  rating: number;
  genreIds: number[];
  addedAt: string;
}
