import { createFileRoute } from "@tanstack/react-router";
import { BunnyGame } from "../game/BunnyGame";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bunny's Little World — A cozy pixel adventure" },
      {
        name: "description",
        content:
          "A little bunny. A big adventure. Hop into a charming pixel-art forest, find treasures, and solve a woodland puzzle.",
      },
      { property: "og:title", content: "Bunny's Little World" },
      {
        property: "og:description",
        content: "Your next little escape: a playable, cozy woodland puzzle adventure.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// IMPORTANT: Replace this placeholder. See ./README.md for routing conventions.
function Index() {
  return <BunnyGame />;
}
