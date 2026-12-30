import { Request, Response, NextFunction } from "express";
import SourceService from "../services/source.service";
import { getPaginationParams } from "../utils/pagination";

class SourceController {
    private sourceService = new SourceService();

    public getAllSources = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const { limit, skip } = getPaginationParams(req.query);
            const all = req.query.all === "true";
            const approved =
                req.query.approved === undefined || req.query.approved === ""
                    ? undefined
                    : req.query.approved === "true";

            const tag =
                typeof req.query.tag === "string" && req.query.tag.trim().length > 0
                    ? req.query.tag.trim()
                    : undefined;

            const parsedTagId =
                typeof req.query.tagId === "string" && req.query.tagId.trim().length > 0
                    ? parseInt(req.query.tagId, 10)
                    : undefined;
            const tagId = parsedTagId !== undefined && !isNaN(parsedTagId) ? parsedTagId : undefined;

            let dateFrom: Date | undefined;
            if (typeof req.query.dateFrom === "string" && req.query.dateFrom.trim()) {
                const parsed = new Date(req.query.dateFrom.trim());
                if (!isNaN(parsed.getTime())) {
                    dateFrom = parsed;
                }
            }

            let dateTo: Date | undefined;
            if (typeof req.query.dateTo === "string" && req.query.dateTo.trim()) {
                const rawDateTo = req.query.dateTo.trim();
                const parsed = rawDateTo.includes("T")
                    ? new Date(rawDateTo)
                    : new Date(`${rawDateTo}T23:59:59.999Z`);
                if (!isNaN(parsed.getTime())) {
                    dateTo = parsed;
                }
            }

            const allowedOrderBy = ["createdAt", "updatedAt", "title"] as const;
            const rawOrderBy = req.query.orderBy as string | undefined;
            const orderBy = allowedOrderBy.includes(rawOrderBy as any)
                ? (rawOrderBy as "createdAt" | "updatedAt" | "title")
                : undefined;

            const rawOrderDirection = req.query.orderDirection as string | undefined;
            const orderDirection =
                rawOrderDirection === "asc" || rawOrderDirection === "desc"
                    ? rawOrderDirection
                    : undefined;

            const { sources, count } = await this.sourceService.getAllSources({
                skip,
                limit,
                approved,
                all,
                tag,
                tagId,
                dateFrom,
                dateTo,
                orderBy,
                orderDirection,
            });

            const effectiveLimit = limit || count || 1;

            res.status(200).json({
                data: sources,
                meta: {
                    total: count,
                    skip,
                    limit: effectiveLimit,
                    currentPage: Math.floor(skip / effectiveLimit) + 1,
                    totalPages: Math.ceil(count / effectiveLimit),
                  },
                message: "findAllSources",
            });
        } catch (error) {
            next(error);
        }
    };

    public getSourceById = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const id = parseInt(req.params.id, 10);
            const source = await this.sourceService.getSourceById(id);
            if (!source) {
                res.status(404).json({ message: "Source not found" });
                return;
            };
            res.status(200).json({ data: source, message: "findSource" });
        } catch (error) {
            next(error);
        };
    };

    public searchSources = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const { q } = req.query;
            const { page, limit, skip } = getPaginationParams(req.query);

            if (!q || typeof q !== "string") {
                res.status(400).json({ message: "Search term is required" });
                return;
            }

            const approved =
                req.query.approved === undefined
                    ? undefined
                    : req.query.approved === "true";
            const { sources, count } = await this.sourceService.searchSources(
                q,
                skip,
                limit,
                approved
            );

            res.status(200).json({
                data: sources,
                meta: {
                    total: count,
                    skip,
                    limit,
                    currentPage: Math.floor(skip / limit) + 1,
                    totalPages: Math.ceil(count / limit),
                },
                message: "searchSources",
            });
        } catch (error) {
            next(error);
        }
    };

    public createSource = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const source = await this.sourceService.createSource(req.body);
            res.status(201).json({ data: source, message: "created" });
        } catch (error) {
            next(error);
        }
    };

    public updateSource = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const id = parseInt(req.params.id, 10);
            const source = await this.sourceService.updateSource(id, req.body);
            res.status(200).json({ data: source, message: "updated" });
        } catch (error) {
            next(error);
        };
    };

    public deleteSource = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const id = parseInt(req.params.id, 10);
            await this.sourceService.deleteSource(id);
            res.status(200).json({ message: "deleted" });
        } catch (error) {
            next(error);
        }
    };

};

export default SourceController;