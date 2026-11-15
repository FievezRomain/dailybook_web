import { rewardSummarySchema } from '@/features/rewards/schemas/reward';
import { backendApiClient } from '@/shared/api/backend-api-client';
import { bffError, bffSuccess } from '@/shared/api/bff-response';

export async function GET() {
  try {
    return bffSuccess(rewardSummarySchema.parse(await backendApiClient('api/v1/rewards/summary')));
  } catch (error) {
    return bffError(error);
  }
}
