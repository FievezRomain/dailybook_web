import { rewardHistoryQuerySchema, rewardHistorySchema } from '@/features/rewards/schemas/reward';
import { WebApiError } from '@/shared/api/api-error';
import { backendApiClient } from '@/shared/api/backend-api-client';
import { bffError, bffSuccess } from '@/shared/api/bff-response';

const allowedQueryKeys = new Set(['limit', 'offset']);

export async function GET(request = new Request('http://localhost/api/rewards/history')) {
  try {
    const source = new URL(request.url).searchParams;
    for (const key of source.keys()) {
      if (!allowedQueryKeys.has(key)) {
        throw new WebApiError({
          code: 'VALIDATION_ERROR',
          message: `Paramètre de pagination inconnu: ${key}`,
          status: 422,
        });
      }
    }
    const query = rewardHistoryQuerySchema.parse({
      limit: source.get('limit') ?? undefined,
      offset: source.get('offset') ?? undefined,
    });
    const upstream = new URLSearchParams({
      limit: String(query.limit),
      offset: String(query.offset),
    });
    return bffSuccess(rewardHistorySchema.parse(
      await backendApiClient(`api/v1/rewards/history?${upstream}`),
    ));
  } catch (error) {
    return bffError(error);
  }
}
