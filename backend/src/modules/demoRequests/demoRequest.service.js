export function createDemoRequestService({ repository }) {
  return {
    async submit(data, key) {
      return repository.create({ ...data, submissionKey: key });
    },
  };
}
