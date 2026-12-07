// Takes the plans from the Android app: reads the JSON its unit tests export, checks it and
// writes src/seeds/seeds.json. Run in workout-warden first:
//   ./gradlew :app:testDebugUnitTest --tests 'com.workoutwarden.seeds.SeedExportTest'
// then here: bun scripts/import-seeds.ts [path to seeds.json]
import { parseSeedBundle } from '../src/seeds/validate';

const source = process.argv[2] ?? '../workout-warden/app/build/seed-export/seeds.json';
const file = Bun.file(source);
if (!(await file.exists())) {
  console.error(`not found: ${source}\nRun the SeedExportTest in workout-warden first (see the top of this script).`);
  process.exit(1);
}
const bundle = parseSeedBundle(JSON.parse(await file.text()));
await Bun.write('src/seeds/seeds.json', JSON.stringify(bundle, null, 1) + '\n');
console.log(`seeds revision ${bundle.seedRevision}: ${bundle.plans.length} plans (${bundle.plans.map((p) => p.slug).join(', ')}), `
  + `${bundle.exercises.length} exercises, ${bundle.activities.length} activities`);
