import { Router } from "express";
import {
  HttpError,
  validateLogin,
  validateRegistration,
} from "../controllers/authController.js";
import { ENDPOINTS } from "../config/endpoints.js";
import { getAuthenticatedUser } from "../utils/authentication.js";

export function createAuthRoutes(authService) {
  const router = Router();

  router.post(ENDPOINTS.AUTH.REGISTER, async (request, response) => {
    const result = await authService.register(validateRegistration(request.body));
    if (result.error) {
      response.status(result.status).json({ error: result.error });
      return;
    }

    response.status(201).json({ user: result.user, token: result.token });
  });

  router.post(ENDPOINTS.AUTH.LOGIN, async (request, response) => {
    const result = await authService.login(validateLogin(request.body));
    if (result.error) {
      response.status(result.status).json({ error: result.error });
      return;
    }

    response.json({ user: result.user, token: result.token });
  });

  router.get(ENDPOINTS.AUTH.ME, async (request, response) => {
    const user = await getAuthenticatedUser(request, authService);
    response.json({ user });
  });

  router.post(ENDPOINTS.AUTH.LOGOUT, async (request, response) => {
    if (!(await authService.logout(readBearerToken(request)))) {
      throw new HttpError(401, "A valid bearer token is required.");
    }

    response.json({ message: "Signed out successfully." });
  });

  router.post(ENDPOINTS.AUTH.ONBOARDING, async (request, response) => {
    const user = await getAuthenticatedUser(request, authService);
    const onboardingCompletedAt = await authService.completeOnboarding(user.id);
    if (!onboardingCompletedAt) throw new HttpError(404, "Account not found.");
    response.json({ onboardingCompletedAt });
  });

  return router;
}

function readBearerToken(request) {
  const authorization = request.headers.authorization;
  const match = typeof authorization === "string" && authorization.match(/^Bearer ([A-Za-z0-9_-]+)$/);
  if (!match) throw new HttpError(401, "A valid bearer token is required.");
  return match[1];
}
