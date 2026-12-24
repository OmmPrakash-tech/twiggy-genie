import { Suspense } from "react";
import RestaurantMenuClient from "./restaurant-menu-client";

type RestaurantPageProps = {
  params: Promise<{
    id: string;
  }>;
};

async function RestaurantContent({ params }: RestaurantPageProps) {
  const { id } = await params;

  return <RestaurantMenuClient restaurantId={id} />;
}

export default function RestaurantPage({
  params,
}: RestaurantPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          Loading restaurant menu...
        </div>
      }
    >
      <RestaurantContent params={params} />
    </Suspense>
  );
}
