const mongoose = require('mongoose');
const slugify = require('slugify');

const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Category name is required'],
    unique: true,
    trim: true,
    maxlength: [50, 'Name cannot exceed 50 characters'],
  },
  slug: {
    type: String,
    unique: true,
    lowercase: true,
  },
  description: {
    type: String,
    default: '',
    maxlength: [300, 'Description cannot exceed 300 characters'],
  },
  icon: {
    type: String,
    default: '📝',
  },
  color: {
    type: String,
    default: '#4F46E5',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
});

// Auto-generate slug
categorySchema.pre('save', function (next) {
  if (this.isModified('name') || !this.slug) {
    this.slug = slugify(this.name, { lower: true, strict: true });
  }
  next();
});

// Virtual for blog count
categorySchema.virtual('blogCount', {
  ref: 'Blog',
  localField: 'slug',
  foreignField: 'categorySlug',
  count: true,
});

module.exports = mongoose.model('Category', categorySchema);
