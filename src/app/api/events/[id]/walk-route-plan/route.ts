import { backendApiClient } from '@/shared/api/backend-api-client';
import { parseJson, validateMutationRequest } from '@/shared/api/bff-request';
import { bffError, bffNoContent, bffSuccess } from '@/shared/api/bff-response';
import { eventIdSchema, walkRoutePlanSchema, walkRouteProposalSchema } from '@/features/events/schemas/event';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const id = eventIdSchema.parse((await context.params).id);
    const plan = await backendApiClient(`api/v1/events/${id}/walk-route-plan`);
    return bffSuccess(walkRoutePlanSchema.parse(plan));
  } catch (error) {
    return bffError(error);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const csrfError = validateMutationRequest(request);
  if (csrfError) return csrfError;
  try {
    const id = eventIdSchema.parse((await context.params).id);
    const body = await parseJson(request, walkRouteProposalSchema);
    const plan = await backendApiClient(
      `api/v1/events/${id}/walk-route-plan`,
      'PUT',
      body,
    );
    return bffSuccess(walkRoutePlanSchema.parse(plan));
  } catch (error) {
    return bffError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const csrfError = validateMutationRequest(request);
  if (csrfError) return csrfError;
  try {
    const id = eventIdSchema.parse((await context.params).id);
    await backendApiClient(`api/v1/events/${id}/walk-route-plan`, 'DELETE');
    return bffNoContent();
  } catch (error) {
    return bffError(error);
  }
}
