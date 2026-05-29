import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  route("login", "routes/login.tsx"),
  route("signup", "routes/signup.tsx"),
  route("setup-username", "routes/setup-username.tsx"),
  index("routes/Home.tsx"),
  route("lobby/:roomId", "routes/Lobby.tsx"),
  route("game/:roomId", "routes/Game.tsx"),
] satisfies RouteConfig;
