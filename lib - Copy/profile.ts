export type UserProfile = {
  fullName: string;
  email: string;
  bio: string;
  location: string;
  phone: string;
  profileImage: string;
  socialLinks: { platform: string; url: string }[];
};
const emptyProfile: UserProfile = { fullName: "", email: "", bio: "", location: "", phone: "", profileImage: "", socialLinks: [] };
function key(userId: string) { return `portifyProfile:${userId}`; }
export function getProfile(userId: string): UserProfile {
  try { return { ...emptyProfile, ...JSON.parse(localStorage.getItem(key(userId)) || "{}") }; }
  catch { return emptyProfile; }
}
export function saveProfile(userId: string, profile: UserProfile) { localStorage.setItem(key(userId), JSON.stringify(profile)); }
