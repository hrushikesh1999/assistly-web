const demoRoute =
  /^\/(?:demo|chat|business|overview|services|providers|availability|appointments|customers|conversations|leads|knowledge)(?:\/|$)/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/demo-api/"))
      return env.ASSETS.fetch(request);

    const path = url.pathname.slice("/demo-api".length);
    if (!demoRoute.test(path) || /%|\\/.test(path))
      return new Response("Not found", { status: 404 });

    const destination = new URL(env.DEMO_API_ORIGIN);
    destination.pathname = path;
    destination.search = url.search;
    const headers = new Headers();
    for (const name of ["Accept", "Content-Type", "Origin"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const cookie = request.headers
      .get("Cookie")
      ?.split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith("assistly_demo="));
    if (cookie) headers.set("Cookie", cookie);
    const authorization = request.headers.get("Authorization");
    if (authorization && path.startsWith("/chat/"))
      headers.set("Authorization", authorization);

    const upstream = await fetch(destination, {
      method: request.method,
      body: request.body,
      headers,
      redirect: "manual",
      cache: "no-store",
    });
    const response = new Response(upstream.body, upstream);
    response.headers.set("Cache-Control", "no-store");
    return response;
  },
};
