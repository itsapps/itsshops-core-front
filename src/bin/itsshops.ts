#!/usr/bin/env node
import { Command } from 'commander';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { sanityApiVersion } from '../config/constants';

const program = new Command();

program
  .name('itsshops')
  .description('✨ itsshops - The core toolkit for your shop frontend')
  .version('1.0.0');

program
  .command('eleventy')
  .description('🚀 Run eleventy')
  .option('-e, --env <path>', 'Path to environment file', '.env')
  .option('--serve', 'Start the local server')
  .option('--watch', 'Watch for file changes')
  .option('--mode <mode>', 'Build mode: normal (default), preview, maintenance')
  .option('--dev', 'Enable debug features (verbose errors, undefined warnings)')
  // .option('--debug', 'Enable Debug mode')
  .option('--debug [namespace]', 'Enable Debug mode, optional: * , Benchmark, Watch, "Template,Benchmark,FileSystemSearch,Eleventy", etc.')
  .action((options) => {
    console.log(`\n📦 ITSSHOPS | Run eleventy...\n`);

    // 1. Prepare Base Arguments for Node
    const nodeArgs = [
      "--import", "tsx",
      "./node_modules/@11ty/eleventy/cmd.cjs",
      "--config=eleventy.config.mts"
    ];

    // 2. Handle Env File Logic
    const root = process.cwd();
    const envPath = path.resolve(root, options.env);
    if (fs.existsSync(envPath)) {
      nodeArgs.unshift(`--env-file=${envPath}`);
      console.log(`✅ Env loaded: ${options.env}`);
    } else {
      // If the user specifically asked for a custom file but it's missing
      if (options.env !== '.env') {
        console.error(`❌ Error: Env file not found at ${envPath}`);
        process.exit(1);
      }
      console.log(`ℹ️  No .env file found. Skipping flag.`);
    }

    // One-off builds start from an empty dist: Eleventy never deletes stale output, and
    // Netlify's build cache restores the previous dist — so removed pages (archived variants,
    // renamed slugs) would otherwise keep getting deployed.
    if (!options.serve && !options.watch) {
      fs.rmSync(path.join(root, 'dist'), { recursive: true, force: true });
      console.log(`🧹 Cleaned dist/`);
    }

    // 3. Add 11ty specific flags
    if (options.serve) nodeArgs.push('--serve');
    if (options.watch) nodeArgs.push('--watch');
    // if (options.debug) {
    //   nodeArgs.unshift('DEBUG=Eleventy*');
    // }

    // debugging attach
    // nodeArgs.unshift("--inspect-brk=9229");

    console.log(`🛠️  Running: node ${nodeArgs.join(' ')}\n`);

    // const debugNamespace = options.debug === true
    //   ? 'Eleventy*'
    //   : `Eleventy:${options.debug}`;
    const debugNamespace: string = options.debug === true
      ? 'Eleventy*'
      : typeof options.debug === 'string'
        ? options.debug
            .split(',')
            .map((ns: string) => ns.trim())
            .filter(Boolean)
            .map((ns: string) => ns.includes('Eleventy:') ? ns : (ns === 'Eleventy' ? 'Eleventy' : `Eleventy:${ns}`))
            .join(',')
        : '';
    console.log(`Debug namespace: ${debugNamespace}\n`);

    const envVars = {
      ...process.env,
      ...(options.dev && { ITSSHOPS_DEBUG: 'true' }),
      ...(options.mode === 'preview'     && { IS_PREVIEW: 'true' }),
      ...(options.mode === 'maintenance' && { MAINTENANCE: 'true' }),
      ...(options.debug && { DEBUG: debugNamespace })
    };
    // 4. Spawn the process
    const child = spawn('node', nodeArgs, { 
      stdio: 'inherit', 
      shell: true,
      cwd: root,
      env: envVars
    });

    child.on('close', (code) => {
      if (code === 0) {
        console.log(`\n✨ Eleventy completed successfully!`);
      } else {
        console.log(`\n⚠️ Build failed with code ${code}`);
        process.exit(code);
      }
    });
  });

program
  .command('netlify')
  .description('🚀 Start netlify dev')
  .action(() => {
    console.log(`\n📦 ITSSHOPS | Starting netlify functions...\n`);

    // 2. Handle Env File Logic
    const root = process.cwd();
    console.log(`🛠️  Running: netlify dev\n`);

    const child = spawn('netlify', ['dev'], {
      stdio: 'inherit',
      shell: true,
      cwd: root,
      env: {
        ...process.env,
        URL: process.env.URL || 'http://localhost:8888',
      },
    });

    child.on('error', (err) => {
      console.error('❌ Failed to start Netlify. Is it installed globally?');
      console.error(err);
    });
  });

