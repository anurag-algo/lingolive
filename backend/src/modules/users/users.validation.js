import Joi from "joi";

const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export const updateProfileSchema = Joi.object({
  fullName: Joi.string().trim().min(2).max(60).optional(),
  username: Joi.string()
    .trim()
    .lowercase()
    .min(3)
    .max(30)
    .pattern(/^[a-z0-9_]+$/)
    .optional()
    .messages({
      "string.pattern.base": "Username can only contain letters, numbers, and underscores",
    }),
  bio: Joi.string().max(300).allow("").optional(),
  nativeLanguage: Joi.string().optional(),
  learningLanguage: Joi.string().optional(),
  languageLevel: Joi.string().valid(...CEFR_LEVELS).optional(),
  location: Joi.string().max(100).allow("").optional(),
  interests: Joi.array().items(Joi.string().max(30)).max(10).optional(),
  profilePic: Joi.string().uri().allow("").optional(),
});
