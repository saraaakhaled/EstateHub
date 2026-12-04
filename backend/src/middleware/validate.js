// validate(schema) parses req.body with zod (strips unknown keys => no mass assignment).
module.exports = (schema, source = "body") => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) return next(result.error);
  if (source === "body") req.body = result.data;
  else req.validated = result.data;
  next();
};
