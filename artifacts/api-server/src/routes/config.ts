import { Router, type IRouter } from "express";
import { TRUSTED_DOMAINS } from "@workspace/finder-core";
import { GetConfigResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/config", (_req, res) => {
  res.json(
    GetConfigResponse.parse({
      serpApiConfigured: Boolean(process.env["SERPAPI_KEY"]),
      trustedDomains: [...TRUSTED_DOMAINS],
    }),
  );
});

export default router;
