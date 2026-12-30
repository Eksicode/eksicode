import { Prisma, Source } from "@prisma/client";
import { prisma } from "../config/database";
import { HttpException } from "../exceptions/HttpException";

export interface GetAllSourcesOptions {
    skip?: number;
    limit?: number;
    approved?: boolean;
    all?: boolean;
    tag?: string;
    tagId?: number;
    dateFrom?: Date;
    dateTo?: Date;
    orderBy?: "createdAt" | "updatedAt" | "title";
    orderDirection?: "asc" | "desc";
}

class SourceService {
    private prisma = prisma;

    private async generateUniqueTagSlug(name: string): Promise<string> {
        const baseSlug =
            name
                .toLowerCase()
                .trim()
                .replace(/[^a-z0-9\s-]/g, "")
                .replace(/\s+/g, "-")
                .replace(/-+/g, "-")
                .replace(/^-|-$/g, "") || "tag";

        let slug = baseSlug;
        let counter = 1;

        while (true) {
            const existing = await this.prisma.tag.findUnique({
                where: { slug },
                select: { id: true },
            });
            if (!existing) {
                break;
            }
            slug = `${baseSlug}-${counter}`;
            counter++;
        }

        return slug;
    }

    private async resolveTagIds(hashtags: string[]): Promise<number[]> {
        const cleanedNames = Array.from(
            new Set(
                hashtags
                    .map((t) => t.trim().replace(/^#+/, "").trim())
                    .filter(Boolean)
            )
        );

        const tagIds: number[] = [];

        for (const name of cleanedNames) {
            const existing = await this.prisma.tag.findFirst({
                where: {
                    name: {
                        equals: name,
                        mode: "insensitive",
                    },
                },
                select: { id: true },
            });

            if (existing) {
                tagIds.push(existing.id);
            } else {
                const slug = await this.generateUniqueTagSlug(name);
                const created = await this.prisma.tag.create({
                    data: { name, slug },
                    select: { id: true },
                });
                tagIds.push(created.id);
            }
        }

        return tagIds;
    }

    public async getAllSources(options: GetAllSourcesOptions = {}) {
        try {
            const {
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
            } = options;

            const whereClause: Prisma.SourceWhereInput = {};

            if (approved !== undefined) {
                whereClause.approved = approved;
            } else if (!all) {
                whereClause.approved = true;
            }

            if (tagId !== undefined && !isNaN(tagId)) {
                whereClause.tags = {
                    some: { id: tagId },
                };
            } else if (tag) {
                const tagNames = tag
                    .split(",")
                    .map((t) => t.trim().replace(/^#+/, "").trim())
                    .filter(Boolean);
                if (tagNames.length > 0) {
                    whereClause.tags = {
                        some: {
                            OR: tagNames.flatMap((t) => [
                                { name: { equals: t, mode: "insensitive" as const } },
                                { slug: { equals: t, mode: "insensitive" as const } },
                            ]),
                        },
                    };
                }
            }

            if (dateFrom || dateTo) {
                const createdAtFilter: Prisma.DateTimeFilter = {};
                if (dateFrom) {
                    createdAtFilter.gte = dateFrom;
                }
                if (dateTo) {
                    createdAtFilter.lte = dateTo;
                }
                whereClause.createdAt = createdAtFilter;
            }

            const allowedOrderFields = ["createdAt", "updatedAt", "title"] as const;
            const sortField =
                orderBy && allowedOrderFields.includes(orderBy) ? orderBy : "title";
            const sortDirection: Prisma.SortOrder =
                orderDirection === "asc" ? "asc" : "desc";

            const count = await this.prisma.source.count({ where: whereClause });
            const sources = await this.prisma.source.findMany({
                where: whereClause,
                skip: skip || 0,
                take: limit || undefined,
                include: {
                    tags: true,
                },
                orderBy: {
                    [sortField]: sortDirection,
                },
            });
            return { sources, count };
        } catch (error) {
            throw new HttpException(500, "Error fetching sources");
        }
    }

    public async getSourceById(id: number): Promise<Source | null> {
        try {
            const source = await this.prisma.source.findUnique({
                where: { id },
                include: {
                    tags: true
                },
            });
            return source;
        } catch (error) {
            throw new HttpException(500, "Error fetching source");
        }
    };

    public async searchSources(searchTerm: string, skip?: number, limit?: number, approved?: boolean) {
        try {
            const approvedFilter = approved === undefined ? { approved: true } : { approved };
            const whereClause = {
                ...approvedFilter,
                OR: [
                    {
                        title: {
                            contains: searchTerm,
                            mode: 'insensitive' as const,
                        }
                    },
                    {
                        description: {
                            contains: searchTerm,
                            mode: 'insensitive' as const,
                        }
                    }
                ]
            };
            const count = await this.prisma.source.count({ where: whereClause });
            const sources = await this.prisma.source.findMany({
                where: whereClause,
                skip: skip || 0,
                take: limit || undefined,
                include: {
                    tags: true
                },
                orderBy: {
                    title: 'desc',
                },
            });
            return { sources, count };
        } catch (error) {
            throw new HttpException(500, "Error searching sources");
        }
    }

    public async createSource(data: {
        title: string,
        description?: string,
        url: string,
        hashtags?: string[],
        groupName?: string,
        tgChannel?: string,
        tgUser?: string,
        tgUsername?: string,
        active?: boolean,
        approved?: boolean,
    }) {
        try {
            const sourceTitle = await this.prisma.source.findUnique({
                where: { title: data.title },
            });
            if (sourceTitle) {
                throw new HttpException(409, "Source already exists");
            };

            const tagIds =
                data.hashtags && data.hashtags.length > 0
                    ? await this.resolveTagIds(data.hashtags)
                    : [];

            const source = await this.prisma.source.create({
                data: {
                    title: data.title,
                    description: data.description,
                    url: data.url,
                    groupName: data.groupName,
                    tgChannel: data.tgChannel,
                    tgUser: data.tgUser,
                    tgUsername: data.tgUsername,
                    active: data.active ?? true,
                    approved: data.approved ?? false,
                    tags: tagIds.length > 0
                        ? { connect: tagIds.map((id) => ({ id })) }
                        : undefined
                },
                include: {
                    tags: true
                }
            });
            return source;
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(500, "Error creating source");
        }
    };

    public async updateSource(id: number, data: {
        title?: string,
        description?: string,
        url?: string,
        hashtags?: string[],
        groupName?: string,
        tgChannel?: string,
        tgUser?: string,
        tgUsername?: string,
        active?: boolean,
        approved?: boolean,
    }) {
        try {
            const tagIds =
                data.hashtags !== undefined
                    ? await this.resolveTagIds(data.hashtags)
                    : undefined;

            const source = await this.prisma.source.update({
                where: { id },
                data: {
                    ...(data.title !== undefined && { title: data.title }),
                    ...(data.description !== undefined && { description: data.description }),
                    ...(data.url !== undefined && { url: data.url }),
                    ...(data.groupName !== undefined && { groupName: data.groupName }),
                    ...(data.tgChannel !== undefined && { tgChannel: data.tgChannel }),
                    ...(data.tgUser !== undefined && { tgUser: data.tgUser }),
                    ...(data.tgUsername !== undefined && { tgUsername: data.tgUsername }),
                    ...(data.active !== undefined && { active: data.active }),
                    ...(data.approved !== undefined && { approved: data.approved }),
                    ...(tagIds !== undefined && { tags: { set: tagIds.map((tagId) => ({ id: tagId })) } }),
                },
                include: {
                    tags: true
                }
            });
            return source;
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new HttpException(500, "Error updating source");
        }
    };

    public async deleteSource(id: number): Promise<Source> {
        try {
            const source = await this.prisma.source.delete({
                where: { id },
            });
            return source;
        } catch (error) {
            throw new HttpException(500, "Error deleting source");
        }
    };
}

export default SourceService;