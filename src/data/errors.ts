// The data is not valid: nothing was saved. Each issue says which field failed and why.
export class ValidationError extends Error {
  readonly issues: { path: string; message: string }[];

  constructor(issues: { path: string; message: string }[]) {
    super(`Invalid data: ${issues.map((issue) => `${issue.path}: ${issue.message}`).join("; ")}`);
    this.name = "ValidationError";
    this.issues = issues;
  }
}

// The data points to a record that does not exist, such as an execution of a missing protocol.
export class MissingReferenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MissingReferenceError";
  }
}

// The device storage failed (for example, it is full). Nothing was saved.
export class StorageError extends Error {
  constructor(message: string, options: { cause: unknown }) {
    super(message, options);
    this.name = "StorageError";
  }
}
