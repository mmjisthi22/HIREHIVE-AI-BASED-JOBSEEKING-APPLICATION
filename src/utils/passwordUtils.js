export const MIN_PASSWORD_LENGTH = 8;

export const validatePassword = (password) => {
  if (!password || typeof password !== 'string') {
    return { valid: false, message: 'Password is required.' };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }
  if (password.length > 256) {
    return {
      valid: false,
      message: 'Password must be 256 characters or fewer.',
    };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return {
      valid: false,
      message: 'Password must include at least one letter and one number.',
    };
  }
  return { valid: true, message: '' };
};
