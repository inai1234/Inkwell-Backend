/**
 * Inkwell Database Seeder
 * Run: node seed.js
 * Seeds default admin user, categories, and sample blog posts
 */

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Models
const User = require('./models/User');
const Category = require('./models/Category');
const Blog = require('./models/Blog');

const CATEGORIES = [
  { name: 'Technology', icon: '💻', color: '#4F46E5', description: 'Latest in tech, AI, and software development' },
  { name: 'Design', icon: '🎨', color: '#EC4899', description: 'UI/UX, graphic design, and creative inspiration' },
  { name: 'Lifestyle', icon: '🌿', color: '#22C55E', description: 'Mindful living, wellness, and everyday tips' },
  { name: 'Travel', icon: '✈️', color: '#F97316', description: 'Destinations, travel guides, and adventures' },
  { name: 'Science', icon: '🔬', color: '#3B82F6', description: 'Scientific discoveries and research' },
  { name: 'Health', icon: '🏃', color: '#14B8A6', description: 'Fitness, nutrition, and mental wellbeing' },
];

const SAMPLE_BLOGS = [
  {
    title: 'The Future of Artificial Intelligence in Everyday Life',
    excerpt: 'Explore how AI is revolutionizing the way we work, communicate, and live — and what the next decade holds.',
    content: `<h2>A New Era of Intelligence</h2>
<p>Artificial intelligence is no longer a concept confined to science fiction films or academic research papers. It has quietly woven itself into the fabric of our daily routines — from the moment we unlock our phones with face recognition to the personalized playlists that soundtrack our commutes.</p>
<p>The pace of advancement is breathtaking. Just a few years ago, large language models capable of nuanced conversation were experimental curiosities. Today, they assist millions in drafting emails, writing code, and solving complex problems.</p>
<blockquote>The question is no longer whether AI will transform society, but how we choose to direct that transformation.</blockquote>
<h2>Everyday Integration</h2>
<p>Consider how AI has already embedded itself in our routines. Smart home assistants anticipate our preferences. Navigation apps reroute us around traffic in real time. Medical imaging AI detects anomalies that human eyes might miss.</p>
<ul>
<li>Healthcare diagnostics with superhuman accuracy</li>
<li>Personalized education systems that adapt to each learner</li>
<li>Climate modeling to predict and combat environmental change</li>
<li>Creative tools that collaborate with artists and writers</li>
</ul>
<h2>The Road Ahead</h2>
<p>The next decade promises even more profound integration. Autonomous vehicles will reshape urban planning. AI-assisted drug discovery will accelerate medical breakthroughs. Intelligent tutoring systems will make world-class education accessible to all.</p>`,
    category: 'Technology',
    tags: ['ai', 'technology', 'future', 'machine-learning'],
    coverImage: 'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=1200&h=600&fit=crop',
    status: 'published',
    featured: true,
  },
  {
    title: 'Designing with Purpose: The Principles of Ethical UI',
    excerpt: 'How designers can create interfaces that respect users, promote inclusivity, and avoid dark patterns.',
    content: `<h2>Design Has Consequences</h2>
<p>Every button placement, color choice, and notification timing is a decision with real-world consequences. The field of UX design has long grappled with the responsibility that comes with shaping digital experiences used by billions.</p>
<p>Ethical design isn't just a moral stance — it's increasingly a competitive advantage. Users are growing savvier about manipulation, and brands that respect their audience build deeper loyalty.</p>
<h2>Core Principles</h2>
<ul>
<li><strong>Transparency:</strong> Be clear about what your product does and how it uses data</li>
<li><strong>Inclusivity:</strong> Design for diverse abilities, backgrounds, and contexts</li>
<li><strong>Autonomy:</strong> Give users genuine control over their experience</li>
<li><strong>Honesty:</strong> Avoid dark patterns that trick users into unwanted actions</li>
</ul>
<h2>Dark Patterns to Avoid</h2>
<p>Dark patterns are deceptive UI/UX practices that trick users. Common examples include hidden unsubscribe links, pre-checked consent boxes, and confusing cancellation flows. Identifying and eliminating these from your product is a cornerstone of ethical design.</p>`,
    category: 'Design',
    tags: ['design', 'ux', 'ethics', 'ui'],
    coverImage: 'https://images.unsplash.com/photo-1561070791-2526d30994b5?w=1200&h=600&fit=crop',
    status: 'published',
    featured: false,
  },
  {
    title: 'Finding Flow: A Guide to Deep Work in a Distracted World',
    excerpt: 'Practical strategies for achieving the focused concentration that produces your best work.',
    content: `<h2>The Myth of Multitasking</h2>
<p>We live in an era of perpetual distraction. Notifications, open-plan offices, and the constant connectivity of modern work have made sustained focus increasingly rare — and increasingly valuable.</p>
<p>Cal Newport's concept of "deep work" — cognitively demanding tasks performed in a state of distraction-free concentration — has resonated with millions because it names something we intuitively feel: our best work requires our full attention.</p>
<h2>Building Your Deep Work Practice</h2>
<ul>
<li>Schedule dedicated focus blocks in your calendar</li>
<li>Create a shutdown ritual to clearly end your workday</li>
<li>Embrace boredom — resist the urge to reach for your phone</li>
<li>Train your attention like a muscle through regular practice</li>
</ul>
<blockquote>A deep life is a good life. — Cal Newport</blockquote>`,
    category: 'Lifestyle',
    tags: ['productivity', 'focus', 'lifestyle', 'work'],
    coverImage: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=1200&h=600&fit=crop',
    status: 'published',
    featured: false,
  },
];

