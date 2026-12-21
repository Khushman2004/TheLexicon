import express from "express";
import { createLearningRoutes } from "./routes/learningRoutes.js";
import { HttpError } from "./utils/httpError.js";
import { cors } from "../../LibraryService/src/middleware/cors.js";

export function createApp(authentication, learningService) {
  const app = express();
  app.use(cors);
  app.use(express.json({ limit: "128kb" }));
  app.get("/health", (_request, response) => response.json({
    service: "learning",
    status: "ok",
    coach: process.env.GROQ_API_KEY ? "configured" : "missing_key",
  }));
  app.use("/api/learning", createLearningRoutes(authentication, learningService));
  app.use((_request, _response, next) => next(new HttpError(404, "Endpoint not found.")));
  app.use((error, request, response, _next) => {
    if (error instanceof HttpError) return response.status(error.status).json({ error: error.message });
    if (error instanceof SyntaxError && "body" in error) {
      return response.status(400).json({ error: "Request body must be valid JSON." });
    }
    if (error.type === "entity.too.large") {
      return response.status(413).json({ error: "Request body is too large." });
    }
    console.error(`Learning service request failed [${request.method} ${request.originalUrl}]:`, error);
    return response.status(500).json({ error: "Internal server error." });
  });
  return app;
}
