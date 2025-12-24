class APIFeatures {
  constructor(query, queryString) {
    this.query = query;
    this.queryString = queryString;
  }

  /**
   * Filter the query based on query parameters
   * @returns {APIFeatures} The current instance for method chaining
   */
  filter() {
    // 1A) Filtering
    const queryObj = { ...this.queryString };
    const excludedFields = ['page', 'sort', 'limit', 'fields'];
    excludedFields.forEach((el) => delete queryObj[el]);

    // 1B) Advanced filtering (gt, gte, lt, lte)
    let queryStr = JSON.stringify(queryObj);
    queryStr = queryStr.replace(/\b(gte|gt|lte|lt)\b/g, (match) => `$${match}`);

    this.query = this.query.find(JSON.parse(queryStr));

    return this;
  }

  /**
   * Sort the query results
   * @returns {APIFeatures} The current instance for method chaining
   */
  sort() {
    if (this.queryString.sort) {
      const sortBy = this.queryString.sort.split(',').join(' ');
      this.query = this.query.sort(sortBy);
    } else {
      // Default sorting
      this.query = this.query.sort('-createdAt');
    }

    return this;
  }

  /**
   * Limit the fields returned in the query results
   * @returns {APIFeatures} The current instance for method chaining
   */
  limitFields() {
    if (this.queryString.fields) {
      const fields = this.queryString.fields.split(',').join(' ');
      this.query = this.query.select(fields);
    } else {
      // Exclude __v field by default
      this.query = this.query.select('-__v');
    }

    return this;
  }

  /**
   * Apply pagination to the query results
   * @returns {APIFeatures} The current instance for method chaining
   */
  paginate() {
    const page = this.queryString.page * 1 || 1;
    const limit = this.queryString.limit * 1 || 100;
    const skip = (page - 1) * limit;

    this.query = this.query.skip(skip).limit(limit);

    return this;
  }

  /**
   * Apply text search on specified fields
   * @param {string[]} fields - Array of field names to search in
   * @returns {APIFeatures} The current instance for method chaining
   */
  search(fields = ['name', 'description', 'cuisineType']) {
    if (this.queryString.q) {
      const searchQuery = this.queryString.q
        .split(' ')
        .map((term) => `"${term}"`)
        .join(' ');
      
      const searchConditions = fields.map(field => ({
        [field]: { $regex: searchQuery, $options: 'i' }
      }));

      this.query = this.query.find({
        $or: searchConditions
      });
    }

    return this;
  }

  /**
   * Filter by price range
   * @returns {APIFeatures} The current instance for method chaining
   */
  filterByPrice() {
    if (this.queryString.price) {
      const priceRanges = {
        'cheap': { $lte: 1 },
        'moderate': { $gt: 1, $lte: 2 },
        'expensive': { $gt: 2, $lte: 3 },
        'luxury': { $gt: 3 }
      };

      if (priceRanges[this.queryString.price]) {
        this.query = this.query.find({
          priceRange: priceRanges[this.queryString.price]
        });
      }
    }

    return this;
  }

  /**
   * Filter by cuisine type
   * @returns {APIFeatures} The current instance for method chaining
   */
  filterByCuisine() {
    if (this.queryString.cuisine) {
      const cuisines = this.queryString.cuisine.split(',');
      this.query = this.query.find({
        cuisineType: { $in: cuisines }
      });
    }

    return this;
  }

  /**
   * Filter by average rating
   * @returns {APIFeatures} The current instance for method chaining
   */
  filterByRating() {
    if (this.queryString.rating) {
      const rating = parseFloat(this.queryString.rating);
      if (!isNaN(rating)) {
        this.query = this.query.find({
          ratingsAverage: { $gte: rating }
        });
      }
    }

    return this;
  }
}

module.exports = APIFeatures;
