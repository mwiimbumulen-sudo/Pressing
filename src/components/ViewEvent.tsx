"use client";
import { useEffect } from "react";
import { trackEvent } from "./AppProvider";

export default function ViewEvent({ releaseId }: { releaseId: string }) {
  useEffect(() => { trackEvent("view", releaseId); }, [releaseId]);
  return null;
}
