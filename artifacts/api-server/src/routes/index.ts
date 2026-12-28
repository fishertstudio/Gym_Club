import { Router, type IRouter } from "express";
import healthRouter from "./health";
import publicRouter from "./public";
import registrationRouter from "./registration";
import adminAuthRouter from "./adminAuth";
import adminRouter from "./admin";
import integrationsRouter from "./integrations";

const router: IRouter = Router();

router.use(healthRouter);
router.use(publicRouter);
router.use(registrationRouter);
router.use(adminAuthRouter);
router.use(adminRouter);
router.use(integrationsRouter);

export default router;
