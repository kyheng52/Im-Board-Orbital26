import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/Home.tsx"),
  route("lobby/:roomId", "routes/Lobby.tsx"),
  route("game/:roomId", "routes/Game.tsx"),
] satisfies RouteConfig;
