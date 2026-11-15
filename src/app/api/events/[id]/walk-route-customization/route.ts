import { backendApiClient } from '@/shared/api/backend-api-client';
import { parseJson, validateMutationRequest } from '@/shared/api/bff-request';
import { bffError, bffSuccess } from '@/shared/api/bff-response';
import {
  customizeWalkRouteSchema, eventIdSchema, walkRouteProposalSchema,
} from '@/features/events/schemas/event';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const csrfError = validateMutationRequest(request);
  if (csrfError) return csrfError;
  try {
    const id = eventIdSchema.parse((await context.params).id);
    const body = await parseJson(request, customizeWalkRouteSchema);
    const route = await backendApiClient(
      `api/v1/events/${id}/walk-route-customization`,
      'POST',
      body,
    );
    return bffSuccess(walkRouteProposalSchema.parse(route));
  } catch (error) {
    return bffError(error);
  }
}
