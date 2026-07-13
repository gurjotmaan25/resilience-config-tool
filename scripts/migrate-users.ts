import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function migrateUsers() {
  console.log('🔄 Migrating users from environment variables to database...\n');

  try {
    // Get users from environment variables
    const admins = process.env.ADMINS?.split(',').map(e => e.trim()).filter(Boolean) || [];
    const developers = process.env.DEVELOPERS?.split(',').map(e => e.trim()).filter(Boolean) || [];
    const viewers = process.env.VIEWERS?.split(',').map(e => e.trim()).filter(Boolean) || [];

    let created = 0;
    let updated = 0;

    // Migrate admins
    for (const email of admins) {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        await prisma.user.update({
          where: { email },
          data: { role: 'admin' },
        });
        console.log(`✅ Updated ${email} as admin`);
        updated++;
      } else {
        await prisma.user.create({
          data: { email, role: 'admin' },
        });
        console.log(`✨ Created ${email} as admin`);
        created++;
      }
    }

    // Migrate developers
    for (const email of developers) {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        await prisma.user.update({
          where: { email },
          data: { role: 'developer' },
        });
        console.log(`✅ Updated ${email} as developer`);
        updated++;
      } else {
        await prisma.user.create({
          data: { email, role: 'developer' },
        });
        console.log(`✨ Created ${email} as developer`);
        created++;
      }
    }

    // Migrate viewers
    for (const email of viewers) {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        await prisma.user.update({
          where: { email },
          data: { role: 'viewer' },
        });
        console.log(`✅ Updated ${email} as viewer`);
        updated++;
      } else {
        await prisma.user.create({
          data: { email, role: 'viewer' },
        });
        console.log(`✨ Created ${email} as viewer`);
        created++;
      }
    }

    console.log(`\n✅ Migration complete!`);
    console.log(`   Created: ${created} users`);
    console.log(`   Updated: ${updated} users`);

    // Show all users
    const allUsers = await prisma.user.findMany({
      orderBy: { role: 'asc' },
    });

    console.log(`\n📊 Current users in database:`);
    allUsers.forEach(user => {
      console.log(`   ${user.role.padEnd(10)} ${user.email}`);
    });

  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

migrateUsers();
