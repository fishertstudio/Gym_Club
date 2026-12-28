import { Router, type IRouter } from "express";
import { asc } from "drizzle-orm";
import { db, plansTable } from "@workspace/db";
import { GetSiteInfoResponse, ListPlansResponse } from "@workspace/api-zod";
import { siteConfig } from "../config/site";

const router: IRouter = Router();

router.get("/public/site", (_req, res): void => {
  res.json(GetSiteInfoResponse.parse(siteConfig));
});

router.get("/public/plans", async (_req, res): Promise<void> => {
  res.json(ListPlansResponse.parse(await db.select().from(plansTable).orderBy(asc(plansTable.sortOrder))));
});

export default router;