const NETLIFY_TOML = `[build]
command = "npm run build"
publish = "dist"

[dev]
command = "npm run dev"
dist = "dist"
autoLaunch = false
envFiles = [ ".env" ]

[functions]
  [functions.preview]
  included_files = [
    "src/**",
    "eleventy.config.mts",
    "itsshops.config.mts",
    "node_modules/**"
  ]
`

program
  .command('init')
  .description('Scaffold required config files for a new project')
  .option('--force', 'Overwrite existing files')
  .action((options) => {
    console.log(`\n📦 ITSSHOPS | init...\n`);
    const root = process.cwd();

    const files: [string, string][] = [
      ['netlify.toml', NETLIFY_TOML],
    ]

    for (const [filename, content] of files) {
      const dest = path.join(root, filename)
      if (fs.existsSync(dest) && !options.force) {
        console.log(`  ⏭ Skipped ${filename} (already exists — use --force to overwrite)`)
      } else {
        fs.writeFileSync(dest, content, 'utf-8')
        console.log(`  ✔ Written ${filename}`)
      }
    }
  });

program
  .command('clean')
  .description('🚀 Clean files and folders')
  .action(() => {
    console.log(`\n📦 ITSSHOPS | clean files...\n`);

    const foldersToClean = [
      'dist',
      'src/_includes/css',
      'src/_includes/scripts',
    ];

    const root = process.cwd();
    foldersToClean.forEach(folder => {
      const fullPath = path.join(root, folder);
      
      // fs.rmSync with recursive + force is the native 'rimraf'
      if (fs.existsSync(fullPath)) {
        fs.rmSync(fullPath, { recursive: true, force: true });
        console.log(`  ✔ Removed ${folder}`);
      }
    });
  });

// ── Sanity commands ────────────────────────────────────────────────────────────

const sanity = program
  .command('sanity')
  .description('Sanity data operations')
  .option('-e, --env <path>', 'Path to environment file', '.env');

// Fills process.env from the env file; variables already set in the shell win (like node --env-file).
function loadEnv(envFile: string = '.env') {
  const root = process.cwd();
  const envPath = path.resolve(root, envFile);
  if (!fs.existsSync(envPath)) {
    // Same as `eleventy`: a missing default .env is fine, a missing custom file is an error
    if (envFile !== '.env') {
      console.error(`❌ Error: Env file not found at ${envPath}`);
      process.exit(1);
    }
    return;
  }
  // stderr, so `sanity query` output stays pipeable JSON
  console.error(`✅ Env loaded: ${envFile}`);
  const content = fs.readFileSync(envPath, 'utf-8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = value;
    } else if (key.startsWith('SANITY_') && process.env[key] !== value) {
      // Shell wins — say so, or `-e .env.production` could silently hit another dataset
      console.error(`⚠️  ${key} from the shell overrides ${envFile}`);
    }
  }
}

// Without a perspective, apiVersion (≥ v2025-02-19) reads `published`: drafts (`drafts.…`) and release
// versions (`versions.…`) are invisible. `delete` reads `raw` so it removes them too.
async function getSanityClient(perspective?: 'raw') {
  const { createClient } = await import('@sanity/client');
  const projectId = process.env.SANITY_PROJECT_ID;
  const dataset = process.env.SANITY_DATASET;
  const token = process.env.SANITY_TOKEN;
  if (!projectId || !dataset || !token) {
    console.error('Missing SANITY_PROJECT_ID, SANITY_DATASET, or SANITY_TOKEN in environment');
    process.exit(1);
  }
  console.error(`Sanity: ${projectId} / ${dataset}\n`);
  return createClient({
    projectId,
    dataset,
    token,
    apiVersion: sanityApiVersion,
    useCdn: false,
    ...(perspective && { perspective }),
  });
}

sanity
  .command('query')
  .description('Run a GROQ query')
  .argument('<groq>', 'GROQ query string')
  .action(async (groq: string, _options, command: Command) => {
    loadEnv(command.optsWithGlobals().env);
    const client = await getSanityClient();
    const result = await client.fetch(groq);
    console.log(JSON.stringify(result, null, 2));
  });

