/**
 * User roles and their permissions
 */

const ROLES = {
  CUSTOMER: 'customer',
  RESTAURANT_OWNER: 'restaurant_owner',
  DELIVERY_AGENT: 'delivery_agent',
  ADMIN: 'admin',
};

const ROLE_RANKS = {
  [ROLES.CUSTOMER]: 1,
  [ROLES.DELIVERY_AGENT]: 2,
  [ROLES.RESTAURANT_OWNER]: 3,
  [ROLES.ADMIN]: 100,
};

/**
 * Check if a user has the required role
 * @param {string} userRole - The user's role
 * @param {string} requiredRole - The required role
 * @returns {boolean} True if user has the required role or higher
 */
const hasRole = (userRole, requiredRole) => {
  return ROLE_RANKS[userRole] >= ROLE_RANKS[requiredRole];
};

/**
 * Get all roles
 * @returns {Array} Array of all available roles
 */
const getAllRoles = () => {
  return Object.values(ROLES);
};

/**
 * Get all roles with their display names
 * @returns {Object} Object mapping role codes to display names
 */
const getRoleDisplayNames = () => ({
  [ROLES.CUSTOMER]: 'Customer',
  [ROLES.RESTAURANT_OWNER]: 'Restaurant Owner',
  [ROLES.DELIVERY_AGENT]: 'Delivery Agent',
  [ROLES.ADMIN]: 'Administrator',
});

module.exports = {
  ROLES,
  ROLE_RANKS,
  hasRole,
  getAllRoles,
  getRoleDisplayNames,
};
