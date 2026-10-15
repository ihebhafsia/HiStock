import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrganizationsController, InvitationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { PermissionsGuard, TenantGuard } from './tenant-context';

@Module({
  imports: [AuthModule],
  controllers: [OrganizationsController, InvitationsController],
  providers: [OrganizationsService, TenantGuard, PermissionsGuard],
  exports: [OrganizationsService, TenantGuard, PermissionsGuard],
})
export class OrganizationsModule {}
