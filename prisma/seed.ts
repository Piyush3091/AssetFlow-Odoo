import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('password123', 10);

  // --- Departments ---------------------------------------------------------
  const engineering = await prisma.department.create({
    data: { name: 'Engineering' },
  });
  const facilities = await prisma.department.create({
    data: { name: 'Facilities' },
  });

  // --- Categories ------------------------------------------------------------
  const electronics = await prisma.assetCategory.create({
    data: { name: 'Electronics', customFields: { warrantyPeriodMonths: 24 } },
  });
  const furniture = await prisma.assetCategory.create({
    data: { name: 'Furniture' },
  });
  const rooms = await prisma.assetCategory.create({
    data: { name: 'Meeting Rooms' },
  });

  // --- Employees ---------------------------------------------------------
  const admin = await prisma.employee.create({
    data: {
      name: 'Admin User',
      email: 'admin@assetflow.dev',
      passwordHash: password,
      role: 'ADMIN',
      departmentId: engineering.id,
    },
  });

  const assetManager = await prisma.employee.create({
    data: {
      name: 'Asha Manager',
      email: 'manager@assetflow.dev',
      passwordHash: password,
      role: 'ASSET_MANAGER',
      departmentId: facilities.id,
    },
  });

  const deptHead = await prisma.employee.create({
    data: {
      name: 'Raj Head',
      email: 'depthead@assetflow.dev',
      passwordHash: password,
      role: 'DEPARTMENT_HEAD',
      departmentId: engineering.id,
    },
  });

  const priya = await prisma.employee.create({
    data: {
      name: 'Priya Sharma',
      email: 'priya@assetflow.dev',
      passwordHash: password,
      role: 'EMPLOYEE',
      departmentId: engineering.id,
    },
  });

  await prisma.department.update({
    where: { id: engineering.id },
    data: { headId: deptHead.id },
  });

  // --- Assets ------------------------------------------------------------
  const laptop = await prisma.asset.create({
    data: {
      assetTag: 'AF-0001',
      name: 'MacBook Pro 14"',
      categoryId: electronics.id,
      serialNumber: 'SN-MBP-001',
      condition: 'GOOD',
      location: 'Engineering Floor 2',
      status: 'ALLOCATED',
      departmentId: engineering.id,
      registeredById: assetManager.id,
    },
  });

  await prisma.allocationRecord.create({
    data: {
      assetId: laptop.id,
      employeeId: priya.id,
      expectedReturnDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      status: 'ACTIVE',
    },
  });

  await prisma.asset.create({
    data: {
      assetTag: 'AF-0002',
      name: 'Standing Desk',
      categoryId: furniture.id,
      condition: 'NEW',
      location: 'Engineering Floor 2',
      status: 'AVAILABLE',
      departmentId: engineering.id,
      registeredById: assetManager.id,
    },
  });

  await prisma.asset.create({
    data: {
      assetTag: 'AF-0003',
      name: 'Room B2',
      categoryId: rooms.id,
      condition: 'GOOD',
      location: 'HQ Floor 1',
      status: 'AVAILABLE',
      isBookable: true,
      registeredById: assetManager.id,
    },
  });

  console.log('Seed complete. Login with any of:');
  console.log('  admin@assetflow.dev / password123 (Admin)');
  console.log('  manager@assetflow.dev / password123 (Asset Manager)');
  console.log('  depthead@assetflow.dev / password123 (Department Head)');
  console.log('  priya@assetflow.dev / password123 (Employee)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
