import type { Metadata } from "next";
import LeaderboardView from "./LeaderboardView";

export const metadata: Metadata = { title: "Leaderboard · Touge HTML" };

export default function LeaderboardPage() {
  return <LeaderboardView />;
}
