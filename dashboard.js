

const SUPABASE_URL = 'https://jpfjqdgbjmatqaznizfk.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpwZmpxZGdiam1hdHFhem5pemZrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc4NzM5MDMsImV4cCI6MjA5MzQ0OTkwM30.sunzXWi1c0S2MycSbKNY9kfDcv9xp1IVQ7wBU3OR5UM';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ========== دوال عامة ==========
async function loadMedicines() {
    const { data, error } = await supabase
        .from('medicines')
        .select('*')
        .order('created_at', { ascending: false });
    if (error) {
        console.error('خطأ في جلب الأدوية:', error);
        return [];
    }
    return data || [];
}

// ========== صفحة المستخدم ==========
async function displayMedicines(searchTerm = '') {
    const grid = document.getElementById('medicinesGrid');
    if (!grid) return;
    let medicines = await loadMedicines();
    if (searchTerm) {
        medicines = medicines.filter(m => 
            m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (m.category && m.category.toLowerCase().includes(searchTerm.toLowerCase()))
        );
    }
    if (medicines.length === 0) {
        grid.innerHTML = '<div class="no-results">😞 لا توجد أدوية متاحة حالياً</div>';
        return;
    }
    grid.innerHTML = medicines.map(m => `
        <div class="medicine-card">
            ${m.image_url ? `<img src="${m.image_url}" class="medicine-image" alt="${m.name}">` : '<div class="medicine-image no-image">📦</div>'}
            <div class="medicine-info">
                <h3>${m.name}</h3>
                <p>${m.description || 'لا يوجد وصف'}</p>
                <div class="price">${m.price} ج.س</div>
                <a href="https://wa.me/249123283293?text=أريد%20طلب%20${encodeURIComponent(m.name)}" class="whatsapp-btn" target="_blank">📱 طلب عبر واتساب</a>
            </div>
        </div>
    `).join('');
}

function setupSearch() {
    const input = document.getElementById('searchInput');
    if (input) input.addEventListener('input', e => displayMedicines(e.target.value));
}

// ========== إدارة الأدمن (إضافة، تعديل، حذف) ==========
async function addMedicine(medicineData, imageFile) {
    let imageUrl = null;
    if (imageFile) {
        const fileName = `${Date.now()}_${imageFile.name}`;
        const { error: uploadError } = await supabase.storage
            .from('medicine-images')
            .upload(fileName, imageFile);
        if (!uploadError) {
            const { data: urlData } = supabase.storage.from('medicine-images').getPublicUrl(fileName);
            imageUrl = urlData.publicUrl;
        }
    }
    const { data, error } = await supabase
        .from('medicines')
        .insert([{
            name: medicineData.name,
            price: parseFloat(medicineData.price),
            description: medicineData.description,
            category: medicineData.category,
            stock: parseInt(medicineData.stock) || 0,
            image_url: imageUrl
        }])
        .select();
    return { success: !error, data, error };
}

async function updateMedicine(id, medicineData, imageFile) {
    let imageUrl = medicineData.existingImageUrl || null;
    if (imageFile) {
        const fileName = `${Date.now()}_${imageFile.name}`;
        const { error: uploadError } = await supabase.storage
            .from('medicine-images')
            .upload(fileName, imageFile);
        if (!uploadError) {
            const { data: urlData } = supabase.storage.from('medicine-images').getPublicUrl(fileName);
            imageUrl = urlData.publicUrl;
        }
    }
    const { data, error } = await supabase
        .from('medicines')
        .update({
            name: medicineData.name,
            price: parseFloat(medicineData.price),
            description: medicineData.description,
            category: medicineData.category,
            stock: parseInt(medicineData.stock) || 0,
            image_url: imageUrl
        })
        .eq('id', id)
        .select();
    return { success: !error, data, error };
}

async function deleteMedicine(id) {
    const { error } = await supabase.from('medicines').delete().eq('id', id);
    return { success: !error, error };
}

// عرض الأدوية في جدول الأدمن
async function loadAdminMedicines() {
    const tbody = document.getElementById('medicinesTableBody');
    if (!tbody) return;
    const medicines = await loadMedicines();
    if (medicines.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">لا توجد أدوية</td></tr>';
        return;
    }
    tbody.innerHTML = medicines.map(med => `
        <tr>
            <td>${med.name}</td>
            <td>${med.price} ج.س</td>
            <td>${med.category || '-'}</td>
            <td>${med.stock || 0}</td>
            <td>
                <button class="edit-btn" data-id="${med.id}" data-name="${med.name}" data-price="${med.price}" data-desc="${med.description || ''}" data-cat="${med.category || ''}" data-stock="${med.stock || 0}" data-img="${med.image_url || ''}">✏️ تعديل</button>
                <button class="delete-btn" data-id="${med.id}">🗑️ حذف</button>
            </td>
        </tr>
    `).join('');

    // إضافة مستمعي الأحداث للأزرار
    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.id;
            const name = btn.dataset.name;
            const price = btn.dataset.price;
            const desc = btn.dataset.desc;
            const cat = btn.dataset.cat;
            const stock = btn.dataset.stock;
            const img = btn.dataset.img;
            openEditModal(id, name, price, desc, cat, stock, img);
        });
    });
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            if (confirm('هل أنت متأكد من حذف هذا الدواء؟')) {
                const result = await deleteMedicine(btn.dataset.id);
                if (result.success) {
                    alert('تم الحذف بنجاح');
                    loadAdminMedicines();
                    if (typeof displayMedicines === 'function') displayMedicines();
                } else alert('فشل الحذف');
            }
        });
    });
}

