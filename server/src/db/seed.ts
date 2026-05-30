import { getPool, closePool, query, queryOne } from '../config/db.js';

/**
 * Database seed script
 * Creates default plans and test data
 */
async function seed(): Promise<void> {
  console.log('Starting database seeding...');

  await getPool();

  try {
    // Seed Plans
    console.log('\nSeeding plans...');

    const plans = [
      {
        name: 'free',
        displayName: 'Free',
        description: 'Perfect for getting started',
        maxFlipbooks: 3,
        maxStorageMb: 100,
        maxPageCount: 50,
        maxTeamMembers: 1,
        priceMonthly: 0,
        lemonsqueezyVariantId: null,
      },
      {
        name: 'starter',
        displayName: 'Starter',
        description: 'For small teams and growing businesses',
        maxFlipbooks: 10,
        maxStorageMb: 500,
        maxPageCount: 100,
        maxTeamMembers: 5,
        priceMonthly: 19,
        lemonsqueezyVariantId: 'variant_starter',
      },
      {
        name: 'pro',
        displayName: 'Pro',
        description: 'For professionals who need more',
        maxFlipbooks: 50,
        maxStorageMb: 2000,
        maxPageCount: 200,
        maxTeamMembers: 20,
        priceMonthly: 49,
        lemonsqueezyVariantId: 'variant_pro',
      },
      {
        name: 'enterprise',
        displayName: 'Enterprise',
        description: 'Unlimited everything for large organizations',
        maxFlipbooks: -1,
        maxStorageMb: 10000,
        maxPageCount: -1,
        maxTeamMembers: -1,
        priceMonthly: 199,
        lemonsqueezyVariantId: 'variant_enterprise',
      },
    ];

    for (const plan of plans) {
      // Check if plan exists
      const existing = await queryOne<{ id: string }>(
        'SELECT id FROM Plans WHERE name = @name',
        { name: plan.name }
      );

      if (existing) {
        console.log(`  ⏭ ${plan.name} plan already exists`);
        continue;
      }

      await query(
        `INSERT INTO Plans (
          name, display_name, description, max_flipbooks, max_storage_mb,
          max_page_count, max_team_members, price_monthly, lemonsqueezy_variant_id
        ) VALUES (
          @name, @displayName, @description, @maxFlipbooks, @maxStorageMb,
          @maxPageCount, @maxTeamMembers, @priceMonthly, @lemonsqueezyVariantId
        )`,
        plan
      );
      console.log(`  ✓ Created ${plan.name} plan`);
    }

    console.log('\n✅ Seeding completed successfully!');

  } catch (error) {
    console.error('Seeding failed:', error);
    throw error;
  } finally {
    await closePool();
  }
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
