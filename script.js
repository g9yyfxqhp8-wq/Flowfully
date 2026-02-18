// Task Manager App with Firebase & Satisfying Click Sounds
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot, enableIndexedDbPersistence } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyCA-jnLxyXnwlNmbuRfkdNH-PcN2qNa_6c",
    authDomain: "flow-e6634.firebaseapp.com",
    projectId: "flow-e6634",
    storageBucket: "flow-e6634.firebasestorage.app",
    messagingSenderId: "466688296944",
    appId: "1:466688296944:web:16b2443cb06ce26fa67f35"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Enable offline persistence
try {
    enableIndexedDbPersistence(db);
} catch (err) {
    console.log("Persistence error:", err);
}

// Satisfying Click Sound System using Web Audio API (no delay)
class ClickSound {
    constructor() {
        this.audioContext = null;
        this.init();
    }

    init() {
        // Initialize on first user interaction to comply with autoplay policies [^4^]
        const initAudio = () => {
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
            document.removeEventListener('click', initAudio);
            document.removeEventListener('touchstart', initAudio);
        };
        document.addEventListener('click', initAudio);
        document.addEventListener('touchstart', initAudio);
    }

    play() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        // Create a satisfying "pop" sound
        oscillator.frequency.setValueAtTime(800, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(400, this.audioContext.currentTime + 0.08);
        
        gainNode.gain.setValueAtTime(0.15, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.08);

        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 0.08);
    }

    playDelete() {
        if (!this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        // Lower pitch for delete
        oscillator.frequency.setValueAtTime(300, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(150, this.audioContext.currentTime + 0.1);
        
        gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.1);

        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 0.1);
    }

    playSuccess() {
        if (!this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        // Higher pitch for success
        oscillator.frequency.setValueAtTime(600, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(1200, this.audioContext.currentTime + 0.1);
        
        gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.15);

        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 0.15);
    }
}

// Task Manager Class
class TaskApp {
    constructor() {
        this.tasks = [];
        this.filter = 'all';
        this.editingId = null;
        this.userId = 'default-user'; // For multi-user support later
        this.clickSound = new ClickSound();
        this.unsubscribe = null;
        
        this.init();
    }

    init() {
        this.cacheDOM();
        this.bindEvents();
        this.updateDate();
        this.setupFirebaseListener();
        
        // Load from localStorage as fallback while Firebase loads
        const localTasks = localStorage.getItem('flow-tasks');
        if (localTasks) {
            this.tasks = JSON.parse(localTasks);
            this.render();
        }
    }

    cacheDOM() {
        this.taskInput = document.getElementById('taskInput');
        this.addBtn = document.getElementById('addBtn');
        this.taskList = document.getElementById('taskList');
        this.emptyState = document.getElementById('emptyState');
        this.progressCircle = document.getElementById('progressCircle');
        this.progressPercent = document.getElementById('progressPercent');
        this.filterBtns = document.querySelectorAll('.filter-btn');
        this.bottomSheet = document.getElementById('bottomSheet');
        this.overlay = document.getElementById('overlay');
        this.editInput = document.getElementById('editInput');
        this.editDueDate = document.getElementById('editDueDate');
        this.editDesc = document.getElementById('editDesc');
        this.saveEditBtn = document.getElementById('saveEdit');
        this.cancelEditBtn = document.getElementById('cancelEdit');
        
        this.dueDate = document.getElementById('dueDate');
        this.descToggle = document.getElementById('descToggle');
        this.taskDesc = document.getElementById('taskDesc');
        
        this.menuBtn = document.getElementById('menuBtn');
        this.menuOverlay = document.getElementById('menuOverlay');
        this.sideMenu = document.getElementById('sideMenu');
        this.closeMenu = document.getElementById('closeMenu');
        this.clearCompletedBtn = document.getElementById('clearCompleted');
        this.exportTasksBtn = document.getElementById('exportTasks');
        this.importTasksBtn = document.getElementById('importTasks');
        this.aboutBtn = document.getElementById('aboutBtn');
    }

    setupFirebaseListener() {
        // Real-time sync with Firestore
        const tasksRef = collection(db, 'users', this.userId, 'tasks');
        this.unsubscribe = onSnapshot(tasksRef, (snapshot) => {
            const firebaseTasks = [];
            snapshot.forEach((doc) => {
                firebaseTasks.push({ id: doc.id, ...doc.data() });
            });
            
            // Merge with local tasks, preferring Firebase data
            if (firebaseTasks.length > 0) {
                this.tasks = firebaseTasks;
                this.saveToLocal(); // Backup to localStorage
                this.render();
            }
        }, (error) => {
            console.log("Firebase sync error, using localStorage:", error);
        });
    }

