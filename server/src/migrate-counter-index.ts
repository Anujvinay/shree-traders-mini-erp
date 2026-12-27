import 'dotenv/config';
import mongoose from 'mongoose';
type IndexMetadata = {
  name?: string;
  key: Record<string, unknown>;
  unique?: boolean;
  sparse?: boolean;
  partialFilterExpression?: unknown;
};

const target = process.env.COUNTER_MIGRATION_TARGET || 'test';
const uri = target === 'development' ? process.env.MONGODB_URI : process.env.MONGODB_TEST_URI;
const expectedDatabase = target === 'development' ? 'shree_traders_erp' : 'shree_traders_erp_test';
if (!uri)
  throw new Error(`${target === 'development' ? 'MONGODB_URI' : 'MONGODB_TEST_URI'} is required`);
await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
try {
  if (mongoose.connection.name !== expectedDatabase)
    throw new Error(`Refusing counter-index migration outside ${expectedDatabase}`);
  const collection = mongoose.connection.collection('counters');
  const beforeIndexes = await collection.indexes();
  const beforeDocs = await collection
    .find({}, { projection: { _id: 1, name: 1, year: 1, value: 1 } })
    .sort({ _id: 1 })
    .toArray();
  const invalid = beforeDocs.filter(
    (doc) =>
      typeof doc.name !== 'string' ||
      !doc.name ||
      !Number.isInteger(doc.year) ||
      !Number.isInteger(doc.value) ||
      doc.value < 0,
  );
  const combinations = new Set<string>();
  const duplicates = beforeDocs.filter((doc) => {
    const key = `${doc.name}:${doc.year}`;
    if (combinations.has(key)) return true;
    combinations.add(key);
    return false;
  });
  if (invalid.length) throw new Error(`Invalid counter documents detected: ${invalid.length}`);
  if (duplicates.length)
    throw new Error(`Duplicate name/year counter documents detected: ${duplicates.length}`);
  const isExactCompound = (index: IndexMetadata) =>
    index.name === 'name_1_year_1' &&
    index.unique === true &&
    !index.sparse &&
    !index.partialFilterExpression &&
    JSON.stringify(index.key) === '{"name":1,"year":1}';
  const isObsolete = (index: IndexMetadata) =>
    index.name === 'name_1' &&
    index.unique === true &&
    !index.sparse &&
    !index.partialFilterExpression &&
    JSON.stringify(index.key) === '{"name":1}';
  const obsolete = beforeIndexes.find(isObsolete);
  const existingCompound = beforeIndexes.find(isExactCompound);
  if (!existingCompound)
    await collection.createIndex({ name: 1, year: 1 }, { unique: true, name: 'name_1_year_1' });
  const afterCreateIndexes = await collection.indexes();
  const replacement = afterCreateIndexes.find(isExactCompound);
  if (!replacement)
    throw new Error('Compound replacement index was not verified; obsolete index was retained');
  if (obsolete) await collection.dropIndex(obsolete.name!);
  const afterIndexes = await collection.indexes();
  const afterDocs = await collection
    .find({}, { projection: { _id: 1, name: 1, year: 1, value: 1 } })
    .sort({ _id: 1 })
    .toArray();
  const beforeComparable = JSON.stringify(
    beforeDocs.map((doc) => ({ ...doc, _id: doc._id.toString() })),
  );
  const afterComparable = JSON.stringify(
    afterDocs.map((doc) => ({ ...doc, _id: doc._id.toString() })),
  );
  if (beforeComparable !== afterComparable)
    throw new Error('Counter documents changed during migration');
  const finalCompound = afterIndexes.find(isExactCompound);
  if (!finalCompound) throw new Error('Final compound index verification failed');
  if (afterIndexes.some((index) => index.name === 'name_1' && index.unique === true))
    throw new Error('Obsolete name-only index remains');
  console.log(
    JSON.stringify({
      database: mongoose.connection.name,
      target,
      beforeIndexes,
      beforeCounters: beforeDocs.map((doc) => ({
        id: doc._id.toString(),
        name: doc.name,
        year: doc.year,
        value: doc.value,
      })),
      duplicateNameYearCount: duplicates.length,
      invalidCounterCount: invalid.length,
      createdCompound: !existingCompound,
      droppedObsolete: !!obsolete,
      afterIndexes,
      afterCountersPreserved: beforeComparable === afterComparable,
    }),
  );
} finally {
  await mongoose.disconnect();
}
