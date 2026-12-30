import { Router } from "express";
import { talentController } from "./talent.controller";
import { checkAuth } from "../middleware/auth.middleware";

const router = Router();

router.get("/", checkAuth(), talentController.getTalentPool);

export const talentRoute = router;