import { HttpError } from "../utils/httpError.js";

export class LearningService {
  constructor(repository) {
    this.repository = repository;
  }

  dashboard(userId) {
    return this.repository.getDashboard(userId);
  }

  async listCards(userId, dueOnly = false) {
    return this.repository.listCards(userId, dueOnly);
  }

  async listAvailableEntries(userId) {
    return this.repository.listAvailableEntries(userId);
  }

  async addCard(userId, body) {
    const entryId = readId(body?.entryId, "entryId");
    const card = await this.repository.addCard(userId, entryId);
    if (!card) throw new HttpError(404, "Word or phrase not found in your libraries.");
    return card;
  }

  async removeCard(userId, cardId) {
    if (!(await this.repository.removeCard(userId, readId(cardId, "cardId")))) {
      throw new HttpError(404, "Learning card not found.");
    }
  }

  async review(userId, cardId, body) {
    if (!["AGAIN", "HARD", "GOOD", "EASY"].includes(body?.grade)) {
      throw new HttpError(400, "grade must be AGAIN, HARD, GOOD, or EASY.");
    }
    const result = await this.repository.review(userId, readId(cardId, "cardId"), body.grade);
    if (!result) throw new HttpError(404, "Learning card not found.");
    return result;
  }

  async updateGoal(userId, body) {
    if (!Number.isSafeInteger(body?.dailyTarget) || body.dailyTarget < 1 || body.dailyTarget > 200) {
      throw new HttpError(400, "dailyTarget must be an integer from 1 to 200.");
    }
    return this.repository.updateGoal(userId, body.dailyTarget);
  }
}

function readId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, `${label} must be a positive integer.`);
  return id;
}
