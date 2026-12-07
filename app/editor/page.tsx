import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TrackEditor from "./TrackEditor";

export const metadata: Metadata = { title: "Track editor · Touge HTML" };

/** A developer tool: not part of the released game. */
export default function EditorPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <TrackEditor />;
}
