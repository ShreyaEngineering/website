
import { Router } from "express";

import {
  history,
  publicVerify,
  sync,
} from "../controllers/receipt.controller.js";

import { authenticateAdmin } from "../middleware/auth.middleware.js";

const router = Router();

// Public QR verification.
router.get("/verify/:id", publicVerify);

// Protected receipt operations.
router.use(authenticateAdmin);

router.get("/", history);
router.post("/sync", sync);

export default router;
