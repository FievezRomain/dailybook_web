import { rewardSummarySchema } from '@/features/rewards/schemas/reward';
import { backendApiClient } from '@/shared/api/backend-api-client';
import { validateMutationRequest } from '@/shared/api/bff-request';
import { bffError, bffSuccess } from '@/shared/api/bff-response';

export async function POST(request: Request) {
  const csrfError = validateMutationRequest(request);
  if (csrfError) return csrfError;
  try {
    return bffSuccess(rewardSummarySchema.parse(
      await backendApiClient('api/v1/rewards/check-ins/daily', 'POST'),
    ));
  } catch (error) {
    return bffError(error);
  }
}