    async saveToFirebase() {
        try {
            // Save all tasks to Firebase
            for (const task of this.tasks) {
                const taskRef = doc(db, 'users', this.userId, 'tasks', task.id.toString());
                await setDoc(taskRef, task);
            }
        } catch (err) {
            console.log("Save to Firebase failed:", err);
        }
        // Always save to localStorage as backup
        this.saveToLocal();
    }

    saveToLocal() {
        localStorage.setItem('flow-tasks', JSON.stringify(this.tasks));
    }

    bindEvents() {
        // Add task
        this.addBtn.addEventListener('click', (e) => {
            e.preventDefault();
            this.clickSound.play();
            this.addTask();
        });
        
        this.taskInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.clickSound.play();
                this.addTask();
            }
        });

        // Enable/disable add button
        this.taskInput.addEventListener('input', () => {
            const hasText = this.taskInput.value.trim().length > 0;
            this.addBtn.style.opacity = hasText ? '1' : '0.5';
            this.addBtn.style.pointerEvents = hasText ? 'auto' : 'none';
        });
        
        this.addBtn.style.opacity = '0.5';
        this.addBtn.style.pointerEvents = 'none';

        // Description toggle
        this.descToggle.addEventListener('click', () => {
            this.clickSound.play();
            this.taskDesc.classList.toggle('hidden');
            this.descToggle.classList.toggle('active');
            this.descToggle.textContent = this.taskDesc.classList.contains('hidden') ? '+ Note' : '- Note';
        });

        // Filter tabs
        this.filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                this.clickSound.play();
                this.filterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.filter = btn.dataset.filter;
                this.render();
            });
        });

        // Bottom sheet
        this.overlay.addEventListener('click', () => {
            this.clickSound.play();
            this.closeEdit();
        });
        this.cancelEditBtn.addEventListener('click', () => {
            this.clickSound.play();
            this.closeEdit();
        });
        this.saveEditBtn.addEventListener('click', () => {
            this.clickSound.playSuccess();
            this.saveEdit();
        });
        this.editInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.clickSound.playSuccess();
                this.saveEdit();
            }
        });

        // Menu events - FIXED SLIDE ANIMATION
        this.menuBtn.addEventListener('click', () => {
            this.clickSound.play();
            this.openMenu();
        });
        
        this.closeMenu.addEventListener('click', () => {
            this.clickSound.play();
            this.closeMenuFn();
        });
        
        this.menuOverlay.addEventListener('click', () => {
            this.clickSound.play();
            this.closeMenuFn();
        });
        
        this.clearCompletedBtn.addEventListener('click', () => {
            this.clickSound.play();
            this.clearCompleted();
        });
        
        this.exportTasksBtn.addEventListener('click', () => {
            this.clickSound.play();
            this.exportTasks();
        });
        
        // FIXED: Import tasks with proper file handling
        this.importTasksBtn.addEventListener('click', () => {
            this.clickSound.play();
            this.importTasks();
        });
        
        this.aboutBtn.addEventListener('click', () => {
            this.clickSound.play();
            alert('Flow Tasks v1.0\nBuilt with ❤️\n\nA beautiful task manager for your daily flow.');
            this.closeMenuFn();
        });

        // Prevent zoom on double tap
        let lastTouchEnd = 0;
        document.addEventListener('touchend', (e) => {
            const now = Date.now();
            if (now - lastTouchEnd <= 300) {
                e.preventDefault();
            }
            lastTouchEnd = now;
        }, false);
    }

    // FIXED: Menu animation with hardware acceleration
    openMenu() {
        // Force reflow to ensure animation works [^22^]
        this.sideMenu.style.willChange = 'transform';
        this.sideMenu.classList.add('open');
        this.menuOverlay.classList.add('open');
        this.menuBtn.classList.add('active');
        
        // Remove will-change after animation
        setTimeout(() => {
            this.sideMenu.style.willChange = 'auto';
        }, 300);
    }

    closeMenuFn() {
        this.sideMenu.style.willChange = 'transform';
        this.sideMenu.classList.remove('open');
        this.menuOverlay.classList.remove('open');
        this.menuBtn.classList.remove('active');
        
        setTimeout(() => {
            this.sideMenu.style.willChange = 'auto';
        }, 300);
    }

    updateDate() {
        const date = new Date();
        const options = { weekday: 'long', month: 'short', day: 'numeric' };
        document.getElementById('currentDate').textContent = date.toLocaleDateString('en-US', options);
    }

    checkFailedTasks() {
        const now = Date.now();
        let changed = false;
        
        this.tasks.forEach(task => {
            if (!task.completed && task.dueDate && now > task.dueDate) {
                task.failed = true;
                changed = true;
            }
        });
        
        if (changed) this.saveToFirebase();
    }

    async addTask() {
        const text = this.taskInput.value.trim();
        if (!text) return;

        const dueDateVal = this.dueDate.value;
        const desc = this.taskDesc.value.trim();
        
        const task = {
            id: Date.now().toString(),
            text: text,
            completed: false,
            failed: false,
            createdAt: Date.now(),
            dueDate: dueDateVal ? new Date(dueDateVal).getTime() : null,
            description: desc || null
        };

        this.tasks.unshift(task);
        await this.saveToFirebase();
        
        // Reset inputs
        this.taskInput.value = '';
        this.dueDate.value = '';
        this.taskDesc.value = '';
        this.taskDesc.classList.add('hidden');
        this.descToggle.classList.remove('active');
        this.descToggle.textContent = '+ Note';
        
        this.addBtn.style.opacity = '0.5';
        this.addBtn.style.pointerEvents = 'none';
        
        this.taskInput.focus();
        this.render();
        
        if (navigator.vibrate) navigator.vibrate(10);
    }

    async toggleTask(id) {
        this.clickSound.playSuccess();
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            if (task.completed) {
                task.failed = false;
            }
            await this.saveToFirebase();
            this.render();
            if (navigator.vibrate) navigator.vibrate(20);
        }
    }

    async deleteTask(id) {
        this.clickSound.playDelete();
        const item = document.querySelector(`[data-id="${id}"]`);
        if (item) {
            item.classList.add('removing');
            setTimeout(async () => {
                this.tasks = this.tasks.filter(t => t.id !== id);
                
                // Delete from Firebase
                try {
                    const taskRef = doc(db, 'users', this.userId, 'tasks', id.toString());
                    await deleteDoc(taskRef);
                } catch (err) {
                    console.log("Delete from Firebase failed:", err);
                }
                
                this.saveToLocal();
                this.render();
            }, 300);
        }
        if (navigator.vibrate) navigator.vibrate([30, 50, 30]);
    }

    openEdit(id) {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            this.editingId = id;
            this.editInput.value = task.text;
            this.editDesc.value = task.description || '';
            
            if (task.dueDate) {
                const date = new Date(task.dueDate);
                const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
                this.editDueDate.value = local.toISOString().slice(0, 16);
            } else {
                this.editDueDate.value = '';
            }
            
            this.bottomSheet.classList.add('open');
            this.overlay.classList.add('open');
            setTimeout(() => this.editInput.focus(), 100);
        }
    }

    closeEdit() {
        this.bottomSheet.classList.remove('open');
        this.overlay.classList.remove('open');
        this.editingId = null;
    }

    async saveEdit() {
        const text = this.editInput.value.trim();
        if (text && this.editingId) {
            const task = this.tasks.find(t => t.id === this.editingId);
            if (task) {
                task.text = text;
                task.description = this.editDesc.value.trim() || null;
                
                const dueVal = this.editDueDate.value;
                task.dueDate = dueVal ? new Date(dueVal).getTime() : null;
                
                // Recheck failed status
                if (task.dueDate && Date.now() > task.dueDate && !task.completed) {
                    task.failed = true;
                } else {
                    task.failed = false;
                }
                
                await this.saveToFirebase();
                this.render();
            }
        }
        this.closeEdit();
    }

    async clearCompleted() {
        const completed = this.tasks.filter(t => t.completed).length;
        if (completed === 0) {
            alert('No completed tasks to clear!');
            return;
        }
        
        if (confirm(`Delete ${completed} completed tasks?`)) {
            const completedTasks = this.tasks.filter(t => t.completed);
            
            // Delete from Firebase
            for (const task of completedTasks) {
                try {
                    const taskRef = doc(db, 'users', this.userId, 'tasks', task.id.toString());
                    await deleteDoc(taskRef);
                } catch (err) {
                    console.log("Delete failed:", err);
                }
            }
            
            this.tasks = this.tasks.filter(t => !t.completed);
            this.saveToLocal();
            this.render();
            this.closeMenuFn();
        }
    }

    exportTasks() {
        let text = 'FLOW TASKS EXPORT\n';
        text += '=================\n\n';
        text += `Exported: ${new Date().toLocaleString()}\n\n`;
        
        this.tasks.forEach((task, i) => {
            text += `[${i + 1}] ${task.text}\n`;
            text += `    Status: ${task.completed ? 'DONE' : task.failed ? 'FAILED' : 'ACTIVE'}\n`;
            text += `    Created: ${new Date(task.createdAt).toLocaleString()}\n`;
            if (task.dueDate) {
                text += `    Due: ${new Date(task.dueDate).toLocaleString()}\n`;
            }
            if (task.description) {
                text += `    Note: ${task.description}\n`;
            }
            text += '\n';
        });
        
        const blob = new Blob([text], {type: 'text/plain'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'flow-tasks.txt';
        a.click();
        URL.revokeObjectURL(url);
        this.closeMenuFn();
    }

    // FIXED: Import tasks with proper error handling
    importTasks() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.txt,text/plain';
        
        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) {
                alert('No file selected');
                return;
            }
            
            if (!file.name.endsWith('.txt') && file.type !== 'text/plain') {
                alert('Please select a .txt file');
                return;
            }
            
            const reader = new FileReader();
            
            reader.onload = async (event) => {
                try {
                    const text = event.target.result;
                    if (!text || text.trim().length === 0) {
                        alert('File is empty');
                        return;
                    }
                    
                    const lines = text.split('\n').filter(l => l.trim());
                    const imported = [];
                    let currentTask = null;
                    
                    lines.forEach(line => {
                        // Match task entries like "[1] Task text" or "Task text"
                        const taskMatch = line.match(/^\[\d+\]\s*(.+)$/) || line.match(/^Task:\s*(.+)$/i);
                        
                        if (taskMatch) {
                            if (currentTask) imported.push(currentTask);
                            currentTask = {
                                id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
                                text: taskMatch[1].trim(),
                                completed: false,
                                failed: false,
                                createdAt: Date.now(),
                                dueDate: null,
                                description: null
                            };
                        } else if (currentTask) {
                            // Parse additional fields
                            if (line.includes('Status:') || line.includes('DONE')) {
                                if (line.includes('DONE') || line.includes('completed')) {
                                    currentTask.completed = true;
                                }
                            }
                            if (line.includes('Due:')) {
                                const dateStr = line.split(/Due:\s*/i)[1];
                                if (dateStr) {
                                    const date = new Date(dateStr.trim());
                                    if (!isNaN(date.getTime())) {
                                        currentTask.dueDate = date.getTime();
                                    }
                                }
                            }
                            if (line.includes('Note:') || line.includes('Description:')) {
                                const noteMatch = line.match(/(?:Note|Description):\s*(.+)$/i);
                                if (noteMatch) {
                                    currentTask.description = noteMatch[1].trim();
                                }
                            }
                        }
                    });
                    
                    if (currentTask) imported.push(currentTask);
                    
                    if (imported.length > 0) {
                        if (confirm(`Import ${imported.length} tasks? This will add to your current tasks.`)) {
                            this.tasks = [...this.tasks, ...imported];
                            await this.saveToFirebase();
                            this.checkFailedTasks();
                            this.render();
                            alert(`Successfully imported ${imported.length} tasks!`);
                        }
                    } else {
                        // Try simple line-by-line import as fallback
                        const simpleTasks = lines
                            .filter(l => l.length > 0 && !l.startsWith('=') && !l.startsWith('Exported'))
                            .map((line, idx) => ({
                                id: Date.now().toString() + idx,
                                text: line.replace(/^[-\s]+/, '').trim(),
                                completed: false,
                                failed: false,
                                createdAt: Date.now(),
                                dueDate: null,
                                description: null
                            }));
                        
                        if (simpleTasks.length > 0 && confirm(`Import ${simpleTasks.length} tasks from simple format?`)) {
                            this.tasks = [...this.tasks, ...simpleTasks];
                            await this.saveToFirebase();
                            this.render();
                            alert(`Successfully imported ${simpleTasks.length} tasks!`);
                        } else {
                            alert('No tasks found in file. Expected format:\n[1] Task name\n    Status: DONE\n    Due: date\n    Note: description');
                        }
                    }
                } catch (err) {
                    console.error('Import error:', err);
                    alert('Error reading file: ' + err.message);
                }
            };
            
            reader.onerror = () => {
                alert('Error reading file');
            };
            
            reader.readAsText(file);
        };
        
        input.click();
        this.closeMenuFn();
    }

    getFilteredTasks() {
        this.checkFailedTasks();
        
        switch (this.filter) {
            case 'active': 
                return this.tasks.filter(t => !t.completed && !t.failed);
            case 'completed': 
                return this.tasks.filter(t => t.completed);
            case 'failed': 
                return this.tasks.filter(t => t.failed && !t.completed);
            default: 
                return this.tasks;
        }
    }

    formatTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;
        
        if (diff < 3600000) {
            const mins = Math.floor(diff / 60000);
            return mins < 1 ? 'Just now' : `${mins}m ago`;
        }
        if (diff < 86400000) {
            return `${Math.floor(diff / 3600000)}h ago`;
        }
        if (diff < 604800000) {
            return `${Math.floor(diff / 86400000)}d ago`;
        }
        
        return date.toLocaleDateString();
    }

    formatDueDate(timestamp) {
        const date = new Date(timestamp);
        const now = Date.now();
        const diff = timestamp - now;
        
        if (diff < 0) {
            return { text: 'OVERDUE', class: 'overdue' };
        }
        if (diff < 3600000) {
            return { text: `${Math.floor(diff / 60000)}m left`, class: 'due-soon' };
        }
        if (diff < 86400000) {
            return { text: `${Math.floor(diff / 3600000)}h left`, class: 'due-soon' };
        }
        
        return { text: date.toLocaleDateString(undefined, {month: 'short', day: 'numeric'}), class: '' };
    }

    updateProgress() {
        const total = this.tasks.filter(t => !t.failed).length;
        const completed = this.tasks.filter(t => t.completed).length;
        const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
        
        const circumference = 2 * Math.PI * 42;
        const offset = circumference - (percent / 100) * circumference;
        this.progressCircle.style.strokeDashoffset = offset;
        
        this.progressPercent.textContent = `${percent}%`;
        
        if (percent === 100) {
            this.progressCircle.style.stroke = '#10b981';
        } else {
            this.progressCircle.style.stroke = 'url(#gradient)';
        }
    }

    render() {
        const filtered = this.getFilteredTasks();
        
        this.taskList.innerHTML = '';
        
        if (filtered.length === 0) {
            this.emptyState.classList.add('visible');
            this.taskList.appendChild(this.emptyState);
        } else {
            this.emptyState.classList.remove('visible');
            
            filtered.forEach(task => {
                const el = document.createElement('div');
                el.innerHTML = this.createTaskHTML(task);
                const taskEl = el.firstElementChild;
                this.taskList.appendChild(taskEl);
                
                taskEl.querySelector('.checkbox').addEventListener('click', () => this.toggleTask(task.id));
                taskEl.querySelector('.task-text').addEventListener('click', () => this.toggleTask(task.id));
                taskEl.querySelector('.edit').addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.clickSound.play();
                    this.openEdit(task.id);
                });
                taskEl.querySelector('.delete').addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.deleteTask(task.id);
                });
            });
        }
        
        this.updateProgress();
    }

    createTaskHTML(task) {
        const timeCreated = this.formatTime(task.createdAt);
        const dueInfo = task.dueDate ? this.formatDueDate(task.dueDate) : null;
        
        let metaHTML = `<div class="task-meta">
            <span class="task-time">⏱️ ${timeCreated}</span>`;
        
        if (dueInfo) {
            metaHTML += `<span class="task-time ${dueInfo.class}">⏰ ${dueInfo.text}</span>`;
        }
        
        metaHTML += `</div>`;
        
        const descHTML = task.description ? 
            `<div class="task-desc-display">${this.escapeHtml(task.description)}</div>` : '';
        
        return `
            <li class="task-item ${task.completed ? 'completed' : ''} ${task.failed ? 'failed' : ''}" data-id="${task.id}">
                <div class="task-main">
                    <div class="checkbox">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </div>
                    <span class="task-text">${this.escapeHtml(task.text)}</span>
                    <div class="task-actions">
                        <button class="action-btn edit" aria-label="Edit">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                            </svg>
                        </button>
                        <button class="action-btn delete" aria-label="Delete">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            </svg>
                        </button>
                    </div>
                </div>
                ${metaHTML}
                ${descHTML}
            </li>
        `;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new TaskApp());
} else {
    new TaskApp();
}