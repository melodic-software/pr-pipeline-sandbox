export const reviewers = {
  simulated: ({ hub, branch, file }) => ({
    async review() {
      const { limited, resetsAt } = JSON.parse(await hub.readFile(branch, file));
      return limited
        ? { refused: true, resetsAt: resetsAt ? Date.parse(resetsAt) : undefined }
        : { refused: false };
    },
  }),
};
