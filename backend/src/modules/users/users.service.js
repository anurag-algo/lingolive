import User from "../../models/User.js";
import AppError from "../../shared/utils/AppError.js";

/**
 * Searches and discovers users matching criteria, excluding friends,
 * blocked users, and self. Supports pagination and server-side filtering.
 */
export async function getRecommendedUsers(currentUser, filters = {}) {
  const {
    nativeLanguage,
    learningLanguage,
    languageLevel,
    search,
    page = 1,
    limit = 30,
  } = filters;

  const blocked = currentUser.blockedUsers || [];

  // Base exclusion filter
  const query = {
    $and: [
      { _id: { $ne: currentUser._id } },
      { _id: { $nin: currentUser.friends } },
      { _id: { $nin: blocked } },
      { blockedUsers: { $nin: [currentUser._id] } },
      { isOnboarded: true },
    ],
  };

  // Optional criteria
  if (nativeLanguage) {
    query.$and.push({ nativeLanguage: nativeLanguage.toLowerCase() });
  }

  if (learningLanguage) {
    query.$and.push({ learningLanguage: learningLanguage.toLowerCase() });
  }

  if (languageLevel) {
    query.$and.push({ languageLevel });
  }

  if (search) {
    const searchRegex = new RegExp(search.trim(), "i");
    query.$and.push({
      $or: [
        { fullName: searchRegex },
        { username: searchRegex },
        { bio: searchRegex },
        { interests: searchRegex },
      ],
    });
  }

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const parsedLimit = parseInt(limit);

  const [users, total] = await Promise.all([
    User.find(query)
      .select("-password -blockedUsers")
      .sort({ isOnline: -1, xp: -1, createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit),
    User.countDocuments(query),
  ]);

  return {
    users,
    total,
    page: parseInt(page),
    pages: Math.ceil(total / parsedLimit),
  };
}

export async function getUserById(userId) {
  const user = await User.findById(userId).select(
    "-password -blockedUsers -friends"
  );
  if (!user) throw new AppError("User not found.", 404);
  return user;
}

export async function updateUserProfile(userId, profileData) {
  const { username, ...rest } = profileData;

  if (username) {
    const taken = await User.findOne({ username, _id: { $ne: userId } });
    if (taken) throw new AppError("Username is already taken.", 400);
  }

  const updated = await User.findByIdAndUpdate(
    userId,
    { ...(username && { username }), ...rest },
    { new: true, runValidators: true }
  ).select("-password");

  if (!updated) throw new AppError("User not found.", 404);
  return updated;
}
