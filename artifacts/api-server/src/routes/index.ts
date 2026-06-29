import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import dashboardRouter from "./dashboard";
import indicatorsRouter from "./indicators";
import sourcesRouter from "./sources";
import queriesRouter from "./queries";
import ingestionRouter from "./ingestion";
import contentRouter from "./content";
import reviewRouter from "./review";
import exceptionsRouter from "./exceptions";
import publishedRouter from "./published";
import auditRouter from "./audit";
import settingsRouter from "./settings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(dashboardRouter);
router.use(indicatorsRouter);
router.use(sourcesRouter);
router.use(queriesRouter);
router.use(ingestionRouter);
router.use(contentRouter);
router.use(reviewRouter);
router.use(exceptionsRouter);
router.use(publishedRouter);
router.use(auditRouter);
router.use(settingsRouter);

export default router;
