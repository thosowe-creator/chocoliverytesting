import {
  db, auth,
  // Firestore
  collection, addDoc, getDocs, getDoc, deleteDoc, updateDoc, doc, setDoc,
  query, where, orderBy, limit, serverTimestamp,
  // Auth
  signInWithEmailAndPassword, signOut, onAuthStateChanged,
  setPersistence, browserSessionPersistence, signInAnonymously
} from "./firebase.js";

// Variables for delete logic
        let currentDeleteId = null;
        let currentDeleteType = null;
        
        // Variable for edit logic
        window.editingLiveryId = null;
        window.adminLiveryList = []; // Cache for edit lookup

        // --- Data Logic ---
        window.loadLiveries = async () => {
            try {
                const q = query(collection(db, "liveries"), orderBy("createdAt", "desc"));
                const querySnapshot = await getDocs(q);
                const list = [];
                querySnapshot.forEach((doc) => {
                    list.push({ id: doc.id, ...doc.data() });
                });

                window.masterLiveries = list; 
                // Initial filter apply (uses defaults: 2020, all)
                window.filterItems('all');
                
            } catch (e) {
                console.error("Load Error:", e);
                window.renderLiveries([]); 
                console.error(e);
                window.showToast(window.getText("toast_db_fail") + " " + (e?.message || String(e)), "error", true);
            }
        };

        // --- Auth & Functions Binding ---
        window.submitRequest = async () => {
            const simulator = document.getElementById('reqSim').value;
            const category = document.getElementById('reqCategory') ? document.getElementById('reqCategory').value : null;
            const aircraft = document.getElementById('reqAircraft').value.trim(); // optional details
            const airline = document.getElementById('reqAirline').value.trim();
            const reg = document.getElementById('reqReg').value.trim().toUpperCase();
            const desc = document.getElementById('reqDesc').value.trim();
            const imgInputs = document.querySelectorAll('.req-img-input');
            const btn = document.getElementById('submitBtn');

            const images = [];
            imgInputs.forEach(input => { if (input.value.trim()) images.push(input.value.trim()); });

            // Basic validation
            if(!category || !airline || !reg || images.length === 0) {
                window.showToast("toast_miss_fields", "error");
                return;
            }

            // Duplicate guard (live-check sets this)
            if(window.__reqDuplicateBlock === true) {
                window.showToast("이미 요청되었거나 반려/완료 처리된 리버리입니다.", "error", true);
                return;
            }

            btn.innerText = window.getText("toast_saving");
            btn.disabled = true;

            try {
                if (!auth.currentUser) await signInAnonymously(auth);

                await addDoc(collection(window.db, "requests"), {
                    simulator,
                    category,
                    aircraft,
                    airline,
                    reg,
                    images,
                    description: desc,
                    status: "requested",          // 요청 완료 (default)
                    developerComment: "",         // dev comment
                    createdAt: serverTimestamp()
                });

                window.showToast("toast_req_success", "success");
                window.closeModal('requestModal');

                // Reset Fields
                document.getElementById('reqSim').value = 'msfs2024';
                if(document.getElementById('reqCategory')) document.getElementById('reqCategory').value = 'pmdg_738';
                document.getElementById('reqAircraft').value = '';
                document.getElementById('reqAirline').value = '';
                document.getElementById('reqReg').value = '';
                document.getElementById('reqDesc').value = '';
                imgInputs.forEach(input => input.value = '');

                // Refresh preview cache
                if(window.loadRequestStatusPreview) window.loadRequestStatusPreview();
            } catch (e) {
                window.showToast("Error: " + e.message, "error", true);
            } finally {
                btn.innerText = window.getText("btn_submit_request");
                btn.disabled = false;
            }
        };

        

        window.bindRequestDuplicateCheck = () => {
            const simEl = document.getElementById('reqSim');
            const catEl = document.getElementById('reqCategory');
            const regEl = document.getElementById('reqReg');
            if(!simEl || !catEl || !regEl) return;

            let t = null;
            const debounced = () => {
                if(t) clearTimeout(t);
                t = setTimeout(() => window.checkRequestDuplicate(), 200);
            };

            simEl.addEventListener('change', debounced);
            catEl.addEventListener('change', debounced);
            regEl.addEventListener('input', debounced);
        };
