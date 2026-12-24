import RestaurantMenuClient from "./restaurant-menu-client";

type RestaurantPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function RestaurantPage({
  params,
}: RestaurantPageProps) {
  const { id } = await params;

  return <RestaurantMenuClient restaurantId={id} />;
}
