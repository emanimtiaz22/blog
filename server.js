const express = require('express');
const path = require('path');
const fs = require('fs');
const methodOverride = require('method-override');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Multer setup for image upload
const storage = multer.diskStorage({
    destination: function(req, file, cb) {
        const dir = path.join(__dirname, 'uploads');
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir);
        }
        cb(null, dir);
    },
    filename: function(req, file, cb) {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// Data file setup
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'posts.json');

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR);
}
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]));
}

// Helper functions
function readPosts() {
    const data = fs.readFileSync(DATA_FILE);
    return JSON.parse(data);
}

function writePosts(posts) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(posts, null, 2));
}

// ========== PAGE ROUTES ==========

// Home page
app.get('/', (req, res) => {
    const posts = readPosts();
    res.render('index', { posts: posts, title: 'Home' });
});

// All posts page
app.get('/posts', (req, res) => {
    const posts = readPosts();
    res.render('posts', { posts: posts, title: 'All Posts' });
});

// Create post page
app.get('/posts/new', (req, res) => {
    res.render('create', { title: 'Create Post' });
});

// Single post page
app.get('/posts/:id', (req, res) => {
    const posts = readPosts();
    const post = posts.find(p => p.id === req.params.id);
    if (!post) {
        return res.status(404).render('404', { title: 'Not Found' });
    }
    res.render('show', { post: post, title: post.title });
});

// Edit post page
app.get('/posts/:id/edit', (req, res) => {
    const posts = readPosts();
    const post = posts.find(p => p.id === req.params.id);
    if (!post) {
        return res.status(404).render('404', { title: 'Not Found' });
    }
    res.render('edit', { post: post, title: 'Edit Post' });
});

// About page
app.get('/about', (req, res) => {
    res.render('about', { title: 'About' });
});

// Contact page
app.get('/contact', (req, res) => {
    res.render('contact', { title: 'Contact' });
});

// Search page
app.get('/search', (req, res) => {
    const query = req.query.q || '';
    let posts = readPosts();
    if (query) {
        posts = posts.filter(p => {
            return p.title.toLowerCase().includes(query.toLowerCase()) || 
                   p.content.toLowerCase().includes(query.toLowerCase());
        });
    }
    res.render('search', { posts: posts, query: query, title: 'Search' });
});

// Gallery page
app.get('/gallery', (req, res) => {
    const posts = readPosts();
    const images = posts.filter(p => p.image);
    res.render('gallery', { posts: images, title: 'Gallery' });
});

// ========== API ROUTES ==========

// Create post
app.post('/api/posts', upload.single('image'), (req, res) => {
    const posts = readPosts();
    const newPost = {
        id: Date.now().toString(),
        title: req.body.title || 'Untitled',
        content: req.body.content || '',
        excerpt: (req.body.content || '').substring(0, 150) + '...',
        author: req.body.author || 'Anonymous',
        createdAt: new Date().toLocaleDateString(),
        tags: req.body.tags ? req.body.tags.split(',').map(t => t.trim()) : [],
        image: req.file ? '/uploads/' + req.file.filename : null
    };
    posts.push(newPost);
    writePosts(posts);
    res.redirect('/');
});

// Update post
app.put('/api/posts/:id', upload.single('image'), (req, res) => {
    const posts = readPosts();
    const index = posts.findIndex(p => p.id === req.params.id);
    if (index !== -1) {
        posts[index].title = req.body.title || posts[index].title;
        posts[index].content = req.body.content || posts[index].content;
        posts[index].excerpt = (req.body.content || '').substring(0, 150) + '...';
        posts[index].author = req.body.author || posts[index].author;
        posts[index].tags = req.body.tags ? req.body.tags.split(',').map(t => t.trim()) : posts[index].tags;
        posts[index].updatedAt = new Date().toLocaleDateString();
        if (req.file) {
            posts[index].image = '/uploads/' + req.file.filename;
        }
        writePosts(posts);
    }
    res.redirect('/posts/' + req.params.id);
});

// Delete post
app.delete('/api/posts/:id', (req, res) => {
    const posts = readPosts();
    const filtered = posts.filter(p => p.id !== req.params.id);
    writePosts(filtered);
    res.redirect('/');
});

// Contact form
app.post('/api/contact', (req, res) => {
    const contactFile = path.join(DATA_DIR, 'contacts.json');
    let contacts = [];
    if (fs.existsSync(contactFile)) {
        contacts = JSON.parse(fs.readFileSync(contactFile));
    }
    contacts.push({
        name: req.body.name,
        email: req.body.email,
        message: req.body.message,
        date: new Date().toISOString()
    });
    fs.writeFileSync(contactFile, JSON.stringify(contacts, null, 2));
    res.redirect('/contact?success=true');
});

// 404 handler
app.use((req, res) => {
    res.status(404).render('404', { title: 'Page Not Found' });
});

// Start server
app.listen(PORT, () => {
    console.log('Server running on http://localhost:' + PORT);
});
