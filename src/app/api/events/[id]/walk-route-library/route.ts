import { backendApiClient } from '@/shared/api/backend-api-client';
import { bffError, bffSuccess } from '@/shared/api/bff-response';
import { eventIdSchema, walkRouteLibrarySchema } from '@/features/events/schemas/event';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const id = eventIdSchema.parse((await context.params).id);
    const routes = await backendApiClient(`api/v1/events/${id}/walk-route-library`);
    return bffSuccess(walkRouteLibrarySchema.parse(routes));
  } catch (error) {
    return bffError(error);
  }
}
