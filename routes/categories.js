const express = require('express');
const router = express.Router();
const Category = require('../models/Category');
const Blog = require('../models/Blog');
const { protect } = require('../middleware/auth');
const { catchAsync } = require('../middleware/errorHandler');

// GET /api/categories - Get all categories (public)
router.get('/', catchAsync(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort('name').lean();

  // Get blog count per category
  const counts = await Blog.aggregate([
    { $match: { status: 'published' } },
    { $group: { _id: '$categorySlug', count: { $sum: 1 } } },
  ]);
  const countMap = {};
  counts.forEach(c => { countMap[c._id] = c.count; });

  const result = categories.map(cat => ({
    ...cat,
    count: countMap[cat.slug] || 0,
  }));

  res.json({ success: true, count: result.length, categories: result });
}));

// GET /api/categories/:slug - Get single category with its blogs
router.get('/:slug', catchAsync(async (req, res) => {
  const category = await Category.findOne({ slug: req.params.slug });
  if (!category) {
    return res.status(404).json({ success: false, message: 'Category not found' });
  }

  const blogs = await Blog.find({ categorySlug: req.params.slug, status: 'published' })
    .sort('-publishedAt')
    .lean();

  res.json({ success: true, category, blogs });
}));

// POST /api/categories - Create category (admin only)
router.post('/', protect, catchAsync(async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Admin access required' });
  }
  const category = await Category.create(req.body);
  res.status(201).json({ success: true, message: 'Category created', category });
}));

// PUT /api/categories/:id - Update category (admin only)
router.put('/:id', protect, catchAsync(async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Admin access required' });
  }
  const category = await Category.findByIdAndUpdate(req.params.id, req.body, {
    new: true, runValidators: true,
  });
  if (!category) {
    return res.status(404).json({ success: false, message: 'Category not found' });
  }
  res.json({ success: true, message: 'Category updated', category });
}));

// DELETE /api/categories/:id - Delete category (admin only)
router.delete('/:id', protect, catchAsync(async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Admin access required' });
  }
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) {
    return res.status(404).json({ success: false, message: 'Category not found' });
  }
  res.json({ success: true, message: 'Category deleted' });
}));

module.exports = router;