window.loginAdmin = async () => {
            const email = document.getElementById('adminEmail').value;
            const pw = document.getElementById('adminPw').value;
            if(!email || !pw) return window.showToast("toast_enter_creds", "error");
            try {
                // Set persistence to SESSION (logs out when tab/window is closed)
                await setPersistence(auth, browserSessionPersistence);
                await signInWithEmailAndPassword(auth, email, pw);
                window.closeModal('adminLoginModal');
                window.openAdminDashboard();
                window.showToast("toast_admin_login", "success");
            } catch (e) {
            console.error("Admin login failed:", e);
            const code = e && e.code ? e.code : "unknown";
            const msg = e && e.message ? e.message : String(e);
            const detail = `${code}: ${msg}`;
            if (window.showToast) {
                window.showToast(detail, "error", true);
            } else {
                alert(detail);
            }
}
        };

        window.logoutAdmin = async () => {
            await signOut(auth);
            window.closeModal('adminDashModal');
            document.getElementById('adminEmail').value = '';
            document.getElementById('adminPw').value = '';
            window.showToast("toast_logout", "success");
        };

        window.submitLivery = async () => {
            const title = document.getElementById('upTitle').value;
            const addon = document.getElementById('upAddon').value;
            const category = document.getElementById('upCategory').value;
            const type = category.startsWith('pmdg') ? 'pmdg' : 'fenix';
            const version = document.getElementById('upVersion').value;
            const link = document.getElementById('upLink').value;
            const image = document.getElementById('upImage').value;
            const moreLink = document.getElementById('upMoreLink').value;
            const simulator = document.getElementById('upSim').value;
            const installType = document.getElementById('upInstallType').value;
            
            const btn = document.getElementById('uploadBtn');

            if(!title || !addon || !link || !image) {
                window.showToast("toast_miss_fields", "error");
                return;
            }
            
            const isEdit = !!window.editingLiveryId;
            btn.innerText = isEdit ? window.getText("toast_saving") : window.getText("toast_uploading");
            btn.disabled = true;

            try {
                const dataPayload = {
                    title, addon, type, category, version, link, image, moreLink, simulator, installType
                };

                if (isEdit) {
                    // Update existing
                    await updateDoc(doc(db, "liveries", window.editingLiveryId), {
                        ...dataPayload,
                        updatedAt: serverTimestamp() // Optional: track update time
                    });
                    window.showToast("toast_status_update", "success");
                } else {
                    // Create new
                    await addDoc(collection(db, "liveries"), {
                        ...dataPayload,
                        createdAt: serverTimestamp()
                    });
                    window.showToast("toast_uploaded", "success");
                }

                window.closeModal('uploadModal');
                window.loadLiveries();
                window.loadAdminLiveries();
            } catch (e) {
                console.error(e);
                window.showToast(window.getText("toast_upload_fail") + (e?.message || String(e)), "error", true);
            } finally {
                btn.innerText = isEdit ? window.getText("btn_update") : window.getText("btn_upload");
                btn.disabled = false;
                window.editingLiveryId = null; // Reset
            }
        };

        // --- Delete Logic with Custom Modal ---
        window.openDeleteModal = (type, id) => {
            currentDeleteId = id;
            currentDeleteType = type;
            document.getElementById('deleteConfirmModal').classList.remove('hidden');
        };

        window.confirmDeleteAction = async () => {
            if (!currentDeleteId || !currentDeleteType) return;
            
            window.closeModal('deleteConfirmModal');
            
            try {
                const collectionName = currentDeleteType === 'request' ? 'requests' : 'liveries';
                await deleteDoc(doc(db, collectionName, currentDeleteId));
                window.showToast("toast_deleted", "success");
                
                if (currentDeleteType === 'request') window.loadAdminRequests();
                else {
                    window.loadAdminLiveries();
                    window.loadLiveries();
                }
            } catch(e) {
                console.error(e);
                window.showToast("toast_delete_fail", "error");
            }
        };

        window.loadAdminRequests = async () => {
            const listContainer = document.getElementById('requestListContainer');
            listContainer.innerHTML = '<div class="text-center text-gray-400 py-10 text-sm">Loading requests...</div>';
            try {
                const q = query(collection(window.db, "requests"), orderBy("createdAt", "desc"));
                const snapshot = await getDocs(q);

                const items = [];
                snapshot.forEach(d => {
                    const data = d.data();
                    const status = data.status || (data.completed === true ? 'done' : 'requested'); // back-compat
                    items.push({
                        id: d.id,
                        simulator: data.simulator || 'msfs2024',
                        category: data.category || __inferCategory(data.aircraft),
                        aircraft: data.aircraft || '',
                        airline: data.airline || '',
                        reg: (data.reg || '').toUpperCase(),
                        description: data.description || '',
                        images: data.images || [],
                        status,
                        developerComment: data.developerComment || '',
                        createdAt: data.createdAt
                    });
                });

                // Sort: done always at bottom; otherwise by status priority then createdAt desc
                const rank = { in_progress: 1, reviewed: 2, requested: 3, rejected: 4, done: 99 };
                items.sort((a,b) => {
                    const ra = rank[a.status] ?? 50;
                    const rb = rank[b.status] ?? 50;
                    if(ra !== rb) return ra - rb;
                    const ta = a.createdAt?.seconds ? a.createdAt.seconds : 0;
                    const tb = b.createdAt?.seconds ? b.createdAt.seconds : 0;
                    return tb - ta;
                });

                if(items.length === 0) {
                    listContainer.innerHTML = '<div class="text-center text-gray-400 py-10 text-sm">No requests found.</div>';
                    return;
                }

                const statusOptions = [
                    {v:'requested', t:'요청 완료'},
                    {v:'reviewed', t:'확인 완료'},
                    {v:'in_progress', t:'진행중'},
                    {v:'rejected', t:'반려'},
                    {v:'done', t:'완료'}
                ];

                listContainer.innerHTML = items.map(req => {
                    const date = req.createdAt?.seconds ? new Date(req.createdAt.seconds * 1000).toLocaleString('en-US') : '';
                    const simLabel = req.simulator === 'msfs2020' ? '2020' : '2024';
                    const catLabel = (req.category === 'pmdg_738') ? 'PMDG 738' : (req.category === 'fenix_a320') ? 'FENIX A320' : (req.category === 'fenix_a321') ? 'FENIX A321' : (req.category || req.aircraft || '');
                    const imgHtml = (req.images || []).slice(0,5).map((l,i)=>`<a href="${l}" target="_blank" class="text-[10px] text-blue-600 px-2 py-1 rounded hover:underline">Img ${i+1}</a>`).join('');

                    const optionHtml = statusOptions.map(o => `<option value="${o.v}" ${o.v===req.status?'selected':''}>${o.t}</option>`).join('');

                    return `
                        <div class="bg-white p-4 rounded border border-gray-200 mb-3 hover:shadow-sm transition-all">
                            <div class="flex items-start justify-between gap-4">
                                <div class="flex-1">
                                    <div class="flex flex-wrap gap-2 mb-1">
                                        <span class="font-bold text-[10px] bg-black text-white px-2 py-0.5 rounded">${catLabel}</span>
                                        <span class="font-bold text-[10px] bg-gray-200 text-gray-700 px-2 py-0.5 rounded">${req.reg}</span>
                                        <span class="font-bold text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded">${simLabel}</span>
                                    </div>
                                    <h4 class="font-bold text-sm text-gray-800">${req.airline}</h4>
                                    ${req.description ? `<p class="text-xs text-gray-500 mt-2 bg-gray-50 p-2 rounded">${req.description}</p>` : ''}
                                    ${imgHtml ? `<div class="mt-2 flex flex-wrap gap-1">${imgHtml}</div>` : ''}
                                    <div class="text-[10px] text-gray-300 mt-2">${date}</div>
                                </div>

                                <div class="w-56 flex flex-col gap-2">
                                    <label class="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Status</label>
                                    <select class="input-sharp !py-2" onchange="updateRequestStatus('${req.id}', this.value)">
                                        ${optionHtml}
                                    </select>

                                    <label class="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1">Developer Comment</label>
                                    <textarea class="input-sharp h-20 resize-none" onblur="updateRequestComment('${req.id}', this.value)">${(req.developerComment || '').replace(/</g,'&lt;')}</textarea>

                                    <button onclick="openDeleteModal('${req.id}','request')" class="h-9 border border-red-200 text-red-600 text-xs font-bold uppercase rounded hover:bg-red-50">Delete</button>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');
            } catch(e) {
                console.error(e);
                listContainer.innerHTML = '<div class="text-center text-gray-400 py-10 text-sm">Failed to load requests.</div>';
            }
        };

        window.updateRequestStatus = async (id, status) => {
            try {
                await updateDoc(doc(db, "requests", id), { status });
                window.showToast("상태가 업데이트되었습니다.", "success", true);
                // Refresh public preview cache if open
                if(window.loadRequestStatusPreview) window.loadRequestStatusPreview();
                // Refresh admin list to re-sort
                window.loadAdminRequests();
            } catch(e) {
                console.error(e);
                window.showToast("업데이트 실패: " + e.message, "error", true);
            }
        };

        window.updateRequestComment = async (id, comment) => {
            try {
                await updateDoc(doc(db, "requests", id), { developerComment: comment || "" });
                window.showToast("코멘트가 저장되었습니다.", "success", true);
                if(window.loadRequestStatusPreview) window.loadRequestStatusPreview();
            } catch(e) {
                console.error(e);
                window.showToast("업데이트 실패: " + e.message, "error", true);
            }
        };

        window.loadAdminLiveries = async () => {
            const listContainer = document.getElementById('liveryListContainer');
            listContainer.innerHTML = '<div class="text-center text-gray-400 py-10 text-sm">Loading liveries...</div>';
            try {
                const q = query(collection(db, "liveries"), orderBy("createdAt", "desc"));
                const snapshot = await getDocs(q);
                let html = '';
                const list = []; // Temp list to store data

                if(snapshot.empty) html = '<div class="text-center text-gray-400 py-10 text-sm">No uploaded liveries.</div>';
                else {
                    snapshot.forEach(doc => {
                        const item = { id: doc.id, ...doc.data() };
                        list.push(item); // Add to cache

                        html += `
                            <div class="bg-white p-4 rounded border border-gray-200 mb-3 flex justify-between items-center hover:shadow-sm">
                                <div class="flex items-center gap-3">
                                    <div class="w-12 h-8 bg-gray-100 rounded overflow-hidden"><img src="${convertImageUrl(item.image)}" class="w-full h-full object-cover"></div>
                                    <div>
                                        <h4 class="font-bold text-sm text-gray-800">${item.title}</h4>
                                        <p class="text-[10px] text-gray-500">${item.addon} • ${item.version} • <span class="text-blue-500">${item.simulator === 'msfs2024' ? '2024' : '2020'}</span></p>
                                    </div>
                                </div>
                                <div class="flex gap-2">
                                    <button onclick="openEditModal('${item.id}')" class="text-xs text-blue-500 hover:bg-blue-50 px-2 py-1 rounded font-bold">${window.getText('btn_edit')}</button>
                                    <button onclick="openDeleteModal('livery', '${item.id}')" class="text-xs text-red-500 hover:bg-red-50 px-2 py-1 rounded font-bold">Delete</button>
                                </div>
                            </div>
                        `;
                    });
                }
                window.adminLiveryList = list; // Save cache for Edit modal
                listContainer.innerHTML = html;
            } catch(e) { console.error(e); }
        };

        window.toggleComplete = async (id, currentStatus) => {
            try {
                await updateDoc(doc(db, "requests", id), { completed: !currentStatus });
                window.loadAdminRequests();
                window.showToast("toast_status_update", "success");
            } catch(e) { window.showToast("toast_update_fail", "error"); }
        };

        window.openAdminLogin = () => {
            const user = auth.currentUser;
            if(user && !user.isAnonymous) {
                window.openAdminDashboard();
            } else {
                document.getElementById('adminLoginModal').classList.remove('hidden');
            }
        };

        window.openAdminDashboard = () => {
            document.getElementById('adminDashModal').classList.remove('hidden');
            window.switchAdminTab('requests'); // Default tab
        }

        window.switchAdminTab = (tab) => {
            document.getElementById('view-requests').classList.add('hidden');
            document.getElementById('view-liveries').classList.add('hidden');
            document.getElementById('tab-requests').classList.remove('active');
            document.getElementById('tab-liveries').classList.remove('active');
            
            document.getElementById(`view-${tab}`).classList.remove('hidden');
            document.getElementById(`tab-${tab}`).classList.add('active');

            if(tab === 'requests') window.loadAdminRequests();
            if(tab === 'liveries') window.loadAdminLiveries();
        }

        // Start App
        window.setLanguage('en'); // Initialize text on load (Fix for empty notice)
        loadLiveries();
    