"use client";

import { useEffect } from "react";

export function ConfirmedBroadcast() {
  useEffect(() => {
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      const channel = new BroadcastChannel("stocklib-auth");
      channel.postMessage("EMAIL_CONFIRMED");
      channel.close();
    }
  }, []);

  return null;
}