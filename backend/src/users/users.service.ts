import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.public_usersCreateInput) {
    return this.prisma.public_users.create({
      data,
    });
  }

  async findAll() {
    return this.prisma.public_users.findMany();
  }

  async findOne(id: string) {
    return this.prisma.public_users.findUnique({
      where: { id },
    });
  }

  async findByEmail(email: string) {
    return this.prisma.public_users.findUnique({
      where: { email },
    });
  }

  async update(id: string, data: Prisma.public_usersUpdateInput) {
    return this.prisma.public_users.update({
      where: { id },
      data,
    });
  }

  async remove(id: string) {
    return this.prisma.public_users.delete({
      where: { id },
    });
  }
}
