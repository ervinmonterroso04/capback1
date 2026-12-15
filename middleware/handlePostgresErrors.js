const ERRORS = {
  INVALID_TYPE: "22P02",
  UNIQUE_VIOLATION: "23505",
  FOREIGN_KEY_VIOLATION: "23503",
};

/** Uses PostgreSQL error codes to send slightly better error messages */
export default function handlePostgresErrors(err, req, res, next) {
  switch (err.code) {
    case ERRORS.INVALID_TYPE:
      return res.status(400).send(err.message);
    case ERRORS.UNIQUE_VIOLATION: {
      // e.g. "Key (username)=(foo) already exists." -> "That username is already taken."
      const field = err.detail?.match(/Key \((\w+)\)/)?.[1];
      return res
        .status(400)
        .send(field ? `That ${field} is already taken.` : err.detail);
    }
    case ERRORS.FOREIGN_KEY_VIOLATION:
      return res.status(400).send(err.detail);
    default:
      next(err);
  }
}