sanity
  .command('delete')
  .description('Delete documents by type')
  .argument('<types>', 'Comma-separated document types (e.g. orderMeta,order)')
  .option('--dry-run', 'Show what would be deleted without deleting')
  .option('-y, --yes', 'Skip the confirmation prompt (for scripts)')
  .action(async (types: string, options: { dryRun?: boolean; yes?: boolean }, command: Command) => {
    loadEnv(command.optsWithGlobals().env);
    // raw: also the drafts / release versions of those types — else they'd survive the delete
    const client = await getSanityClient('raw');
    const dataset = process.env.SANITY_DATASET!;
    const typeList = types.split(',').map(t => t.trim()).filter(Boolean);

    const ids: string[] = [];
    for (const type of typeList) {
      const typeIds: string[] = await client.fetch(`*[_type == $type]._id`, { type });
      const unpublished = typeIds.filter((id) => id.startsWith('drafts.') || id.startsWith('versions.')).length;
      console.log(`${type}: ${typeIds.length} document(s)${unpublished ? ` (incl. ${unpublished} draft/version)` : ''}`);
      ids.push(...typeIds);
    }

    if (options.dryRun || ids.length === 0) return;

    if (!options.yes) {
      if (!process.stdin.isTTY) {
        console.error('❌ Refusing to delete without a terminal to confirm — pass --yes');
        process.exit(1);
      }
      const { createInterface } = await import('node:readline/promises');
      const rl = createInterface({ input: process.stdin, output: process.stderr });
      // Ctrl+C / Ctrl+D reject the question — treat like a wrong answer
      const answer = await rl
        .question(`\nDelete ${ids.length} document(s) from "${dataset}"? Type the dataset name to confirm: `)
        .catch(() => '');
      rl.close();
      if (answer.trim() !== dataset) {
        console.error('Aborted — nothing deleted.');
        process.exit(1);
      }
    }

    // One transaction: all or nothing, and referrers/referenced docs may be deleted together in
    // any order (a ref error aborts the whole delete instead of leaving it half done).
    const tx = client.transaction();
    for (const id of ids) tx.delete(id);
    try {
      await tx.commit();
    } catch (err) {
      console.error(`❌ Delete failed — nothing deleted: ${(err as Error).message}`);
      process.exit(1);
    }
    console.log(`\n🗑️  Deleted ${ids.length} document(s) from "${dataset}"`);
  });

sanity
  .command('migrate-discounts')
  .description('Migrate coupons, product free shipping and orders to the discounts model (core-back 7 / core-front 6)')
  .option('--dry-run', 'Print what each step would change and the check results; write nothing')
  .option('-y, --yes', 'Skip the confirmation prompt (for scripts)')
  .option('--locales <list>', 'Locales of the generated titles, default locale first', 'de,en')
  .action(async (options: { dryRun?: boolean; yes?: boolean; locales: string }, command: Command) => {
    loadEnv(command.optsWithGlobals().env);
    // raw: the preflight must see drafts (the default `published` read hides them)
    const client = await getSanityClient('raw');
    const dataset = process.env.SANITY_DATASET!;
    const { planDiscountMigration, applyDiscountMigration, describeDiscountMigration } =
      await import('../netlify/lib/discount-migration-run');
    const locales = options.locales.split(',').map(l => l.trim()).filter(Boolean);

    const plan = await planDiscountMigration(client as never, { locales });
    for (const line of describeDiscountMigration(plan)) console.log(line);
    if (plan.problems.length > 0) {
      console.error(`\n❌ ${plan.problems.length} problem(s) — nothing written:`);
      for (const p of plan.problems) console.error(`   ${p}`);
      process.exit(1);
    }
    const nothingToDo = plan.coupons.length === 0 && !plan.productFreeShipping
      && plan.variantsToUnset.length === 0 && plan.orders.length === 0;
    if (nothingToDo) {
      console.log('\nNothing to migrate.');
      return;
    }
    if (options.dryRun) return;

    if (!options.yes) {
      if (!process.stdin.isTTY) {
        console.error('❌ Refusing to migrate without a terminal to confirm — pass --yes');
        process.exit(1);
      }
      const { createInterface } = await import('node:readline/promises');
      const rl = createInterface({ input: process.stdin, output: process.stderr });
      const answer = await rl
        .question(`\nMigrate "${dataset}"? Type the dataset name to confirm: `)
        .catch(() => '');
      rl.close();
      if (answer.trim() !== dataset) {
        console.error('Aborted — nothing written.');
        process.exit(1);
      }
    }

    try {
      await applyDiscountMigration(client as never, plan);
    } catch (err) {
      // Every coupon / order is its own transaction: what ran is done; re-run to finish.
      console.error(`❌ Migration stopped: ${(err as Error).message} — run it again (idempotent)`);
      process.exit(1);
    }
    console.log(`\n✅ Migrated "${dataset}" — run again after the frontend publish to catch stragglers`);
  });

