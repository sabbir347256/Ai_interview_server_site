import { Router } from "express";
import { userController } from "./user.controller";
import { UserRole } from "./user.interfaces";
import { checkAuth } from "../middleware/auth.middleware";

const router = Router();

router.post("/createUsers", userController.createUser);

router.get("/", checkAuth(UserRole.ADMIN), userController.getAllUsers);

router.patch("/:id", checkAuth(UserRole.ADMIN), userController.updateUser);

router.delete("/:id", checkAuth(UserRole.ADMIN), userController.deleteUser);

export const userRoute = router;
