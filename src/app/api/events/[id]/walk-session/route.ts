import { backendApiClient } from '@/shared/api/backend-api-client';
import { validateMutationRequest } from '@/shared/api/bff-request';
import { bffError, bffNoContent, bffSuccess } from '@/shared/api/bff-response';
import { eventIdSchema, walkSessionSchema } from '@/features/events/schemas/event';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const id = eventIdSchema.parse((await context.params).id);
    const session = await backendApiClient(`api/v1/events/${id}/walk-session`);
    return bffSuccess(walkSessionSchema.parse(session));
  } catch (error) {
    return bffError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const csrfError = validateMutationRequest(request);
  if (csrfError) return csrfError;
  try {
    const id = eventIdSchema.parse((await context.params).id);
    await backendApiClient(`api/v1/events/${id}/walk-session`, 'DELETE');
    return bffNoContent();
  } catch (error) {
    return bffError(error);
  }
}
