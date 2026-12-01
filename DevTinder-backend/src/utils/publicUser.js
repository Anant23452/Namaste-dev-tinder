// Keep the API contract explicit. Never serialize a database user directly.
const PUBLIC_USER_FIELDS = [
  "_id", "firstName", "lastName", "emailId", "age", "gender",
  "photoUrl", "about", "skills", "createdAt", "updatedAt",
];

const toPublicUser = (user) => Object.fromEntries(
  PUBLIC_USER_FIELDS
    .filter((field) => user[field] !== undefined)
    .map((field) => [field, user[field]])
);

module.exports = { toPublicUser };
