"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** `/?guided=1` redirects to the dedicated /demo route. */
export function GuidedRedirect() {
  const router = useRouter();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("guided") === "1") {
      router.replace("/demo");
    }
  }, [router]);

  return null;
}
