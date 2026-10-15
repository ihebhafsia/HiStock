import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { BusinessContactStatus, Prisma } from '../../generated/prisma';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { TenantContext } from '../organizations/tenant-context';
import { ContactPageDto, CreateContactDto, UpdateContactDto } from './contacts.dto';

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  private async existing(organizationId: string, id: string) {
    const contact = await this.prisma.businessContact.findFirst({ where: { organizationId, id } });
    if (!contact) throw new NotFoundException('Contact not found');
    return contact;
  }

  private normalize<T extends CreateContactDto | UpdateContactDto>(dto: T) {
    return {
      ...(dto.type !== undefined ? { type: dto.type } : {}),
      ...(dto.displayName !== undefined ? { displayName: dto.displayName.trim() } : {}),
      ...(dto.legalName !== undefined ? { legalName: dto.legalName.trim() || null } : {}),
      ...(dto.firstName !== undefined ? { firstName: dto.firstName.trim() || null } : {}),
      ...(dto.lastName !== undefined ? { lastName: dto.lastName.trim() || null } : {}),
      ...(dto.email !== undefined ? { email: dto.email.trim().toLowerCase() || null } : {}),
      ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
      ...(dto.alternatePhone !== undefined
        ? { alternatePhone: dto.alternatePhone.trim() || null }
        : {}),
      ...(dto.website !== undefined ? { website: dto.website.trim() || null } : {}),
      ...(dto.taxIdentifier !== undefined
        ? { taxIdentifier: dto.taxIdentifier.trim() || null }
        : {}),
      ...(dto.registrationNumber !== undefined
        ? { registrationNumber: dto.registrationNumber.trim() || null }
        : {}),
      ...(dto.preferredLanguage !== undefined
        ? { preferredLanguage: dto.preferredLanguage.trim() || null }
        : {}),
      ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes.trim() || null } : {}),
    };
  }

  async list(tenant: TenantContext, page: ContactPageDto) {
    const where: Prisma.BusinessContactWhereInput = {
      organizationId: tenant.organizationId,
      status: page.status ?? { not: BusinessContactStatus.ARCHIVED },
      ...(page.type ? { type: page.type } : {}),
      ...(page.role ? { roles: { some: { role: page.role } } } : {}),
      ...(page.q
        ? {
            OR: [
              { displayName: { contains: page.q, mode: 'insensitive' } },
              { legalName: { contains: page.q, mode: 'insensitive' } },
              { email: { contains: page.q, mode: 'insensitive' } },
              { phone: { contains: page.q } },
              { taxIdentifier: { contains: page.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const orderBy: Prisma.BusinessContactOrderByWithRelationInput =
      page.sort === 'nameDesc'
        ? { displayName: 'desc' }
        : page.sort === 'newest'
          ? { createdAt: 'desc' }
          : page.sort === 'oldest'
            ? { createdAt: 'asc' }
            : page.sort === 'updated'
              ? { updatedAt: 'desc' }
              : { displayName: 'asc' };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.businessContact.findMany({
        where,
        skip: page.offset,
        take: page.limit,
        orderBy: [orderBy, { id: 'asc' }],
        include: { roles: true, tags: { include: { tag: true } } },
      }),
      this.prisma.businessContact.count({ where }),
    ]);
    return { items, total, offset: page.offset, limit: page.limit };
  }

  async get(tenant: TenantContext, id: string) {
    const contact = await this.prisma.businessContact.findFirst({
      where: { organizationId: tenant.organizationId, id },
      include: {
        roles: true,
        addresses: true,
        people: true,
        tags: { include: { tag: true } },
        customValues: true,
        activities: { orderBy: { createdAt: 'desc' }, take: 50 },
      },
    });
    if (!contact) throw new NotFoundException('Contact not found');
    return contact;
  }

  async create(tenant: TenantContext, actorId: string, dto: CreateContactDto) {
    if (!dto.displayName.trim()) throw new BadRequestException('Display name is required');
    const organizationId = tenant.organizationId;
    return this.prisma.$transaction(async (tx) => {
      const contact = await tx.businessContact.create({
        data: {
          organizationId,
          createdById: actorId,
          ...this.normalize(dto),
          type: dto.type,
          displayName: dto.displayName.trim(),
        },
      });
      await tx.contactRole.createMany({
        data: dto.roles.map((role) => ({ organizationId, contactId: contact.id, role })),
      });
      await tx.contactActivity.create({
        data: {
          organizationId,
          contactId: contact.id,
          actorId,
          activityType: 'CREATED',
          description: 'Contact created',
        },
      });
      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'contact.created',
          entityType: 'BusinessContact',
          entityId: contact.id,
        },
      });
      return tx.businessContact.findUniqueOrThrow({
        where: { id: contact.id },
        include: { roles: true },
      });
    });
  }

  async update(tenant: TenantContext, actorId: string, id: string, dto: UpdateContactDto) {
    const organizationId = tenant.organizationId;
    const previous = await this.existing(organizationId, id);
    if (previous.status === BusinessContactStatus.ARCHIVED)
      throw new BadRequestException('Restore archived contact before editing');
    if (dto.displayName !== undefined && !dto.displayName.trim())
      throw new BadRequestException('Display name is required');
    if (dto.status === BusinessContactStatus.ARCHIVED)
      throw new BadRequestException('Use the archive endpoint');
    if (dto.roles?.length === 0) throw new BadRequestException('At least one role is required');
    return this.prisma.$transaction(async (tx) => {
      await tx.businessContact.update({
        where: { id_organizationId: { id, organizationId } },
        data: { ...this.normalize(dto), ...(dto.status ? { status: dto.status } : {}) },
      });
      if (dto.roles) {
        await tx.contactRole.deleteMany({ where: { organizationId, contactId: id } });
        await tx.contactRole.createMany({
          data: dto.roles.map((role) => ({ organizationId, contactId: id, role })),
        });
      }
      await tx.contactActivity.create({
        data: {
          organizationId,
          contactId: id,
          actorId,
          activityType: 'UPDATED',
          description: 'Contact updated',
        },
      });
      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'contact.updated',
          entityType: 'BusinessContact',
          entityId: id,
        },
      });
      return tx.businessContact.findUniqueOrThrow({
        where: { id_organizationId: { id, organizationId } },
        include: { roles: true },
      });
    });
  }

  async setArchived(tenant: TenantContext, actorId: string, id: string, archived: boolean) {
    const organizationId = tenant.organizationId;
    await this.existing(organizationId, id);
    return this.prisma.$transaction(async (tx) => {
      const contact = await tx.businessContact.update({
        where: { id_organizationId: { id, organizationId } },
        data: { status: archived ? 'ARCHIVED' : 'ACTIVE', deletedAt: archived ? new Date() : null },
      });
      const action = archived ? 'archived' : 'restored';
      await tx.contactActivity.create({
        data: {
          organizationId,
          contactId: id,
          actorId,
          activityType: action.toUpperCase(),
          description: `Contact ${action}`,
        },
      });
      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: `contact.${action}`,
          entityType: 'BusinessContact',
          entityId: id,
        },
      });
      return contact;
    });
  }

  async duplicates(tenant: TenantContext, email?: string, phone?: string, taxIdentifier?: string) {
    const conditions: Prisma.BusinessContactWhereInput[] = [];
    if (email?.trim()) conditions.push({ email: email.trim().toLowerCase() });
    if (phone?.trim()) conditions.push({ phone: phone.trim() });
    if (taxIdentifier?.trim())
      conditions.push({ taxIdentifier: { equals: taxIdentifier.trim(), mode: 'insensitive' } });
    if (!conditions.length) return [];
    return this.prisma.businessContact.findMany({
      where: { organizationId: tenant.organizationId, OR: conditions },
      select: {
        id: true,
        displayName: true,
        email: true,
        phone: true,
        taxIdentifier: true,
        status: true,
      },
      take: 20,
    });
  }
}