// نافذة التعديل المنبثقة
let currentEditId = null;
function openEditModal(id, name, price, desc, cat, stock, img) {
    currentEditId = id;
    document.getElementById('editId').value = id;
    document.getElementById('editName').value = name;
    document.getElementById('editPrice').value = price;
    document.getElementById('editDescription').value = desc;
    document.getElementById('editCategory').value = cat;
    document.getElementById('editStock').value = stock;
    document.getElementById('editModal').style.display = 'flex';
    // تخزين الصورة القديمة للاحتفاظ بها إذا لم يتم رفع صورة جديدة
    window.existingImageUrl = img;
}

document.getElementById('editForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = currentEditId;
    const name = document.getElementById('editName').value;
    const price = document.getElementById('editPrice').value;
    const description = document.getElementById('editDescription').value;
    const category = document.getElementById('editCategory').value;
    const stock = document.getElementById('editStock').value;
    const imageFile = document.getElementById('editImage').files[0];
    const medicineData = { name, price, description, category, stock, existingImageUrl: window.existingImageUrl };
    const result = await updateMedicine(id, medicineData, imageFile);
    if (result.success) {
        alert('تم التعديل بنجاح');
        document.getElementById('editModal').style.display = 'none';
        loadAdminMedicines();
        if (typeof displayMedicines === 'function') displayMedicines();
    } else alert('خطأ في التعديل: ' + result.error.message);
});

// إغلاق المودال
document.querySelector('.close')?.addEventListener('click', () => {
    document.getElementById('editModal').style.display = 'none';
});

// ========== تسجيل الدخول ==========
async function loginAdmin(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    return { success: !error, error, data };
}

async function logoutAdmin() {
    await supabase.auth.signOut();
    window.location.href = 'login.html';
}

async function checkAuth() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session && window.location.pathname.includes('admin.html')) {
        window.location.href = 'login.html';
    }
    return !!session;
}

// ========== الخريطة ==========
function loadMap() {
    const mapDiv = document.getElementById('map');
    if (mapDiv) {
        mapDiv.innerHTML = `<iframe src="https://maps.google.com/maps?q=8PXQ%2BHJR%2C%20Sudan&t=&z=15&ie=UTF8&iwloc=&output=embed" width="100%" height="250" style="border:0;" allowfullscreen loading="lazy"></iframe>`;
    }
}

// ========== تهيئة الصفحات ==========
document.addEventListener('DOMContentLoaded', async () => {
    // صفحة المستخدم
    if (document.getElementById('medicinesGrid')) {
        await displayMedicines();
        setupSearch();
        loadMap();
    }
    // صفحة الأدمن
    if (document.getElementById('medicinesTableBody')) {
        const loggedIn = await checkAuth();
        if (loggedIn) {
            await loadAdminMedicines();
            // إضافة دواء
            const form = document.getElementById('addMedicineForm');
            if (form) {
                form.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const name = document.getElementById('medName').value;
                    const price = document.getElementById('medPrice').value;
                    const description = document.getElementById('medDescription').value;
                    const category = document.getElementById('medCategory').value;
                    const stock = document.getElementById('medStock').value;
                    const imageFile = document.getElementById('medImage').files[0];
                    const result = await addMedicine({ name, price, description, category, stock }, imageFile);
                    if (result.success) {
                        alert('تمت الإضافة بنجاح');
                        form.reset();
                        loadAdminMedicines();
                        if (typeof displayMedicines === 'function') displayMedicines();
                    } else alert('خطأ في الإضافة: ' + result.error.message);
                });
            }
            // زر تسجيل الخروج
            const logoutBtn = document.getElementById('logoutBtn');
            if (logoutBtn) logoutBtn.onclick = () => logoutAdmin();
        }
    }
    // صفحة تسجيل الدخول
    if (document.getElementById('loginForm')) {
        const form = document.getElementById('loginForm');
        const errorDiv = document.getElementById('loginError');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;
            const { success, error } = await loginAdmin(email, password);
            if (success) {
                window.location.href = 'admin.html';
            } else {
                errorDiv.textContent = '❌ البريد أو كلمة المرور غير صحيحة';
            }
        });
    }
});