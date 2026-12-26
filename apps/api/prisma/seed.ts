import 'dotenv/config';
import { PrismaClient, OrganizationRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run development seed script in production mode.');
  }

  const email = 'admin@documind.local';
  const passwordHash = await bcrypt.hash('DocuMindDev123!', 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      fullName: 'DocuMind Dev Admin',
      passwordHash,
    },
  });

  const org = await prisma.organization.upsert({
    where: { slug: 'acme-finance-dev' },
    update: {},
    create: {
      name: 'Acme Finance (Dev Workspace)',
      slug: 'acme-finance-dev',
      settings: {
        autoProcessOnUpload: true,
        requireReviewOnLowConfidence: true,
        notifyOnJobFailure: true,
        notifyOnReviewRequired: true,
        defaultCurrency: 'INR',
      },
    },
  });

  await prisma.membership.upsert({
    where: {
      organizationId_userId: {
        organizationId: org.id,
        userId: user.id,
      },
    },
    update: { role: OrganizationRole.OWNER },
    create: {
      organizationId: org.id,
      userId: user.id,
      role: OrganizationRole.OWNER,
    },
  });

  console.log(`Seeded dev admin (${email}) and organization (${org.slug}).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
