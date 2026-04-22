// Message filtering utility for chat security

// List of offensive words that are not allowed
const OFFENSIVE_WORDS = [
  'criminal',
  'sex',
  'rape',
  'abuse',
  'drug',
  'bomb',
  'kill',
  'hate',
  'racist',
  'sexist',
  'violent'
];

// Allowed domains for links
const ALLOWED_DOMAINS = [
  'w3schools.com',
  'www.w3schools.com',
  'https://w3schools.com',
  'https://www.w3schools.com',
  'http://w3schools.com',
  'http://www.w3schools.com'
];

/**
 * Checks if message contains YouTube links
 */
const containsYouTubeLink = (message) => {
  const youtubePattern = /(https?:\/\/)?(www\.)?(youtube|youtu|youtube-nocookie)\.(com|be)\//i;
  return youtubePattern.test(message);
};

/**
 * Checks if message contains forbidden links (anything that's not w3schools)
 */
const containsForbiddenLinks = (message) => {
  // YouTube links are forbidden
  if (containsYouTubeLink(message)) {
    return true;
  }

  // Check for other suspicious URLs that are not w3schools
  const urlPattern = /(https?:\/\/[^\s]+)/g;
  const urls = message.match(urlPattern);

  if (urls) {
    for (let url of urls) {
      let isAllowed = false;
      for (let domain of ALLOWED_DOMAINS) {
        if (url.includes(domain)) {
          isAllowed = true;
          break;
        }
      }
      if (!isAllowed && url.includes('://')) {
        return true; // Contains a non-w3schools link
      }
    }
  }

  return false;
};

/**
 * Checks if message contains offensive words
 */
const containsOffensiveWords = (message) => {
  const lowerMessage = message.toLowerCase();
  return OFFENSIVE_WORDS.some(word => {
    // Match whole words only
    const regex = new RegExp(`\\b${word}\\b`, 'i');
    return regex.test(lowerMessage);
  });
};

/**
 * Validates message for security compliance
 * Returns object with: { isValid, error }
 */
export const validateMessage = (message) => {
  if (!message || !message.trim()) {
    return { isValid: true, error: null };
  }

  // Check for offensive words
  if (containsOffensiveWords(message)) {
    return {
      isValid: false,
      error: '❌ Message contains offensive content. Please revise and try again.'
    };
  }

  // Check for forbidden links
  if (containsForbiddenLinks(message)) {
    return {
      isValid: false,
      error: '🔗 Only W3Schools links are allowed. YouTube and other external links are not permitted.'
    };
  }

  return { isValid: true, error: null };
};

/**
 * Get list of offensive words (for admin purposes)
 */
export const getOffensiveWordsList = () => {
  return OFFENSIVE_WORDS;
};

/**
 * Get list of allowed domains (for admin purposes)
 */
export const getAllowedDomains = () => {
  return ALLOWED_DOMAINS;
};
