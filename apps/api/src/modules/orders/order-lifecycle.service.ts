import { prisma } from "../../config/prisma.js";

const POLL_INTERVAL_MS = 5_000;
const STATUS_DURATION_MS = 15_000;
const BATCH_SIZE = 100;

const NEXT_STATUS = {
  PLACED: "ACCEPTED",
  ACCEPTED: "PREPARING",
  PREPARING: "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "DELIVERED",
} as const;

const STATUS_NOTES = {
  ACCEPTED: "Restaurant accepted the order",
  PREPARING: "Restaurant started preparing the order",
  OUT_FOR_DELIVERY: "Order is out for delivery",
  DELIVERED: "Order was delivered successfully",
} as const;

let isRunning = false;
let timer: ReturnType<typeof setInterval> | undefined;

async function processOrderLifecycle(): Promise<void> {
  if (isRunning) return;

  isRunning = true;

  try {
    const cutoff = new Date(Date.now() - STATUS_DURATION_MS);

    const orders = await prisma.order.findMany({
      where: {
        status: {
          in: [
            "PLACED",
            "ACCEPTED",
            "PREPARING",
            "OUT_FOR_DELIVERY",
          ],
        },
        updatedAt: { lte: cutoff },
      },
      select: { id: true, status: true },
      orderBy: { updatedAt: "asc" },
      take: BATCH_SIZE,
    });

    for (const order of orders) {
      const nextStatus =
        NEXT_STATUS[order.status as keyof typeof NEXT_STATUS];

      if (!nextStatus) continue;

      try {
        const transitioned = await prisma.$transaction(async (tx) => {
          const updated = await tx.order.updateMany({
            where: {
              id: order.id,
              status: order.status,
            },
            data: { status: nextStatus },
          });

          if (updated.count !== 1) return false;

          await tx.orderEvent.create({
            data: {
              orderId: order.id,
              status: nextStatus,
              note: STATUS_NOTES[nextStatus],
            },
          });

          return true;
        });

        if (transitioned) {
          console.log(
            `[Order Lifecycle] ${order.id}: ${order.status} -> ${nextStatus}`,
          );
        }
      } catch (error) {
        console.error(
          `[Order Lifecycle] Failed to advance order ${order.id}:`,
          error,
        );
      }
    }
  } catch (error) {
    console.error("[Order Lifecycle] Processing error:", error);
  } finally {
    isRunning = false;
  }
}

export function startOrderLifecycleSimulator(): void {
  if (timer) return;

  console.log("[Order Lifecycle] Simulator started");

  void processOrderLifecycle();

  timer = setInterval(() => {
    void processOrderLifecycle();
  }, POLL_INTERVAL_MS);
}

export function stopOrderLifecycleSimulator(): void {
  if (timer) {
    clearInterval(timer);
    timer = undefined;
  }
}
