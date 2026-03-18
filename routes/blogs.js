const express = require('express');
const router = express.Router();
const Blog = require('../models/Blog');
const { protect } = require('../middleware/auth');
const { catchAsync } = require('../middleware/errorHandler');

// ─── GET /api/blogs ───────────────────────────────────────────────────────────
// Get all published blogs (public) with filtering, pagination, search
router.get('/', catchAsync(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    category,
    search,
    tag,
    featured,
    status = 'published', // public gets only published by default
    sort = '-publishedAt',
  } = req.query;

  // Build query
  const query = {};

  // If not admin request, force published status
  const isAdminRequest = req.headers['x-admin-request'] === 'true';
  if (!isAdminRequest) {
    query.status = 'published';
  } else if (status !== 'all') {
    query.status = status;
  }

  if (category) query.categorySlug = category;
  if (featured === 'true') query.featured = true;
  if (tag) query.tags = { $in: [tag.toLowerCase()] };

  // Full-text search
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { excerpt: { $regex: search, $options: 'i' } },
      { tags: { $in: [search.toLowerCase()] } },
    ];
  }

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const total = await Blog.countDocuments(query);

  const blogs = await Blog.find(query)
    .populate('author', 'name avatar')
    .sort(sort)
    .skip(skip)
    .limit(parseInt(limit))
    .lean();

  res.json({
    success: true,
    count: blogs.length,
    total,
    totalPages: Math.ceil(total / parseInt(limit)),
    currentPage: parseInt(page),
    blogs,
  });
}));

// ─── GET /api/blogs/admin ─────────────────────────────────────────────────────
// Get all blogs for admin (all statuses)
router.get('/admin', protect, catchAsync(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    status,
    category,
    search,
    sort = '-createdAt',
  } = req.query;

  const query = {};
  if (status && status !== 'all') query.status = status;
  if (category) query.categorySlug = category;
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { excerpt: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const total = await Blog.countDocuments(query);

  const blogs = await Blog.find(query)
    .populate('author', 'name avatar')
    .sort(sort)
    .skip(skip)
    .limit(parseInt(limit))
    .lean();

  // Get stats
  const stats = await Blog.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]);

  const statsMap = { published: 0, draft: 0, archived: 0, total: 0 };
  stats.forEach(s => {
    statsMap[s._id] = s.count;
    statsMap.total += s.count;
  });

  res.json({
    success: true,
    count: blogs.length,
    total,
    totalPages: Math.ceil(total / parseInt(limit)),
    currentPage: parseInt(page),
    stats: statsMap,
    blogs,
  });
}));

// ─── GET /api/blogs/:slug ─────────────────────────────────────────────────────
// Get single blog by slug (public)
router.get('/:slug', catchAsync(async (req, res) => {
  const blog = await Blog.findOne({ slug: req.params.slug })
    .populate('author', 'name avatar bio role');

  if (!blog) {
    return res.status(404).json({ success: false, message: 'Blog post not found' });
  }

  // Increment views
  await Blog.findByIdAndUpdate(blog._id, { $inc: { views: 1 } });

  // Get related posts
  const related = await Blog.find({
    categorySlug: blog.categorySlug,
    _id: { $ne: blog._id },
    status: 'published',
  })
    .limit(3)
    .select('title slug excerpt coverImage category publishedAt readTime')
    .lean();

  res.json({
    success: true,
    blog,
    related,
  });
}));

// ─── POST /api/blogs ──────────────────────────────────────────────────────────
// Create new blog (protected)
router.post('/', protect, catchAsync(async (req, res) => {
  const {
    title, excerpt, content, coverImage,
    category, tags, status, featured,
    metaTitle, metaDescription,
  } = req.body;

  if (!title || !excerpt || !content || !category) {
    return res.status(400).json({
      success: false,
      message: 'Title, excerpt, content and category are required',
    });
  }

  const blog = await Blog.create({
    title,
    excerpt,
    content,
    coverImage: coverImage || '',
    category,
    tags: tags || [],
    status: status || 'draft',
    featured: featured || false,
    author: req.user._id,
    authorName: req.user.name,
    authorAvatar: req.user.avatar || '',
    metaTitle: metaTitle || title,
    metaDescription: metaDescription || excerpt,
  });

  res.status(201).json({
    success: true,
    message: 'Blog post created successfully',
    blog,
  });
}));

