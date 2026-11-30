      function fillProfileDetails(user) {
        function set(id, val) {
          var el = document.getElementById(id);
          if (el) el.textContent = val && val !== '' ? val : '—';
        }
        set('profile-name', user.name);
        set('profile-role', user.role);
        set('profile-id', 'NOKJ-' + String(user.id).padStart(4, '0'));
        set('profile-email', user.email);
        set('profile-phone', user.phone);
        set('profile-dob', user.dob);
        set('profile-country', user.country);
        set('profile-address', user.address);
        set('profile-emergency', user.emergencyContact);
        set('profile-bio', user.bio);
      }

      function toggleExpand(expandId) {
        expandedRows[expandId] = !expandedRows[expandId];
        var activePage = document.querySelector('.page.active');
        if (activePage) {
          if (activePage.id === 'students') renderStudents();
          else if (activePage.id === 'courses-admin') renderCourses();
        }
        setLanguage(currentLang);
      }

      // ============================================================
      //  MODAL HELPERS
      // ============================================================
      var modalType, modalMode, editingId, enrollStudentId;

      function studentModalFields(s) {
          var edit = !!s;
          var v = function(k) { return s && s[k] ? s[k] : ''; };
          var statusOptions = ['Active', 'Warning', 'Inactive'].map(function(st) {
            return '<option value="' + st + '"' + ((s && s.status === st) || (!s && st === 'Active') ? ' selected' : '') +
              '>' + st + '</option>';
          }).join('');
          return '<label>Name</label><input type="text" id="modal-name" value="' + v('name') +
            '" placeholder="Full name" />' +
            '<label>Email</label><input type="email" id="modal-email" value="' + v('email') +
            '" placeholder="student@example.com" />' +
            '<label>Password</label><input type="password" id="modal-password" placeholder="' + (edit ?
              'Leave blank to keep current' : 'Min 6 characters') + '" />' +
            '<label>Status</label><select id="modal-status">' + statusOptions + '</select>' +
            '<div id="modal-warning-note-wrap" style="display:none;"><label>' + tr('Reason for warning') +
            ' <span style="color:var(--danger);">*</span></label>' +
            '<textarea id="modal-warning-note" placeholder="' + tr('Describe the issue that led to this warning') +
            '">' + v('warningNote') + '</textarea></div>' +
            '<label>Phone</label><input type="tel" id="modal-student-phone" value="' + v('phone') + '" />' +
            '<label>Date of birth</label><input type="date" id="modal-student-dob" value="' + v('dob') + '" />' +
            '<label>Country</label><input type="text" id="modal-student-country" value="' + v('country') + '" />' +
            '<label>Address</label><input type="text" id="modal-student-address" value="' + v('address') + '" />' +
            '<label>Emergency contact</label><input type="text" id="modal-student-emergency" value="' + v(
            'emergencyContact') + '" />' +
            '<label>About</label><textarea id="modal-student-bio" placeholder="Notes about this student">' + v('bio') +
            '</textarea>';
        }

        function syncStudentWarningField() {
          var st = document.getElementById('modal-status');
          var wrap = document.getElementById('modal-warning-note-wrap');
          if (!st || !wrap) return;
          wrap.style.display = st.value === 'Warning' ? 'block' : 'none';
        }

        function openModal(type, mode, data) {
        modalType = type;
        modalMode = mode;
        if (mode === 'add') {
          if (type === 'student') {
            document.getElementById('modal-title').textContent = 'Add Student';
            document.getElementById('modal-sub').textContent = 'Enter student details';
            document.getElementById('modal-fields').innerHTML = studentModalFields(null);
            syncStudentWarningField();
            document.getElementById('modal-status').addEventListener('change', syncStudentWarningField);
            editingId = null;
          } else if (type === 'course') {
            document.getElementById('modal-title').textContent = 'Add Course';
            document.getElementById('modal-sub').textContent = 'Enter course details';
            document.getElementById('modal-fields').innerHTML =
              '<label>Course Name</label><input type="text" id="modal-course-name" placeholder="e.g. Physics" />' +
              '<label>Teacher</label><select id="modal-course-teacher">' + teachers.map(function(t) {
                return '<option value="' + t.id + '">' + t.name + '</option>';
              }).join('') + '</select>' +
              '<label>Description</label><input type="text" id="modal-course-description" placeholder="e.g. Year 10 Physics" />';
            editingId = null;
          } else if (type === 'announcement') {
            document.getElementById('modal-title').textContent = 'Add Announcement';
            document.getElementById('modal-sub').textContent = 'Fill in the details below.';
            document.getElementById('modal-fields').innerHTML =
              '<label>Title</label><input type="text" id="modal-ann-title" placeholder="Announcement title" />' +
              '<label>Subtitle (optional)</label><input type="text" id="modal-ann-subtitle" placeholder="Short subtitle" />' +
              '<label>Content</label><textarea id="modal-ann-content" placeholder="Announcement content"></textarea>';
            editingId = null;
          } else if (type === 'courseRequest') {
            document.getElementById('modal-title').textContent = tr('Suggest a new course');
            document.getElementById('modal-sub').textContent = tr('Fill in the course details below.');
            document.getElementById('modal-fields').innerHTML =
              '<label>' + tr('Course Name') + '</label><input type="text" id="modal-course-name" placeholder="' + tr('e.g. Physics') + '" />' +
              '<label>' + tr('Description') + '</label><input type="text" id="modal-course-description" placeholder="' + tr('e.g. Year 10 Physics') + '" />' +
              '<p style="color:var(--muted);font-size:13px;">' + tr('An admin will review your request before the course goes live.') + '</p>';
            editingId = null;
          } else {
            document.getElementById('modal-title').textContent = 'Add Budget Entry';
            document.getElementById('modal-sub').textContent = 'Enter budget details';
            document.getElementById('modal-fields').innerHTML =
              '<label>Category</label><input type="text" id="modal-category" placeholder="e.g. Student Fees" />' +
              '<label>Type</label><select id="modal-type"><option value="Income">Income</option><option value="Expense">Expense</option></select>' +
              '<label>Amount ($)</label><input type="number" id="modal-amount" placeholder="Enter amount" min="0" step="1" />' +
              '<label>Date</label><input type="date" id="modal-date" />' +
              '<label>Status</label><select id="modal-status"><option value="Paid">Paid</option><option value="Pending">Pending</option><option value="Unpaid">Unpaid</option></select>';
            editingId = null;
          }
        } else {
          if (type === 'profile') {
            var u = currentUser || {};
            document.getElementById('modal-title').textContent = 'Edit profile';
            document.getElementById('modal-sub').textContent = 'Update your personal information';
            document.getElementById('modal-fields').innerHTML =
              '<label>Full Name</label><input type="text" id="modal-profile-name" value="' + (u.name || '') + '" />' +
              '<label>Phone</label><input type="tel" id="modal-profile-phone" value="' + (u.phone || '') + '" />' +
              '<label>Date of birth</label><input type="date" id="modal-profile-dob" value="' + (u.dob || '') + '" />' +
              '<label>Country</label><input type="text" id="modal-profile-country" value="' + (u.country || '') + '" />' +
              '<label>Address</label><input type="text" id="modal-profile-address" value="' + (u.address || '') + '" />' +
              '<label>Emergency contact</label><input type="text" id="modal-profile-emergency" value="' + (u.emergencyContact || '') +
              '" />' +
              '<label>About me</label><textarea id="modal-profile-bio" placeholder="Tell us about yourself">' + (u.bio || '') +
              '</textarea>';
            editingId = null;
          } else if (type === 'student') {
            var s = students.find(function(st) { return st.id === data.id; });
            if (s) {
              editingId = s.id;
              document.getElementById('modal-fields').innerHTML = studentModalFields(s);
              syncStudentWarningField();
              document.getElementById('modal-status').addEventListener('change', syncStudentWarningField);
            }
          } else if (type === 'course') {
            var c = courses.find(function(co) { return co.id === data.id; });
            if (c) {
              editingId = c.id;
              document.getElementById('modal-fields').innerHTML =
                '<label>Course Name</label><input type="text" id="modal-course-name" value="' + c.name + '" />' +
                '<label>Teacher</label><select id="modal-course-teacher">' + teachers.map(function(t) {
                  return '<option value="' + t.id + '"' + (t.id === c.teacherId ? ' selected' : '') + '>' + t
                    .name + '</option>';
                }).join('') + '</select>' +
                '<label>Description</label><input type="text" id="modal-course-description" value="' + c
                .description + '" />';
            }
          } else if (type === 'announcement') {
            var a = announcements.find(function(an) { return an.id === data.id; });
            if (a) {
              editingId = a.id;
              document.getElementById('modal-fields').innerHTML =
                '<label>Title</label><input type="text" id="modal-ann-title" value="' + a.title + '" />' +
                '<label>Subtitle (optional)</label><input type="text" id="modal-ann-subtitle" value="' +
                (a.subtitle || '') + '" />' +
                '<label>Content</label><textarea id="modal-ann-content">' + announcementText(a) + '</textarea>';
            }
          } else if (type === 'courseRequest') {
            var cr = courses.find(function(co) { return co.id === data.id; });
            if (cr) {
              editingId = cr.id;
              document.getElementById('modal-title').textContent = tr('Edit course description');
              document.getElementById('modal-sub').textContent = tr('Propose a new description for your course.');
              document.getElementById('modal-fields').innerHTML =
                '<label>' + tr('Course Name') + '</label><input type="text" id="modal-course-name" value="' + escapeHtml(cr.name) + '" disabled />' +
                '<label>' + tr('Description') + '</label><input type="text" id="modal-course-description" value="' + escapeHtml(cr.description || '') + '" />' +
                '<p style="color:var(--muted);font-size:13px;">' + tr('Only the description can be changed by the teacher. The edit applies after an admin approves.') + '</p>';
            }
          } else {
            var b = budgetEntries.find(function(bg) { return bg.id === data.id; });
            if (b) {
              editingId = b.id;
              var isIncome = b.type === 'Income';
              document.getElementById('modal-fields').innerHTML =
                '<label>Category</label><input type="text" id="modal-category" value="' + b.category + '" />' +
                '<label>Type</label><select id="modal-type"><option value="Income"' + (isIncome ? ' selected' :
                  '') + '>Income</option><option value="Expense"' + (!isIncome ? ' selected' : '') +
                '>Expense</option></select>' +
                '<label>Amount ($)</label><input type="number" id="modal-amount" value="' + Math.abs(b.amount) +
                '" min="0" step="1" />' +
                '<label>Date</label><input type="date" id="modal-date" value="' + b.date + '" />' +
                '<label>Status</label><select id="modal-status"><option value="Paid"' + (b.status === 'Paid' ?
                  ' selected' : '') + '>Paid</option><option value="Pending"' + (b.status === 'Pending' ?
                  ' selected' : '') + '>Pending</option><option value="Unpaid"' + (b.status === 'Unpaid' ?
                  ' selected' : '') + '>Unpaid</option></select>';
            }
          }
        }
        document.getElementById('modal-overlay').classList.add('open');
        setLanguage(currentLang);
      }

      function closeModal() {
        document.getElementById('modal-overlay').classList.remove('open');
        document.getElementById('modal-form').reset();
      }

      function handleModalSubmit(e) {
        e.preventDefault();
        var type = modalType;
        if (type === 'profile') {
          if (!currentUser) return;
          var pname = document.getElementById('modal-profile-name').value.trim();
          if (!pname) { alert(tr('Please fill in all fields')); return; }
          currentUser.name = pname;
          currentUser.phone = document.getElementById('modal-profile-phone').value.trim();
          currentUser.dob = document.getElementById('modal-profile-dob').value;
          currentUser.country = document.getElementById('modal-profile-country').value.trim();
          currentUser.address = document.getElementById('modal-profile-address').value.trim();
          currentUser.emergencyContact = document.getElementById('modal-profile-emergency').value.trim();
          currentUser.bio = document.getElementById('modal-profile-bio').value.trim();
          var arr = currentUser.role === 'Student' ? students : (currentUser.role === 'Teacher' ? teachers : admins);
          var idx = arr.findIndex(function(x) { return x.id === currentUser.id; });
          if (idx !== -1) arr[idx] = currentUser;
          saveData();
          localStorage.setItem('nokj-user', JSON.stringify(currentUser));
          showApp(currentUser);
          closeModal();
          setLanguage(currentLang);
          return;
        }
        if (type === 'student') {
          var name = document.getElementById('modal-name').value.trim();
          var email = document.getElementById('modal-email').value.trim();
          var password = document.getElementById('modal-password').value.trim();
          var status = document.getElementById('modal-status').value;
          var warningNote = document.getElementById('modal-warning-note') ?
            document.getElementById('modal-warning-note').value.trim() : '';
          if (status === 'Warning' && !warningNote) {
            alert(tr('Please explain the reason for the warning status.'));
            return;
          }
          if (!name || !email) { alert(tr('Please fill in all fields')); return; }
          var extra = {
            phone: document.getElementById('modal-student-phone') ? document.getElementById('modal-student-phone').value.trim() : '',
            dob: document.getElementById('modal-student-dob') ? document.getElementById('modal-student-dob').value : '',
            country: document.getElementById('modal-student-country') ? document.getElementById('modal-student-country').value.trim() : '',
            address: document.getElementById('modal-student-address') ? document.getElementById('modal-student-address').value.trim() : '',
            emergencyContact: document.getElementById('modal-student-emergency') ? document.getElementById('modal-student-emergency').value.trim() : '',
            bio: document.getElementById('modal-student-bio') ? document.getElementById('modal-student-bio').value.trim() : '',
            warningNote: status === 'Warning' ? warningNote : ''
          };
          if (modalMode === 'add') {
            if (getUserByEmail(email)) { alert(tr('Email already exists.')); return; }
            students.push(Object.assign({ id: generateId(), name: name, email: email, password: password || 'password123',
              role: 'Student', status: status, createdAt: new Date().toISOString().split('T')[0] }, extra));
          } else {
            var index = students.findIndex(function(s) { return s.id === editingId; });
            if (index !== -1) {
              students[index].name = name;
              students[index].email = email;
              if (password) students[index].password = password;
              students[index].status = status;
              Object.keys(extra).forEach(function(k) { students[index][k] = extra[k]; });
            }
          }
          saveData();
          renderStudents();
          closeModal();
        } else if (type === 'announcement') {
          var annTitle = document.getElementById('modal-ann-title').value.trim();
          var annSubtitle = document.getElementById('modal-ann-subtitle') ?
            document.getElementById('modal-ann-subtitle').value.trim() : '';
          var annContent = document.getElementById('modal-ann-content').value.trim();
          if (!annTitle || !annContent) { alert(tr('Please fill in all fields')); return; }
          if (modalMode === 'add') {
            announcements.unshift({ id: announcements.length ? Math.max.apply(null, announcements.map(function(x) {
                return x.id; })) + 1 : 1, title: annTitle, subtitle: annSubtitle, content: annContent,
              author: currentUser ? currentUser.name : 'Admin', date: new Date().toISOString() });
          } else {
            var index = announcements.findIndex(function(an) { return an.id === editingId; });
            if (index !== -1) { announcements[index].title = annTitle;
              announcements[index].subtitle = annSubtitle;
              announcements[index].content = annContent; }
          }
          saveData();
          renderAnnouncements();
          updateAdminStats();
          closeModal();
        } else if (type === 'course') {
          var name = document.getElementById('modal-course-name').value.trim();
          var teacherId = parseInt(document.getElementById('modal-course-teacher').value);
          var description = document.getElementById('modal-course-description').value.trim();
          if (!name || !teacherId) { alert(tr('Please fill in all fields')); return; }
          if (modalMode === 'add') {
            courses.push({ id: courses.length + 1, name: name, teacherId: teacherId, description: description });
          } else {
            var index = courses.findIndex(function(c) { return c.id === editingId; });
            if (index !== -1) { courses[index] = { id: editingId, name: name, teacherId: teacherId,
              description: description }; }
          }
          saveData();
          renderCourses();
          renderStudentCourses();
          closeModal();
        } else if (type === 'courseRequest') {
          var courseName = document.getElementById('modal-course-name').value.trim();
          var courseDesc = document.getElementById('modal-course-description').value.trim();
          if (!courseName || !courseDesc) { alert(tr('Please fill in all fields')); return; }
          if (modalMode === 'add') {
            if (courseRequests.some(function(r) { return r.type === 'create' && r.status === 'pending'; })) {
              alert(tr('You already have a new course request pending.'));
              return;
            }
            courseRequests.push({ id: Date.now(), type: 'create', status: 'pending', teacherId: currentUser ? currentUser.id : null,
              name: courseName, description: courseDesc, date: new Date().toISOString() });
          } else {
            if (courseRequests.some(function(r) { return r.type === 'edit' && r.status === 'pending' && r.courseId === editingId; })) {
              alert(tr('An edit request for this course is already pending.'));
              return;
            }
            var teacherCourse = courses.find(function(x) { return x.id === editingId; });
            if (teacherCourse && teacherCourse.teacherId === currentUser.id) {
              courseRequests.push({ id: Date.now(), type: 'edit', status: 'pending', teacherId: currentUser.id, courseId: editingId,
                name: teacherCourse.name, description: courseDesc, date: new Date().toISOString() });
            }
          }
          saveData();
          closeModal();
          renderTeacherCourses();
          renderCourseRequests();
        } else {
          var category = document.getElementById('modal-category').value.trim();
          var type = document.getElementById('modal-type').value;
          var amount = parseFloat(document.getElementById('modal-amount').value);
          var date = document.getElementById('modal-date').value;
          var status = document.getElementById('modal-status').value;
          if (!category || isNaN(amount) || !date) { alert(tr('Please fill in all fields')); return; }
          var finalAmount = type === 'Income' ? amount : -amount;
          if (modalMode === 'add') {
            budgetEntries.push({ id: budgetEntries.length + 1, category: category, type: type, amount: finalAmount,
              date: date, status: status });
          } else {
            var index = budgetEntries.findIndex(function(b) { return b.id === editingId; });
            if (index !== -1) { budgetEntries[index] = { id: editingId, category: category, type: type,
                amount: finalAmount, date: date, status: status }; }
          }
          saveData();
          renderBudget();
          closeModal();
        }
        setLanguage(currentLang);
      }

      // The groups a student is currently in, read before enrolment is changed.
      function enrolmentsBeforeRemoval(studentId) {
        return enrollments.filter(function(e) { return e.studentId === studentId; })
          .map(function(e) { return e.courseId; });
      }

      function deleteEntry(type, id) {
        if (!confirm(tr('Are you sure you want to delete this entry?'))) return;
        if (type === 'student') {
          // Leaving a course never deletes the work: it is kept for 30 days so
          // a removal done by mistake can be put right. Each group the student
          // was in needs its own retention record, or the work would be kept
          // for ever.
          enrolmentsBeforeRemoval(id).forEach(function(courseId) {
            startProgressRetention(id, courseId);
          });
          enrollments = enrollments.filter(function(e) { return e.studentId !== id; });
          students = students.filter(function(s) { return s.id !== id; });
          renderStudents();
          renderStudentCourses();
        } else if (type === 'course') {
          enrollments = enrollments.filter(function(e) { return e.courseId !== id; });
          courses = courses.filter(function(c) { return c.id !== id; });
          renderCourses();
          renderStudentCourses();
        } else if (type === 'budget') {
          budgetEntries = budgetEntries.filter(function(b) { return b.id !== id; });
          renderBudget();
        } else if (type === 'announcement') {
          announcements = announcements.filter(function(a) { return a.id !== id; });
          saveData();
          renderAnnouncements();
          updateAdminStats();
          return;
        }
        saveData();
        updateAdminStats();
        setLanguage(currentLang);
      }

      function openEnrollModal(studentId) {
        enrollStudentId = studentId;
        var student = students.find(function(s) { return s.id === studentId; });
        if (!student) return;
        if (student.status !== 'Active') {
          alert(tr('Students with a Warning or Inactive status cannot be enrolled.'));
          return;
        }
        document.getElementById('enroll-modal-title').textContent = 'Enroll Student';
        document.getElementById('enroll-modal-sub').textContent = 'Select courses for ' + student.name;
        document.getElementById('enroll-info-grid').innerHTML =
          '<label>Phone</label><input type="tel" id="enroll-phone" value="' + (student.phone || '') + '" />' +
          '<label>Date of birth</label><input type="date" id="enroll-dob" value="' + (student.dob || '') + '" />' +
          '<label>Country</label><input type="text" id="enroll-country" value="' + (student.country || '') + '" />' +
          '<label>Address</label><input type="text" id="enroll-address" value="' + (student.address || '') + '" />' +
          '<label>Emergency contact</label><input type="text" id="enroll-emergency" value="' + (student.emergencyContact || '') +
          '" />';
        var enrolledIds = getEnrolledCourseIds(studentId);
        var html = '';
        if (courses.length === 0) html = '<p style="color:var(--muted);padding:20px;text-align:center;">No courses available.</p>';
        else courses.forEach(function(c) {
          var checked = enrolledIds.includes(c.id) ? 'checked' : '';
          // A course at capacity can only stay checked if this student is in it.
          var full = isCourseFull(c.id) && !checked;
          var seats = c.capacity ? '<span class="pill warning">' + getCourseStudentCount(c.id) + ' / ' + c.capacity +
            '</span>' : '';
          html += '<div class="enrollment-item"><input type="checkbox" id="enroll-course-' + c.id + '" value="' + c
            .id + '" ' + checked + (full ? ' disabled' : '') + ' /><label for="enroll-course-' + c.id + '"><strong>' +
            escapeHtml(c.name) + '</strong>' + (full ? ' <span class="pill danger">' + tr('Full') + '</span>' : '') +
            '</label><span class="course-teacher">' + escapeHtml(getTeacherName(c.teacherId)) + '</span>' + seats + '</div>';
        });
        document.getElementById('enrollment-list').innerHTML = html;
        document.getElementById('enroll-modal-overlay').classList.add('open');
        setLanguage(currentLang);
      }

      function closeEnrollModal() {
        document.getElementById('enroll-modal-overlay').classList.remove('open');
        enrollStudentId = null;
      }

      function saveEnrollments() {
        if (enrollStudentId === null) return;
        var student = students.find(function(s) { return s.id === enrollStudentId; });
        if (!student) return;
        if (student.status !== 'Active') {
          alert(tr('Students with a Warning or Inactive status cannot be enrolled.'));
          closeEnrollModal();
          return;
        }
        student.phone = document.getElementById('enroll-phone') ? document.getElementById('enroll-phone').value.trim() : '';
        student.dob = document.getElementById('enroll-dob') ? document.getElementById('enroll-dob').value : '';
        student.country = document.getElementById('enroll-country') ? document.getElementById('enroll-country').value.trim() : '';
        student.address = document.getElementById('enroll-address') ? document.getElementById('enroll-address').value.trim() : '';
        student.emergencyContact = document.getElementById('enroll-emergency') ? document.getElementById('enroll-emergency').value.trim() :
          '';
        var checkboxes = document.getElementById('enrollment-list').querySelectorAll('input[type="checkbox"]');
        var selectedIds = [];
        checkboxes.forEach(function(cb) { if (cb.checked) selectedIds.push(parseInt(cb.value)); });
        // Re-check capacity at save time: the list may have gone stale.
        var blocked = selectedIds.filter(function(id) {
          var wasEnrolled = enrollments.some(function(e) { return e.studentId === enrollStudentId && e.courseId === id; });
          return !wasEnrolled && isCourseFull(id);
        });
        if (blocked.length) {
          alert(tr('These courses are already full: ') + blocked.map(getCourseName).join(', '));
          return;
        }
        // Moving a student between groups is a removal from the old one and an
        // addition to the new one, so the old group's work is kept for 30 days.
        enrolmentsBeforeRemoval(enrollStudentId).forEach(function(courseId) {
          if (selectedIds.indexOf(courseId) === -1) startProgressRetention(enrollStudentId, courseId);
        });
        enrollments = enrollments.filter(function(e) { return e.studentId !== enrollStudentId; });
        selectedIds.forEach(function(courseId) { enrollments.push({ studentId: enrollStudentId, courseId: courseId }); });
        saveData();
        renderStudents();
        renderCourses();
        renderStudentCourses();
        closeEnrollModal();
        setLanguage(currentLang);
      }

      // ============================================================
      //  APPLICATIONS (teacher approvals + enrollment requests)
      // ============================================================
      function renderTeacherAuthKeys() {
        var section = document.getElementById('teacher-authkey-section');
        if (!section || !currentUser) return;
        var isAdmin = currentUser.role === 'Admin';
        section.style.display = isAdmin ? 'block' : 'none';
        if (!isAdmin) return;
        var body = document.getElementById('teacher-key-table-body');
        if (!body) return;
        var keys = teacherAuthKeys.slice().reverse();
        document.getElementById('teacher-key-count').textContent = keys.length + ' ' + tr('keys');
        if (keys.length === 0) {
          body.innerHTML = '<tr><td colspan="5" style="color:var(--muted);padding:18px;">' +
            tr('No keys generated yet.') + '</td></tr>';
          return;
        }
        body.innerHTML = '';
        keys.forEach(function(k) {
          var row = document.createElement('tr');
          var statusHtml = k.used ? '<span class="pill warning">' + tr('Used') + '</span>' :
            '<span class="pill">' + tr('Active') + '</span>';
          row.innerHTML = '<td><code style="font-weight:700;letter-spacing:1px;">' + escapeHtml(k.key) + '</code></td>' +
            '<td>' + statusHtml + '</td><td>' + escapeHtml(k.usedByName || '—') + '</td>' +
            '<td>' + (k.createdAt ? formatDate(k.createdAt) : '—') + '</td>' +
            '<td>' + (k.used ? '' : '<button class="action-btn delete" data-key-revoke="' + k.id + '" title="' +
              tr('Revoke') + '">🗑️</button>') + '</td>';
          body.appendChild(row);
        });
        body.querySelectorAll('[data-key-revoke]').forEach(function(btn) {
          btn.addEventListener('click', function() {
            var id = btn.dataset.keyRevoke;
            if (!confirm(tr('Revoke this key? It can no longer be used to sign up.'))) return;
            teacherAuthKeys = teacherAuthKeys.filter(function(x) { return String(x.id) !== String(id); });
            saveData();
            renderTeacherAuthKeys();
            setLanguage(currentLang);
          });
        });
        setLanguage(currentLang);
      }

      function renderApprovals() {
        if (!currentUser || (currentUser.role !== 'Admin' && currentUser.role !== 'Teacher')) return;

        // A teacher only ever sees student enrollments into their own courses,
        // so the page must not promise them teacher-application review.
        var subheading = document.getElementById('approvals-subheading');
        if (subheading) {
          subheading.textContent = currentUser.role === 'Admin' ?
            tr('Review and approve or refuse teacher and student enrollment requests.') :
            tr('Review and approve or refuse student enrollment requests for your courses.');
        }

        var teacherSection = document.getElementById('teacher-applications-section');
        if (teacherSection) teacherSection.style.display = currentUser.role === 'Admin' ? 'block' : 'none';

        var body = document.getElementById('approval-table-body');
        if (currentUser.role === 'Admin' && body) {
          var query = document.getElementById('approval-search') ? document.getElementById('approval-search').value.trim()
            .toLowerCase() : '';
          var list = pendingTeachers.filter(function(p) {
            return !query ||
              (p.name && p.name.toLowerCase().indexOf(query) !== -1) ||
              (p.email && p.email.toLowerCase().indexOf(query) !== -1);
          });
          if (!list.length) {
            body.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:24px;">' + tr(
              'No teacher applications.') + '</td></tr>';
          } else {
            body.innerHTML = list.map(function(p) {
              return '<tr><td>' + escapeHtml(p.name) + '</td><td>' + escapeHtml(p.email) + '</td><td>' +
                (p.appliedAt ? formatDate(p.appliedAt) : (p.createdAt || '—')) +
                '</td><td>' +
                '<button class="approve-btn" data-id="' + p.id + '">✓ ' + tr('Approve') + '</button> ' +
                '<button class="danger-button" data-action="refuse" data-id="' + p.id + '">✕ ' + tr('Refuse') +
                '</button></td></tr>';
            }).join('');
          }
          document.getElementById('approval-count').textContent = list.length + ' ' + tr('applications');
          document.getElementById('approval-total').textContent = pendingTeachers.length;
        }

        renderEnrollApprovals();
        renderCourseRequests();
        setLanguage(currentLang);
      }

      function renderEnrollApprovals() {
        var body = document.getElementById('enroll-approval-table-body');
        if (!body) return;
        var filterCourseIds = null;
        if (currentUser && currentUser.role === 'Teacher') {
          filterCourseIds = courses.filter(function(c) { return c.teacherId === currentUser.id; }).map(function(c) {
            return c.id; });
        }
        var list = enrollRequests.filter(function(r) { return r.status === 'pending'; });
        if (filterCourseIds) list = list.filter(function(r) { return filterCourseIds.indexOf(r.courseId) !== -1; });

        var html = list.map(function(r) {
          var s = students.find(function(x) { return x.id === r.studentId; });
          var c = courses.find(function(x) { return x.id === r.courseId; });
          var statusBadge = '<span class="status-badge ' + (s ? s.status.toLowerCase() : 'inactive') + '">' + (s ? tr(
            s.status) : '—') + '</span>';
          if (s && s.warningNote && s.status === 'Warning') statusBadge += '<div style="font-size:11px;color:var(--muted);margin-top:4px;">⚠️ ' +
            escapeHtml(s.warningNote) + '</div>';
          return '<tr><td>' + (s ? escapeHtml(s.name) : '—') + '</td><td>' + statusBadge + '</td><td>' +
            (c ? escapeHtml(c.name) : '—') + '</td><td>' +
            (r.date ? formatDate(r.date) : '—') + '</td><td>' +
            '<button class="approve-btn" data-id="' + r.id + '">✓ ' + tr('Approve') + '</button> ' +
            '<button class="danger-button" data-action="refuse" data-id="' + r.id + '">✕ ' + tr('Refuse') +
            '</button></td></tr>';
        }).join('');
        if (!list.length) {
          html = '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:24px;">' + tr(
            'No enrollment requests.') + '</td></tr>';
        }
        body.innerHTML = html;
        document.getElementById('enroll-approval-count').textContent = list.length + ' ' + tr('applications');
        document.getElementById('enroll-approval-total').textContent = enrollRequests.filter(function(r) {
          return r.status === 'pending';
        }).length;
      }

      function approveEnroll(id) {
        var r = enrollRequests.find(function(x) { return x.id === id; });
        if (!r) return;
        var s = students.find(function(x) { return x.id === r.studentId; });
        if (!s) { refuseEnroll(id); return; }
        if (s.status !== 'Active') {
          alert(tr('This student cannot be enrolled while their status is Warning or Inactive.'));
          return;
        }
        if (isCourseFull(r.courseId)) {
          alert(tr('This course is full.'));
          return;
        }
        // A private course is invite-only, so it is never granted by approval.
        if (!isCoursePublic(r.courseId)) {
          alert(tr('This course is invite-only. Refuse the request and ask the student to join with the course code.'));
          return;
        }
        enrollRequests = enrollRequests.filter(function(x) { return x.id !== id; });
        enrollments.push({ studentId: r.studentId, courseId: r.courseId });
        saveData();
        renderEnrollApprovals();
        renderStudents();
        renderCourses();
        renderStudentCourses();
        updateAdminStats();
        setLanguage(currentLang);
      }

      function refuseEnroll(id) {
        enrollRequests = enrollRequests.filter(function(x) { return x.id !== id; });
        saveData();
        renderEnrollApprovals();
        setLanguage(currentLang);
      }

      function approveTeacher(id) {
        var idx = pendingTeachers.findIndex(function(p) { return p.id === id; });
        if (idx === -1) return;
        if (typeof apiEnabled === 'function' && apiEnabled() && typeof apiToken === 'function' && apiToken()) {
          apiApproveTeacher(id).catch(function() { /* offline: local decision still stands */ });
        }
        var app = pendingTeachers[idx];
        pendingTeachers.splice(idx, 1);
        teachers.push({
          id: app.id,
          name: app.name,
          email: app.email,
          password: app.password,
          role: 'Teacher',
          status: 'Active',
          createdAt: app.createdAt || new Date().toISOString().split('T')[0],
          phone: app.phone || '',
          dob: app.dob || '',
          country: app.country || '',
          address: app.address || '',
          emergencyContact: app.emergencyContact || '',
          bio: app.bio || ''
        });
        saveData();
        renderApprovals();
        setLanguage(currentLang);
      }

      function refuseTeacher(id) {
        if (typeof apiEnabled === 'function' && apiEnabled() && typeof apiToken === 'function' && apiToken()) {
          apiRejectTeacher(id).catch(function() { /* offline */ });
        }
        pendingTeachers = pendingTeachers.filter(function(p) { return p.id !== id; });
        saveData();
        renderApprovals();
        setLanguage(currentLang);
      }

      // ============================================================
      //  COURSE REQUESTS (teacher -> admin approval workflow)
      // ============================================================
      function renderCourseRequests() {
        var section = document.getElementById('course-request-section');
        if (!section) return;
        if (!currentUser || currentUser.role !== 'Admin') { section.style.display = 'none'; return; }
        var pending = courseRequests.filter(function(r) { return r.status === 'pending'; });
        section.style.display = 'block';
        var body = document.getElementById('course-request-table-body');
        if (!body) return;
        if (pending.length === 0) {
          body.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:24px;">' + tr(
            'No course requests.') + '</td></tr>';
        } else {
          body.innerHTML = pending.map(function(r) {
            var teacher = r.teacherId ? getTeacherName(r.teacherId) : '—';
            var typeLabel = r.type === 'create' ? tr('Create') : (r.type === 'edit' ? tr('Edit') : tr('Delete'));
            var courseName = (r.type !== 'create' && r.courseId) ? getCourseName(r.courseId) : (r.name || '—');
            var extra = (r.description && r.type !== 'delete') ?
              '<div style="font-size:12px;color:var(--muted);margin-top:4px;">' + escapeHtml(r.description) + '</div>' : '';
            return '<tr><td>' + escapeHtml(teacher) + '</td><td>' + typeLabel + '</td><td>' + escapeHtml(courseName) + extra +
              '</td><td>' + (r.date ? formatDate(r.date) : '—') + '</td><td>' +
              '<button class="approve-btn" data-id="' + r.id + '">✓ ' + tr('Approve') + '</button> ' +
              '<button class="danger-button" data-action="refuse" data-id="' + r.id + '">✕ ' + tr('Refuse') +
              '</button></td></tr>';
          }).join('');
        }
        var countEl = document.getElementById('course-request-count');
        if (countEl) countEl.textContent = pending.length + ' ' + tr('pending');
        var totalEl = document.getElementById('course-request-total');
        if (totalEl) totalEl.textContent = pending.length;
      }

      function approveCourseRequest(id) {
        var r = courseRequests.find(function(x) { return x.id === id; });
        if (!r) return;
        if (r.type === 'create') {
          courses.push({ id: nextCourseId(), name: r.name, teacherId: r.teacherId, description: r.description || '' });
        } else if (r.type === 'edit') {
          var tc = courses.find(function(x) { return x.id === r.courseId; });
          if (tc) tc.description = r.description;
        } else if (r.type === 'delete') {
          var delId = r.courseId;
          courses = courses.filter(function(x) { return x.id !== delId; });
          enrollments = enrollments.filter(function(e) { return e.courseId !== delId; });
          meetings = meetings.filter(function(m) { return m.courseId !== delId; });
          enrollRequests = enrollRequests.filter(function(x) { return x.courseId !== delId; });
          var keptTestIds = {};
          tests = tests.filter(function(t) { return t.courseId !== delId; });
          tests.forEach(function(t) { keptTestIds[t.id] = 1; });
          Object.keys(testSubmissions).forEach(function(k) {
            var tid = parseInt(k.split('-')[0]);
            if (!keptTestIds[tid]) delete testSubmissions[k];
          });
        }
        courseRequests = courseRequests.filter(function(x) { return x.id !== id; });
        saveData();
        renderCourseRequests();
        renderCourses();
        renderStudentCourses();
        renderTeacherCourses();
        updateAdminStats();
        setLanguage(currentLang);
      }

      function refuseCourseRequest(id) {
        courseRequests = courseRequests.filter(function(x) { return x.id !== id; });
        saveData();
        renderCourseRequests();
        renderTeacherCourses();
        setLanguage(currentLang);
      }
