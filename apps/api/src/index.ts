import { app } from "./app.js";
import { env } from "./config/env.js";
import { startOrderLifecycleSimulator } from "./modules/orders/order-lifecycle.service.js";

startOrderLifecycleSimulator();

app.listen(env.PORT, () => {
  console.log(`Twiggy Genie API running on port ${env.PORT}`);
});
