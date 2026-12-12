import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminCustomersQueryDto } from './dto/admin.dto';

const SAFE_CUSTOMER_SELECT = {
  id: true,
  role: true,
  status: true,
  name: true,
  email: true,
  phone: true,
  emailVerifiedAt: true,
  phoneVerifiedAt: true,
  themePreference: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminCustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async listCustomers(query: AdminCustomersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.UserWhereInput = {
      role: UserRole.CUSTOMER,
      ...(query.status ? { status: query.status } : {}),
    };

    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          ...SAFE_CUSTOMER_SELECT,
          _count: {
            select: {
              enquiries: true,
              siteVisits: true,
              savedProperties: true,
              customerConversations: true,
            },
          },
        },
      }),
    ]);

    return {
      items: rows,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getCustomerDetail(customerId: string) {
    const customer = await this.prisma.user.findFirst({
      where: {
        id: customerId,
        role: UserRole.CUSTOMER,
      },
      select: {
        ...SAFE_CUSTOMER_SELECT,
        enquiries: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          select: {
            id: true,
            enquiryCode: true,
            type: true,
            status: true,
            subject: true,
            preferredContactMethod: true,
            ownerResponse: true,
            createdAt: true,
            property: {
              select: {
                id: true,
                propertyCode: true,
                slug: true,
                title: true,
              },
            },
          },
        },
        siteVisits: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          select: {
            id: true,
            visitCode: true,
            status: true,
            preferredDate: true,
            preferredTimeSlot: true,
            scheduledAt: true,
            createdAt: true,
            property: {
              select: {
                id: true,
                propertyCode: true,
                slug: true,
                title: true,
              },
            },
          },
        },
        customerConversations: {
          orderBy: { lastMessageAt: 'desc' },
          take: 20,
          select: {
            id: true,
            status: true,
            lastMessageAt: true,
            unreadByAdmin: true,
            property: {
              select: {
                id: true,
                propertyCode: true,
                title: true,
              },
            },
            _count: {
              select: { messages: true },
            },
          },
        },
        savedProperties: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            createdAt: true,
            property: {
              select: {
                id: true,
                propertyCode: true,
                slug: true,
                title: true,
                locality: true,
                city: true,
              },
            },
          },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer account not found.');
    }

    return customer;
  }
}

