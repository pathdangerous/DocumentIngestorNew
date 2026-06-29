import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import fs from "node:fs";
import { db, downloadHistoryTable } from "@workspace/db";
import { DownloadDocumentBody, DownloadDocumentResponse } from "@workspace/api-zod";
import { downloadFile, DownloadError } from "../lib/download";
import { asyncHandler, getParam } from "../lib/http";

const router: IRouter = Router();

router.post(
  "/download",
  asyncHandler(async (req, res) => {
    const parsed = DownloadDocumentBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: parsed.error.message });
      return;
    }
    const body = parsed.data;

    let result;
    try {
      result = await downloadFile(body.url, {
        preferredType: body.fileType ?? null,
        fallbackName: body.title,
      });
    } catch (err) {
      if (err instanceof DownloadError) {
        req.log.warn({ err: err.message, url: body.url }, "Download blocked or failed");
        res.status(err.status).json({ error: err.message });
        return;
      }
      throw err;
    }

    const [row] = await db
      .insert(downloadHistoryTable)
      .values({
        title: body.title,
        filename: result.filename,
        source: result.domain,
        url: result.finalUrl,
        fileType: result.fileType,
        fileSize: result.fileSize,
        contentType: result.contentType,
        method: body.method,
        storedPath: result.storedPath,
      })
      .returning();

    res.status(201).json(DownloadDocumentResponse.parse(row));
  }),
);

router.get(
  "/download/:id/file",
  asyncHandler(async (req, res) => {
    const id = getParam(req, "id");
    const [row] = await db
      .select()
      .from(downloadHistoryTable)
      .where(eq(downloadHistoryTable.id, id));

    if (!row) {
      res.status(404).json({ error: "Download not found" });
      return;
    }
    if (!fs.existsSync(row.storedPath)) {
      res.status(410).json({ error: "Stored file is no longer available" });
      return;
    }

    const safeName = row.filename.replace(/["\r\n]/g, "");
    res.setHeader("Content-Type", row.contentType ?? "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    fs.createReadStream(row.storedPath).pipe(res);
  }),
);

export default router;
