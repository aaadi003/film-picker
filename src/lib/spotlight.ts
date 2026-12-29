import type { Movie } from "./types";

// A small editorial selection, available before the discovery API responds.
// Artwork, trailer IDs and rating snapshots are from TMDB. Blurbs are our own.
export type Feature = Pick<Movie, "id" | "title" | "releaseDate" | "rating" | "genreIds" | "posterPath"> & {
  backdrop: string;
  runtime: number;
  trailer: string;
  blurb: string;
};

export const features: Feature[] = [
  {
    id: 693134, title: "Dune: Part Two", releaseDate: "2024-02-27", runtime: 167, rating: 8.1, genreIds: [878, 12],
    backdrop: "/24Ov8wnusgnzXwjV1eDm0Lzo5da.jpg", posterPath: "/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg", trailer: "U2Qp5pL3ovA",
    blurb: "Paul Atreides joins Chani and the Fremen on a path of revenge across the deserts of Arrakis.",
  },
  {
    id: 313369, title: "La La Land", releaseDate: "2016-11-29", runtime: 129, rating: 7.9, genreIds: [10749, 18, 10402],
    backdrop: "/nlPCdZlHtRNcF6C9hzUH4ebmV1w.jpg", posterPath: "/uDO8zWDhfWwoFdKS4fzkUJt0Rf0.jpg", trailer: "Zfy4rGzZDes",
    blurb: "A jazz pianist and an aspiring actor keep crossing paths in Los Angeles. Each has a dream that could take them elsewhere.",
  },
  {
    id: 496243, title: "Parasite", releaseDate: "2019-05-30", runtime: 133, rating: 8.5, genreIds: [35, 53, 18],
    backdrop: "/hiKmpZMGZsrkA3cdce8a7Dpos1j.jpg", posterPath: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg", trailer: "bM9QabAojCg",
    blurb: "A tutoring job gives the struggling Kim family a foothold in a wealthy household. One small lie leads to another.",
  },
  {
    id: 244786, title: "Whiplash", releaseDate: "2014-10-10", runtime: 107, rating: 8.4, genreIds: [18, 10402],
    backdrop: "/fRGxZuo7jJUWQsVg9PREb98Aclp.jpg", posterPath: "/7fn624j5lj3xTme2SgiLCeuedmO.jpg", trailer: "Q7kZy3T6vRM",
    blurb: "An ambitious drummer earns a seat in an elite jazz ensemble. His conductor pushes him to the edge, one rehearsal at a time.",
  },
  {
    id: 129, title: "Spirited Away", releaseDate: "2001-07-20", runtime: 125, rating: 8.5, genreIds: [16, 14, 10751],
    backdrop: "/mSDsSDwaP3E7dEfUPWy4J0djt4O.jpg", posterPath: "/jUo8cNmU400WtZiJss45HNXlQ2e.jpg", trailer: "GAp2_0JJskk",
    blurb: "Lost in a world of spirits, Chihiro takes a job in a bustling bathhouse to find a way home for her family.",
  },
];

export const moodPicks = [
  { label: "Feel good", prompt: "Feel-good films", image: "/u7kuUaySqXBVAtqEl9vkTkAzHV9.jpg" },
  { label: "Exams are over", prompt: "Exams are over", image: "/ysChlwbKSeTrvqPZhbFYvN28pcy.jpg" },
  { label: "Watching with parents", prompt: "Watching with parents", image: "/bkGgYyFsgCfEwMDhpJuLFsFVMGw.jpg" },
  { label: "Mind-bending", prompt: "Mind-bending movies", image: "/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg" },
  { label: "Romantic", prompt: "Romantic movies", image: "/nlPCdZlHtRNcF6C9hzUH4ebmV1w.jpg" },
  { label: "Adrenaline", prompt: "High-energy action", image: "/2vq5GTJOahE03mNYZGxIynlHcWr.jpg" },
  { label: "Late night", prompt: "Atmospheric late-night thrillers", image: "/c6OLXfKAk5BKeR6broC8pYiCquX.jpg" },
  { label: "Family time", prompt: "Family movie night", image: "/mSDsSDwaP3E7dEfUPWy4J0djt4O.jpg" },
];
