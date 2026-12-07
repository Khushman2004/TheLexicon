import express from "express";
import { createPublishingRoutes } from "./routes/publishingRoutes.js";
import { HttpError } from "./utils/httpError.js";
import { cors } from "../../LibraryService/src/middleware/cors.js";

export function createApp(authentication, publishing) {
  const app = express();
  app.use(cors);
  app.get("/health", (_request, response) => response.json({ service: "publishing", status: "ok" }));
  app.post("/webhooks/stripe", express.raw({ type: "application/json" }), async (request, response) => {
    try {
      response.json(await publishing.handleWebhook(request.body, request.headers["stripe-signature"]));
    } catch (error) {
      if (error instanceof HttpError) return response.status(error.status).json({ error: error.message });
      console.error("Stripe webhook processing failed:", error);
      return response.status(500).json({ error: "Webhook processing failed." });
    }
  });
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/publishing", createPublishingRoutes(authentication, publishing));
  app.use((_request, _response, next) => next(new HttpError(404, "Endpoint not found.")));
  app.use((error, request, response, _next) => {
    if (error instanceof HttpError) return response.status(error.status).json({ error: error.message });
    if (error instanceof SyntaxError && "body" in error) {
      return response.status(400).json({ error: "Request body must be valid JSON." });
    }
    if (error.type === "entity.too.large") {
      return response.status(413).json({ error: "Request body is too large." });
    }
    console.error(`Publishing service request failed [${request.method} ${request.originalUrl}]:`, error);
    return response.status(500).json({ error: "Internal server error." });
  });
  return app;
}