sanity
  .command('migrate-pricing')
  .description('Discount periods datetime → date and compare-at price removed (core-front 7 / core-back 8)')
  .option('--dry-run', 'Print every change; write nothing')
  .option('-y, --yes', 'Skip the confirmation prompt (for scripts)')
  .action(async (options: { dryRun?: boolean; yes?: boolean }, command: Command) => {
    loadEnv(command.optsWithGlobals().env);
    // raw: drafts and release versions are migrated too (the default `published` read hides them)
    const client = await getSanityClient('raw');
    const dataset = process.env.SANITY_DATASET!;
    const { resolveTimeZone } = await import('../shared/dates');
    const { planPricingMigration, applyPricingMigration, describePricingMigration } =
      await import('../netlify/lib/pricing-migration-run');

    const plan = await planPricingMigration(client as never, { timeZone: resolveTimeZone(process.env.SHOP_TIMEZONE) });
    for (const line of describePricingMigration(plan)) console.log(line);
    if (plan.patches.length === 0) {
      console.log('\nNothing to do.');
      return;
    }
    if (options.dryRun) return;

    if (!options.yes) {
      if (!process.stdin.isTTY) {
        console.error('❌ Refusing to migrate without a terminal to confirm — pass --yes');
        process.exit(1);
      }
      const { createInterface } = await import('node:readline/promises');
      const rl = createInterface({ input: process.stdin, output: process.stderr });
      const answer = await rl
        .question(`\nMigrate "${dataset}"? Type the dataset name to confirm: `)
        .catch(() => '');
      rl.close();
      if (answer.trim() !== dataset) {
        console.error('Aborted — nothing written.');
        process.exit(1);
      }
    }

    try {
      await applyPricingMigration(client as never, plan);
    } catch (err) {
      // Each chunk is its own transaction: what ran is done; re-run to finish.
      console.error(`❌ Migration stopped: ${(err as Error).message} — run it again (idempotent)`);
      process.exit(1);
    }
    console.log(`\n✅ Migrated "${dataset}" (${plan.patches.length} document(s))`);
  });

sanity
  .command('vinofact-vintages')
  .description('Refresh wine.vintage of VinoFact wine variants from VinoFact (year / N.V. + shopSettings.showNonVintage)')
  .option('--dry-run', 'Print every change; write nothing')
  .option('-y, --yes', 'Skip the confirmation prompt (for scripts)')
  .action(async (options: { dryRun?: boolean; yes?: boolean }, command: Command) => {
    loadEnv(command.optsWithGlobals().env);
    const accessToken = process.env.VINOFACT_API_TOKEN;
    const profileSlug = process.env.VINOFACT_PROFILE_SLUG;
    if (!accessToken || !profileSlug) {
      console.error('❌ VINOFACT_API_TOKEN and VINOFACT_PROFILE_SLUG must be set (env file or shell)');
      process.exit(1);
    }
    // raw: drafts and release versions too — the field is read-only in the Studio, so nothing
    // else can fix them
    const client = await getSanityClient('raw');
    const dataset = process.env.SANITY_DATASET!;
    const { fetchVinofactVintages } = await import('../data/vinofact');
    const { planVinofactVintages, applyVinofactVintages, describeVinofactVintages } =
      await import('../netlify/lib/vinofact-vintages-run');
    const integration = { endpoint: process.env.VINOFACT_API_URL, accessToken, profileSlug };

    let plan;
    try {
      plan = await planVinofactVintages(client as never, {
        fetchVintages: (ids) => fetchVinofactVintages(integration, ids),
      });
    } catch (err) {
      console.error(`❌ ${(err as Error).message}`);
      process.exit(1);
    }
    for (const line of describeVinofactVintages(plan)) console.log(line);
    if (plan.patches.length === 0) {
      console.log('\nNothing to do.');
      return;
    }
    if (options.dryRun) return;

    if (!options.yes) {
      if (!process.stdin.isTTY) {
        console.error('❌ Refusing to write without a terminal to confirm — pass --yes');
        process.exit(1);
      }
      const { createInterface } = await import('node:readline/promises');
      const rl = createInterface({ input: process.stdin, output: process.stderr });
      const answer = await rl
        .question(`\nUpdate ${plan.patches.length} vintage(s) in "${dataset}"? Type the dataset name to confirm: `)
        .catch(() => '');
      rl.close();
      if (answer.trim() !== dataset) {
        console.error('Aborted — nothing written.');
        process.exit(1);
      }
    }

    try {
      await applyVinofactVintages(client as never, plan);
    } catch (err) {
      // Each chunk is its own transaction: what ran is done; re-run to finish.
      console.error(`❌ Stopped: ${(err as Error).message} — run it again (idempotent)`);
      process.exit(1);
    }
    console.log(`\n✅ Updated ${plan.patches.length} vintage(s) in "${dataset}" — rebuild the site`);
  });

sanity
  .command('count')
  .description('Count documents by type')
  .argument('<types>', 'Comma-separated document types')
  .action(async (types: string, _options, command: Command) => {
    loadEnv(command.optsWithGlobals().env);
    const client = await getSanityClient();
    const typeList = types.split(',').map(t => t.trim()).filter(Boolean);

    for (const type of typeList) {
      const count: number = await client.fetch(`count(*[_type == $type])`, { type });
      console.log(`${type}: ${count}`);
    }
  });

program.parse();