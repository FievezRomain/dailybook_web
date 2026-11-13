import { backendApiClient } from '@/shared/api/backend-api-client';
import { parseJson, validateMutationRequest } from '@/shared/api/bff-request';
import { bffError, bffSuccess } from '@/shared/api/bff-response';
import {
  eventIdSchema, generateWalkRouteProposalsSchema, walkRouteProposalListSchema,
} from '@/features/events/schemas/event';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const csrfError = validateMutationRequest(request);
  if (csrfError) return csrfError;
  try {
    const id = eventIdSchema.parse((await context.params).id);
    const body = await parseJson(request, generateWalkRouteProposalsSchema);
    const proposals = await backendApiClient(
      `api/v1/events/${id}/walk-route-proposals`,
      'POST',
      body,
    );
    return bffSuccess(walkRouteProposalListSchema.parse(proposals));
  } catch (error) {
    return bffError(error);
  }
}
