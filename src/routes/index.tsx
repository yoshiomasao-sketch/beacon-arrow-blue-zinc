import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PortfolioScreen } from "@/components/portfolio/portfolio-screen";
import { markAppReady } from "@/lib/chunk-reload";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  useEffect(() => {
    markAppReady();
  }, []);
  return <PortfolioScreen />;
}