async function seed() {
  console.log('\n🌱 Starting Inkwell Database Seed...\n');

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Clear existing data (optional)
    const args = process.argv.slice(2);
    if (args.includes('--fresh')) {
      await Promise.all([User.deleteMany(), Category.deleteMany(), Blog.deleteMany()]);
      console.log('🗑️  Cleared existing data');
    }

    // ─── Create Admin User ───────────────────────────────────────────────────
    let adminUser = await User.findOne({ email: process.env.ADMIN_EMAIL || 'admin@inkwell.com' });
    if (!adminUser) {
      adminUser = await User.create({
        name: 'Admin User',
        email: process.env.ADMIN_EMAIL || 'admin@inkwell.com',
        password: process.env.ADMIN_PASSWORD || 'admin123',
        role: 'admin',
        bio: 'Site administrator and content manager.',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&h=80&fit=crop',
      });
      console.log(`✅ Admin user created: ${adminUser.email}`);
    } else {
      console.log(`ℹ️  Admin user already exists: ${adminUser.email}`);
    }

    // ─── Create Categories ───────────────────────────────────────────────────
    let categoriesCreated = 0;
    for (const cat of CATEGORIES) {
      const existing = await Category.findOne({ name: cat.name });
      if (!existing) {
        await Category.create(cat);
        categoriesCreated++;
      }
    }
    console.log(`✅ Categories: ${categoriesCreated} created, ${CATEGORIES.length - categoriesCreated} already existed`);

    // ─── Create Sample Blog Posts ────────────────────────────────────────────
    let blogsCreated = 0;
    for (const blogData of SAMPLE_BLOGS) {
      const existing = await Blog.findOne({ title: blogData.title });
      if (!existing) {
        await Blog.create({
          ...blogData,
          author: adminUser._id,
          authorName: adminUser.name,
          authorAvatar: adminUser.avatar,
          publishedAt: blogData.status === 'published' ? new Date() : undefined,
        });
        blogsCreated++;
      }
    }
    console.log(`✅ Blog posts: ${blogsCreated} created, ${SAMPLE_BLOGS.length - blogsCreated} already existed`);

    console.log('\n🎉 Seeding complete!\n');
    console.log('─'.repeat(50));
    console.log('📧 Admin Email:', process.env.ADMIN_EMAIL || 'admin@inkwell.com');
    console.log('🔑 Admin Password:', process.env.ADMIN_PASSWORD || 'admin123');
    console.log('🌐 Admin Panel: http://localhost:5174');
    console.log('📡 API: http://localhost:3000/api');
    console.log('─'.repeat(50));

  } catch (err) {
    console.error('❌ Seed Error:', err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

seed();
