const express = require('express');
const app = express();
const port = 5000;

// This portfolio API has no accounts or authorization. Keep it local-only.
app.disable('x-powered-by');
app.use((req, res, next) => {
    const port = req.socket.localPort;
    const allowedHosts = [`127.0.0.1:${port}`, `localhost:${port}`];
    const host = req.get('Host');
    const origin = req.get('Origin');
    if (!allowedHosts.includes(host)) {
        return res.status(403).json({ message: 'Local host required' });
    }
    if (origin !== undefined && origin !== `http://${host}`) {
        return res.status(403).json({ message: 'Cross-origin requests are not allowed' });
    }
    next();
});
app.use((req, res, next) => {
    if (['POST', 'PUT'].includes(req.method) && !req.is('application/json')) {
        return res.status(415).json({ message: 'Content-Type must be application/json' });
    }
    next();
});
app.use(express.json({ limit: '32kb', strict: true }));

let tasks = []; // Simple array to store tasks in-memory
let nextTaskId = 1;

function getTaskId(value) {
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validateTaskPayload(body, { partial = false } = {}) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return ['Request body must be an object'];
    }

    const fields = ['title', 'description', 'status'];
    const limits = { title: 200, description: 4000, status: 64 };
    if (Object.keys(body).some(field => !fields.includes(field))) {
        return ['Unexpected task field'];
    }
    const suppliedFields = fields.filter(field => Object.prototype.hasOwnProperty.call(body, field));

    if (partial && suppliedFields.length === 0) {
        return ['Provide at least one task field to update'];
    }

    const errors = [];
    if ((!partial || suppliedFields.includes('title')) &&
        (typeof body.title !== 'string' || body.title.trim() === '' || body.title.length > limits.title)) {
        errors.push('Title must be a non-empty string of at most 200 characters');
    }

    for (const field of suppliedFields.filter(field => field !== 'title')) {
        if (typeof body[field] !== 'string' || body[field].length > limits[field]) {
            errors.push(`${field} must be a string of at most ${limits[field]} characters`);
        }
    }

    return errors;
}

// GET /tasks - Retrieve all tasks
app.get('/tasks', (req, res) => {
    res.json(tasks);
});

// POST /tasks - Add a new task
app.post('/tasks', (req, res) => {
    const errors = validateTaskPayload(req.body);
    if (errors.length > 0) {
        return res.status(400).json({ message: 'Invalid task payload', errors });
    }

    const { title, description, status } = req.body;
    const newTask = {
        id: nextTaskId++,
        title: title.trim(),
        description,
        status
    };
    tasks.push(newTask);
    res.status(201).json(newTask);
});

// PUT /tasks/:id - Update a task
app.put('/tasks/:id', (req, res) => {
    const id = getTaskId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: 'Task id must be a positive integer' });
    }

    const errors = validateTaskPayload(req.body, { partial: true });
    if (errors.length > 0) {
        return res.status(400).json({ message: 'Invalid task payload', errors });
    }

    const task = tasks.find(t => t.id === id);
    if (!task) {
        return res.status(404).json({ message: 'Task not found' });
    }

    if (Object.prototype.hasOwnProperty.call(req.body, 'title')) {
        task.title = req.body.title.trim();
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'description')) {
        task.description = req.body.description;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'status')) {
        task.status = req.body.status;
    }

    res.json(task);
});

// DELETE /tasks/:id - Delete a task
app.delete('/tasks/:id', (req, res) => {
    const id = getTaskId(req.params.id);
    if (!id) {
        return res.status(400).json({ message: 'Task id must be a positive integer' });
    }

    const taskIndex = tasks.findIndex(t => t.id === id);
    if (taskIndex === -1) {
        return res.status(404).json({ message: 'Task not found' });
    }
    tasks.splice(taskIndex, 1);
    res.status(204).end();
});

// Parser errors must not echo submitted data or stack traces.
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ message: 'Request body is too large' });
    }
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ message: 'Malformed JSON request' });
    }
    if (err.status === 400 || err.status === 415) {
        return res.status(err.status).json({ message: 'Invalid request' });
    }
    console.error('Unexpected request error');
    res.status(500).json({ message: 'Internal server error' });
});

function startServer(listenPort = port) {
    const server = app.listen(listenPort, '127.0.0.1', () => {
        console.log(`Server running at http://127.0.0.1:${server.address().port}`);
    });
    return server;
}

if (require.main === module) startServer();

module.exports = { app, startServer };
