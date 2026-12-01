const validator = require("validator");

const validateSignUpData = (req) => {
  const { firstName, lastName, emailId, password } = req.body;

  if (typeof firstName !== "string" || !firstName.trim() ||
      typeof lastName !== "string" || !lastName.trim()) {
    throw new Error("Name is not valid!");
  } else if (typeof emailId !== "string" || !validator.isEmail(emailId.trim())) {
    throw new Error("Email is not valid!");
  } else if (typeof password !== "string" ||
             Buffer.byteLength(password, "utf8") > 72 ||
             !validator.isStrongPassword(password)) {
    throw new Error("Please enter a strong Password!");
  }
};

const validateEditProfileData = (req) => {
  const allowedEditFields = [
    "firstName",
    "lastName",
    "emailId",
    "photoUrl",
    "gender",
    "age",
    "about",
    "skills",
  ];

  const isEditAllowed = Object.keys(req.body).every((field) =>
    allowedEditFields.includes(field)
  );

  return isEditAllowed;
};

module.exports = {
  validateSignUpData,
  validateEditProfileData,
};
