import { Router, type IRouter } from "express";
import healthRouter from "./health";
import configRouter from "./config";
import searchRouter from "./search";
import downloadRouter from "./download";
import historyRouter from "./history";

const router: IRouter = Router();

router.use(healthRouter);
router.use(configRouter);
router.use(searchRouter);
router.use(downloadRouter);
router.use(historyRouter);

export default router;
