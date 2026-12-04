import { DemoRequest } from './demoRequest.model.js';

export class PersistenceUnavailableError extends Error {}
export class DuplicateSubmissionError extends Error {}

export const demoRequestRepository = {
  async create(data) {
    try {
      // autoIndex is disabled: refuse writes until the required race-safe index exists.
      const indexes = await DemoRequest.collection.indexes();
      const safeIndex = indexes.some((index) => {
        const filter = index.partialFilterExpression;
        return index.unique === true && Object.keys(index.key).length === 1 && index.key.submissionKey === 1 &&
          (!filter || (Object.keys(filter).length === 1 && filter.submissionKey?.$type === 'string' && Object.keys(filter.submissionKey).length === 1));
      });
      if (!safeIndex) throw new PersistenceUnavailableError();
      await DemoRequest.create(data);
    } catch (error) {
      if (error?.code === 11000) throw new DuplicateSubmissionError();
      throw new PersistenceUnavailableError();
    }
  },
};
