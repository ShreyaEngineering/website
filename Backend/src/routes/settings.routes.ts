import { Router } from "express";

import {
  getSettings,
  saveSettings,
} from "../controllers/settings.controller.js";

import { authenticateAdmin } from "../middleware/auth.middleware.js";

const router = Router();

router.use(authenticateAdmin);

router.get("/", getSettings);
router.put("/", saveSettings);

export default router;