import { Router } from "express";
import { HttpError } from "../utils/httpError.js";

export function createPublishingRoutes(authentication, publishing) {
  const router = Router();
  router.use(async (request, _response, next) => {
    request.userId = (await authentication.getUserForRequest(request)).id;
    next();
  });
  router.get("/feed", async (request, response) => {
    response.json({ posts: await publishing.listFeed(request.userId) });
  });
  router.get("/posts/mine", async (request, response) => {
    response.json({ posts: await publishing.listOwnPosts(request.userId) });
  });
  router.post("/posts", async (request, response) => {
    response.status(201).json({ post: await publishing.createPost(request.userId, request.body) });
  });
  router.patch("/posts/:postId", async (request, response) => {
    response.json({ post: await publishing.updatePost(request.userId, request.params.postId, request.body) });
  });
  router.post("/reports", async (request, response) => {
    response.status(201).json({ report: await publishing.createReport(request.userId, request.body) });
  });
  router.get("/moderation/reports", async (request, response) => {
    response.json({ reports: await publishing.listReports(request.userId, request.query.status) });
  });
  router.patch("/moderation/reports/:reportId", async (request, response) => {
    response.json({
      report: await publishing.updateReport(request.userId, request.params.reportId, request.body),
    });
  });
  router.get("/posts/:postId", async (request, response) => {
    response.json({ post: await publishing.getPost(request.userId, request.params.postId) });
  });
  router.post("/creators/me/connect", async (request, response) => {
    response.json(await publishing.connectCreator(request.userId));
  });
  router.get("/creators", async (request, response) => {
    response.json({ creators: await publishing.listCreators(request.userId) });
  });
  router.get("/creators/me", async (request, response) => {
    response.json({ creator: await publishing.getCreator(request.userId) });
  });
  router.put("/creators/me/plan", async (request, response) => {
    response.json({ creator: await publishing.updatePlan(request.userId, request.body) });
  });
  router.post("/creators/:creatorId/subscribe", async (request, response) => {
    response.json(await publishing.checkout(request.userId, request.params.creatorId));
  });
  router.get("/subscriptions", async (request, response) => {
    response.json({ subscriptions: await publishing.listSubscriptions(request.userId) });
  });
  router.post("/subscriptions/:creatorId/cancel", async (request, response) => {
    response.json({ subscription: await publishing.cancelSubscription(request.userId, request.params.creatorId) });
  });
  router.use((_request, _response, next) => next(new HttpError(404, "Endpoint not found.")));
  return router;
}
