import { createFileRoute } from "@tanstack/react-router";
import { BrailleApp } from "@/components/braille/BrailleApp";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <BrailleApp />;
}
