import { coach } from "../services/coach.js";
import { Router } from "express";
import { HttpError } from "../utils/httpError.js";

export function createLearningRoutes(authentication, learningService) {
  const router = Router();
  router.use(async (request, _response, next) => {
    request.userId = (await authentication.getUserForRequest(request)).id;
    next();
  });
  router.post("/coach", async (request, response) => {
    response.json(await coach(request.userId, request.body));
  });
  router.get("/dashboard", async (request, response) => {
    response.json({ dashboard: await learningService.dashboard(request.userId) });
  });
  router.get("/cards", async (request, response) => {
    const dueOnly = request.query.dueOnly === "true";
    response.json({ cards: await learningService.listCards(request.userId, dueOnly) });
  });
  router.get("/entries", async (request, response) => {
    response.json({ entries: await learningService.listAvailableEntries(request.userId) });
  });
  router.post("/cards", async (request, response) => {
    if (!request.body || typeof request.body !== "object" || Array.isArray(request.body)) {
      throw new HttpError(400, "Request body must be a JSON object.");
    }
    response.status(201).json({ card: await learningService.addCard(request.userId, request.body) });
  });
  router.delete("/cards/:cardId", async (request, response) => {
    await learningService.removeCard(request.userId, request.params.cardId);
    response.status(204).end();
  });
  router.post("/cards/:cardId/review", async (request, response) => {
    response.json({ review: await learningService.review(request.userId, request.params.cardId, request.body) });
  });
  router.put("/goal", async (request, response) => {
    response.json({ goal: await learningService.updateGoal(request.userId, request.body) });
  });
  router.use((_request, _response, next) => next(new HttpError(404, "Endpoint not found.")));
  return router;
}
