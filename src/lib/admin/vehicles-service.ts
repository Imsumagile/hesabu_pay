import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export async function listPlatformVehicles(params: {
  search?: string;
  category?: string;
  status?: string;
  ownerId?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));
  const skip = (page - 1) * pageSize;

  const where: Prisma.VehicleWhereInput = {};

  if (
    params.category === "BODA" ||
    params.category === "BAJAJI" ||
    params.category === "DALADALA" ||
    params.category === "OTHER"
  ) {
    where.type = params.category;
  }

  if (
    params.status === "ACTIVE" ||
    params.status === "MAINTENANCE" ||
    params.status === "INACTIVE"
  ) {
    where.status = params.status;
  }

  if (params.ownerId?.trim()) {
    where.ownerId = params.ownerId.trim();
  }

  const search = params.search?.trim();
  if (search) {
    where.OR = [
      { id: { contains: search, mode: "insensitive" } },
      { plateNumber: { contains: search, mode: "insensitive" } },
      { owner: { name: { contains: search, mode: "insensitive" } } },
    ];
  }

  const [total, items, statusAgg, categoryAgg] = await Promise.all([
    db.vehicle.count({ where }),
    db.vehicle.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      select: {
        id: true,
        plateNumber: true,
        type: true,
        status: true,
        createdAt: true,
        owner: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
    }),
    db.vehicle.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    db.vehicle.groupBy({
      by: ["type"],
      _count: { _all: true },
    }),
  ]);

  const statusMap = new Map(statusAgg.map((r) => [r.status, r._count._all]));
  const typeMap = new Map(categoryAgg.map((r) => [r.type, r._count._all]));

  const active = statusMap.get("ACTIVE") ?? 0;
  const maintenance = statusMap.get("MAINTENANCE") ?? 0;
  const inactive = statusMap.get("INACTIVE") ?? 0;

  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    stats: {
      total: active + maintenance + inactive,
      active,
      maintenance,
      inactive,
      byCategory: {
        BODA: typeMap.get("BODA") ?? 0,
        BAJAJI: typeMap.get("BAJAJI") ?? 0,
        DALADALA: typeMap.get("DALADALA") ?? 0,
        OTHER: typeMap.get("OTHER") ?? 0,
      },
    },
    items: items.map((v) => ({
      id: v.id,
      plateNumber: v.plateNumber,
      type: v.type,
      status: v.status,
      createdAt: v.createdAt.toISOString(),
      owner: {
        id: v.owner.id,
        name: v.owner.name,
        status: v.owner.status,
      },
    })),
  };
}