// ─── PUT /api/blogs/:id ───────────────────────────────────────────────────────
// Update blog (protected)
router.put('/:id', protect, catchAsync(async (req, res) => {
  let blog = await Blog.findById(req.params.id);

  if (!blog) {
    return res.status(404).json({ success: false, message: 'Blog post not found' });
  }

  // Only author or admin can update
  if (blog.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Not authorized to update this post' });
  }

  const {
    title, excerpt, content, coverImage,
    category, tags, status, featured,
    metaTitle, metaDescription,
  } = req.body;

  // Update fields
  if (title !== undefined) blog.title = title;
  if (excerpt !== undefined) blog.excerpt = excerpt;
  if (content !== undefined) blog.content = content;
  if (coverImage !== undefined) blog.coverImage = coverImage;
  if (category !== undefined) blog.category = category;
  if (tags !== undefined) blog.tags = tags;
  if (status !== undefined) blog.status = status;
  if (featured !== undefined) blog.featured = featured;
  if (metaTitle !== undefined) blog.metaTitle = metaTitle;
  if (metaDescription !== undefined) blog.metaDescription = metaDescription;

  await blog.save();

  res.json({
    success: true,
    message: 'Blog post updated successfully',
    blog,
  });
}));

// ─── PATCH /api/blogs/:id/status ─────────────────────────────────────────────
// Quick status update (publish/draft/archive)
router.patch('/:id/status', protect, catchAsync(async (req, res) => {
  const { status } = req.body;

  if (!['draft', 'published', 'archived'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status value' });
  }

  const blog = await Blog.findByIdAndUpdate(
    req.params.id,
    { status, ...(status === 'published' && !blog?.publishedAt ? { publishedAt: new Date() } : {}) },
    { new: true }
  );

  if (!blog) {
    return res.status(404).json({ success: false, message: 'Blog post not found' });
  }

  res.json({ success: true, message: `Blog ${status} successfully`, blog });
}));

// ─── DELETE /api/blogs/:id ────────────────────────────────────────────────────
// Delete blog (protected)
router.delete('/:id', protect, catchAsync(async (req, res) => {
  const blog = await Blog.findById(req.params.id);

  if (!blog) {
    return res.status(404).json({ success: false, message: 'Blog post not found' });
  }

  // Only author or admin can delete
  if (blog.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Not authorized to delete this post' });
  }

  await blog.deleteOne();

  res.json({ success: true, message: 'Blog post deleted successfully' });
}));

// ─── GET /api/blogs/stats/overview ───────────────────────────────────────────
// Dashboard stats
router.get('/stats/overview', protect, catchAsync(async (req, res) => {
  const [totalBlogs, publishedBlogs, draftBlogs, totalViews] = await Promise.all([
    Blog.countDocuments(),
    Blog.countDocuments({ status: 'published' }),
    Blog.countDocuments({ status: 'draft' }),
    Blog.aggregate([{ $group: { _id: null, total: { $sum: '$views' } } }]),
  ]);

  const recentBlogs = await Blog.find()
    .sort('-createdAt')
    .limit(5)
    .select('title status views createdAt coverImage')
    .lean();

  const topBlogs = await Blog.find({ status: 'published' })
    .sort('-views')
    .limit(5)
    .select('title views publishedAt coverImage')
    .lean();

  res.json({
    success: true,
    stats: {
      totalBlogs,
      publishedBlogs,
      draftBlogs,
      totalViews: totalViews[0]?.total || 0,
    },
    recentBlogs,
    topBlogs,
  });
}));

module.exports = router;
