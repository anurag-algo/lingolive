import Joi from "joi";

const passwordRule = Joi.string()
  .min(6)
  .max(100)
  .required()
  .messages({
    "string.min": "Password must be at least 6 characters",
    "any.required": "Password is required",
  });

export const signupSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(60).required().messages({
    "string.min": "Full name must be at least 2 characters",
    "any.required": "Full name is required",
  }),
  email: Joi.string().email().required().messages({
    "string.email": "Please provide a valid email address",
    "any.required": "Email is required",
  }),
  password: passwordRule,
});

export const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

export const onboardingSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(60).required(),
  username: Joi.string()
    .trim()
    .lowercase()
    .min(3)
    .max(30)
    .pattern(/^[a-z0-9_]+$/)
    .required()
    .messages({
      "string.pattern.base": "Username can only contain letters, numbers, and underscores",
    }),
  bio: Joi.string().max(300).allow("").optional(),
  nativeLanguage: Joi.string().required().messages({
    "any.required": "Native language is required",
  }),
  learningLanguage: Joi.string().required().messages({
    "any.required": "Learning language is required",
  }),
  languageLevel: Joi.string()
    .valid("A1", "A2", "B1", "B2", "C1", "C2")
    .required(),
  location: Joi.string().max(100).allow("").optional(),
  interests: Joi.array().items(Joi.string().max(30)).max(10).optional(),
  profilePic: Joi.string().uri().allow("").optional(),
});

/**
 * Middleware factory — validates req.body against a Joi schema.
 */
export const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body, { abortEarly: false });
  if (error) {
    const messages = error.details.map((d) => d.message).join("; ");
    return res.status(400).json({ success: false, message: messages });
  }
  next();
};
