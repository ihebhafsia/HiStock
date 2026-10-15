import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { HealthResponse, LivenessResponse } from '@histock/api-contract';
import { HealthService } from './health.service';
import { Public } from '../auth/public.decorator';

@ApiTags('health')
@Public()
@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Check API, PostgreSQL, and Redis readiness' })
  @ApiOkResponse({ description: 'All required services are reachable' })
  ready(): Promise<HealthResponse> {
    return this.health.ready();
  }

  @Get('live')
  @ApiOperation({ summary: 'Check that the API process is running' })
  @ApiOkResponse({ description: 'The API process is running' })
  live(): LivenessResponse {
    return this.health.live();
  }
}
