export default {
  fetch(request, env) {
    if (new URL(request.url).hostname !== "apagoumesmo.pages.dev") {
      return new Response("Use https://apagoumesmo.pages.dev/", { status: 404 });
    }
    return env.APP.fetch(request);
  }
};
