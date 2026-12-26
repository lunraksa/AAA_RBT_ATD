/* ==========================================================================
   AAA Robotics Attendance — Full Bilingual Engine (English: Ruda | Khmer: Dangrek)
   ========================================================================== */
(function () {
  const STORAGE_KEY = 'aaa_rbt_lang';

  // Complete English -> Khmer UI Dictionary (normalized lowercase keys)
  const KM_DICT = {
    // Brand, Titles & Top Navbar
    'aaa robotics attendance': 'ប្រព័ន្ធវត្តមាន AAA Robotics',
    'aaa robotics academy': 'សាលា AAA Robotics',
    'aaa rbt - student attendance & schedule system': 'AAA RBT - ប្រព័ន្ធវត្តមាន និងកាលវិភាគសិស្ស',
    'robotics attendance system': 'ប្រព័ន្ធវត្តមានរ៉ូបូទិក',
    'robotics™ attendance system': 'ប្រព័ន្ធវត្តមាន ROBOTICS™',
    'robotics system': 'ប្រព័ន្ធរ៉ូបូទិក',
    'robotics academy': 'សាលារ៉ូបូទិក',
    'loading workspace...': 'កំពុងផ្ទុកប្រព័ន្ធ...',
    'daily report': 'របាយការណ៍ប្រចាំថ្ងៃ',
    'logout': 'ចាកចេញ',
    'log out': 'ចាកចេញ',
    'login': 'ចូលប្រព័ន្ធ',
    'sign in': 'ចូលប្រព័ន្ធ',
    'sign out': 'ចាកចេញ',
    'confirm logout': 'បញ្ជាក់ការចាកចេញ',
    'force logout': 'បង្ខំឱ្យចាកចេញ',
    'not signed in': 'មិនទាន់ចូលប្រព័ន្ធ',
    'please log in': 'សូមចូលប្រព័ន្ធ',
    'please sign in to access attendance terminal': 'សូមចូលប្រព័ន្ធដើម្បីប្រើប្រាស់ប្រព័ន្ធវត្តមាន',
    'admin login': 'ចូលជាអ្នកគ្រប់គ្រង',
    'user login (read-only)': 'ចូលជាអ្នកមើល (មើលបានតែប៉ុណ្ណោះ)',
    'head administrator': 'អ្នកគ្រប់គ្រងជាន់ខ្ពស់',
    'head administrator:': 'អ្នកគ្រប់គ្រងជាន់ខ្ពស់៖',
    'head administrator control center': 'មជ្ឈមណ្ឌលគ្រប់គ្រងអ្នកគ្រប់គ្រងជាន់ខ្ពស់',
    'head admin managed': 'គ្រប់គ្រងដោយអ្នកគ្រប់គ្រងជាន់ខ្ពស់',
    'administrator': 'អ្នកគ្រប់គ្រង',
    'administrator & robotics lead': 'អ្នកគ្រប់គ្រង និងប្រធានផ្នែករ៉ូបូទិក',
    'system administrator': 'អ្នកគ្រប់គ្រងប្រព័ន្ធ',
    'robotics & ai department head': 'ប្រធានផ្នែករ៉ូបូទិក និង AI',
    'robotics teacher': 'គ្រូបង្រៀនរ៉ូបូទិក',
    'lead instructor': 'គ្រូបង្រៀនដឹកនាំ',
    'school director': 'នាយកសាលា',
    'read-only staff': 'បុគ្គលិកមើលបានតែប៉ុណ្ណោះ',
    'read only': 'មើលបានតែប៉ុណ្ណោះ',
    'read-only mode:': 'របៀបមើលបានតែប៉ុណ្ណោះ៖',
    'attendance check-in and data mutations are locked for user accounts. sign in as an administrator to record check-ins.': 'ការចុះឈ្មោះវត្តមាន និងការកែប្រែទិន្នន័យត្រូវបានចាក់សោសម្រាប់គណនីអ្នកមើល។ សូមចូលជាអ្នកគ្រប់គ្រងដើម្បីកត់ត្រាវត្តមាន។',
    'notifications': 'ការជូនដំណឹង',
    'no notifications yet': 'មិនទាន់មានការជូនដំណឹងទេ',
    'live admin logins, security & activity alerts': 'ការចូលប្រព័ន្ធ សុវត្ថិភាព និងសកម្មភាពផ្ទាល់',
    'admin logins, check-in edits, and system updates will appear here automatically.': 'ការចូលប្រព័ន្ធ ការកែម៉ោងចូលរៀន និងការធ្វើបច្ចុប្បន្នភាពប្រព័ន្ធនឹងបង្ហាញនៅទីនេះដោយស្វ័យប្រវត្តិ។',
    'mark read': 'សម្គាល់ថាបានអាន',
    'view full activity logs →': 'មើលកំណត់ត្រាសកម្មភាពទាំងអស់ →',
    'pull to refresh': 'ទាញចុះដើម្បីផ្ទុកឡើងវិញ',

    // Sidebar & Mobile Bottom Navigation
    'menu': 'ម៉ឺនុយ',
    'insights': 'ទិន្នន័យសង្ខេប',
    'academic': 'ការសិក្សា',
    'system': 'ប្រព័ន្ធ',
    'home': 'ទំព័រដើម',
    'check in': 'ចុះឈ្មោះចូលរៀន',
    'check-in': 'ចុះឈ្មោះចូលរៀន',
    'checked-in': 'បានចុះឈ្មោះ',
    'attendance': 'វត្តមានសិស្ស',
    'attendance logs': 'កំណត់ត្រាវត្តមាន',
    'student management': 'គ្រប់គ្រងសិស្ស',
    'students': 'សិស្ស',
    'student': 'សិស្ស',
    'dashboard': 'ផ្ទាំងគ្រប់គ្រង',
    'reports': 'របាយការណ៍',
    'terms': 'វគ្គសិក្សា',
    'exams': 'ការប្រឡង',
    'courses': 'មេរៀន',
    'logbook': 'សៀវភៅតាមដាន',
    'teacher portfolio': 'ប្រវត្តិគ្រូបង្រៀន',
    'my portfolio': 'ប្រវត្តិរបស់ខ្ញុំ',
    'view only': 'មើលបានតែប៉ុណ្ណោះ',
    'all days': 'គ្រប់ថ្ងៃ',
    'all study times': 'គ្រប់ម៉ោងសិក្សា',
    'hide checked-in': 'លាក់អ្នកបានចុះឈ្មោះ',
    'reset filters': 'សម្អាតតម្រង',
    'study time': 'ម៉ោងសិក្សា',
    'edit portfolio': 'កែប្រែប្រវត្តិគ្រូ',
    'save portfolio': 'រក្សាទុកប្រវត្តិគ្រូ',
    '+ new teacher': '+ បន្ថែមគ្រូថ្មី',
    'about me': 'អំពីខ្ញុំ',
    'qualifications': 'គុណវុឌ្ឍិ និងការសិក្សា',
    'experience': 'បទពិសោធន៍ការងារ',
    'skills': 'ជំនាញ',
    'teaching highlights': 'សកម្មភាពបង្រៀនលេចធ្លោ',
    'contact me': 'ទំនាក់ទំនងខ្ញុំ',
    'send message': 'ផ្ញើសារ',
    'change photo': 'ប្តូររូបភាព',
    'upload photo': 'បង្ហោះរូបភាព',
    'print / pdf': 'បោះពុម្ព / PDF',
    'logs': 'កំណត់ត្រា',
    'settings': 'ការកំណត់',
    'language': 'ភាសា',

    // Top 4 KPI Stat Cards & Dashboard KPIs
    'total enrolled': 'សិស្សចុះឈ្មោះសរុប',
    'total enrolled:': 'សិស្សចុះឈ្មោះសរុប៖',
    'total enrolled students': 'សិស្សចុះឈ្មោះសរុប',
    'total students': 'សិស្សសរុប',
    'total students:': 'សិស្សសរុប៖',
    'present today': 'វត្តមានថ្ងៃនេះ',
    'absent today': 'អវត្តមានថ្ងៃនេះ',
    'late arrivals': 'មកយឺតថ្ងៃនេះ',
    'active roster': 'បញ្ជីសិស្សសកម្ម',
    'click for sheet': 'ចុចដើម្បីមើលតារាង',
    'on-time': 'ទាន់ម៉ោង',
    'set on-time': 'កំណត់ទាន់ម៉ោង',
    'attendance rate': 'អត្រាវត្តមាន',
    'daily attendance rate:': 'អត្រាវត្តមានប្រចាំថ្ងៃ៖',
    'target 95%': 'គោលដៅ 95%',
    'benchmark': 'ស្តង់ដារ',
    'punctuality score': 'ពិន្ទុគោរពម៉ោង',
    'biometric ai engine': 'ប្រព័ន្ធ AI ស្កេនមុខ',
    'vectors ready': 'ទិន្នន័យរួចរាល់',
    'online': 'អនឡាញ',
    'offline': 'ក្រៅបណ្តាញ',
    'active now': 'កំពុងសកម្ម',
    'click to view': 'ចុចដើម្បីមើល',
    'students enrolled': 'សិស្សដែលបានចុះឈ្មោះ',
    'all campuses': 'គ្រប់សាខា',
    'unexcused': 'គ្មានច្បាប់',
    'unexcused absent:': 'អវត្តមានគ្មានច្បាប់៖',
    'delayed': 'យឺតយ៉ាវ',
    'passed': 'ជាប់',
    'top mark': 'ពិន្ទុខ្ពស់បំផុត',

    // Check In Tab
    'fast student id check in': 'ចុះឈ្មោះចូលរៀនរហ័សតាមលេខសម្គាល់សិស្ស',
    'sat & sun: open 24 hours': 'សៅរ៍ និងអាទិត្យ៖ បើក 24 ម៉ោង',
    'all days: open 24 hours': 'គ្រប់ថ្ងៃ៖ បើក 24 ម៉ោង',
    'all days (mon – sun): open 24h': 'គ្រប់ថ្ងៃ (ច័ន្ទ – អាទិត្យ)៖ បើក 24 ម៉ោង',
    'type or scan student id / roll number:': 'វាយ ឬស្កេនលេខសម្គាល់សិស្ស៖',
    'enter id (e.g. stu-001 or 001)': 'វាយលេខសម្គាល់ (ឧ. STU-001 ឬ 001)',
    'auto (student branch)': 'ស្វ័យប្រវត្តិ (តាមសាខាសិស្ស)',
    "auto (use student's assigned branch)": 'ស្វ័យប្រវត្តិ (ប្រើសាខាដើមរបស់សិស្ស)',
    'mark present': 'សម្គាល់ វត្តមាន',
    'mark late': 'សម្គាល់ មកយឺត',
    'makeup class': 'រៀនជំនួស',
    'makeup class:': 'រៀនជំនួស៖',
    'mark absent': 'សម្គាល់ អវត្តមាន',
    'check-in branch:': 'សាខាចុះឈ្មោះ៖',
    'press': 'ចុច',
    'key after typing id to record attendance immediately.': 'បន្ទាប់ពីវាយលេខសម្គាល់ ដើម្បីកត់ត្រាវត្តមានភ្លាមៗ។',
    'one-tap quick attendance cards': 'កាតចុះឈ្មោះវត្តមានរហ័សមួយចុច',
    'click any student to mark attendance': 'ចុចលើឈ្មោះសិស្សណាមួយដើម្បីកត់ត្រាវត្តមាន',
    'last checked-in student': 'សិស្សទើបចុះឈ្មោះចុងក្រោយ',
    'active log': 'កំណត់ត្រាសកម្ម',
    'verification method:': 'វិធីផ្ទៀងផ្ទាត់៖',
    'verification mode:': 'របៀបផ្ទៀងផ្ទាត់៖',
    'id terminal check-in': 'ចុះឈ្មោះតាមលេខសម្គាល់',
    'quick admin actions': 'សកម្មភាពរហ័សអ្នកគ្រប់គ្រង',
    '+ register student': '+ ចុះឈ្មោះសិស្សថ្មី',
    'export csv log': 'នាំចេញឯកសារ CSV',
    'export csv': 'នាំចេញ CSV',
    'recent check-ins log': 'កំណត់ត្រាចូលរៀនថ្មីៗ',
    'live feed': 'ព័ត៌មានផ្ទាល់',
    'no scans logged today yet.': 'មិនទាន់មានការចុះឈ្មោះចូលរៀនថ្ងៃនេះទេ។',
    'weekly attendance overview': 'ទិដ្ឋភាពទូទៅវត្តមានប្រចាំសប្តាហ៍',
    'current week': 'សប្តាហ៍បច្ចុប្បន្ន',

    // Common Words, Days, Statuses & Buttons
    'branch:': 'សាខា៖',
    'branch': 'សាខា',
    'all branches': 'គ្រប់សាខាទាំងអស់',
    'all classes': 'គ្រប់ថ្នាក់ទាំងអស់',
    'all students': 'សិស្សទាំងអស់',
    'all actions': 'សកម្មភាពទាំងអស់',
    'all time': 'គ្រប់ពេលវេលា',
    'last 7 days': '7 ថ្ងៃចុងក្រោយ',
    'last 30 days': '30 ថ្ងៃចុងក្រោយ',
    'range:': 'ចន្លោះពេល៖',
    'day switch:': 'ជ្រើសរើសថ្ងៃ៖',
    'all days (sat & sun)': 'គ្រប់ថ្ងៃ (សៅរ៍ និងអាទិត្យ)',
    'all days': 'គ្រប់ថ្ងៃ',
    'saturday & sunday': 'ថ្ងៃសៅរ៍ និងថ្ងៃអាទិត្យ',
    'saturdays only': 'តែថ្ងៃសៅរ៍',
    'sundays only': 'តែថ្ងៃអាទិត្យ',
    'saturday session': 'វេនថ្ងៃសៅរ៍',
    'sunday session': 'វេនថ្ងៃអាទិត្យ',
    'saturday': 'ថ្ងៃសៅរ៍',
    'sunday': 'ថ្ងៃអាទិត្យ',
    'monday': 'ថ្ងៃច័ន្ទ',
    'tuesday': 'ថ្ងៃអង្គារ',
    'wednesday': 'ថ្ងៃពុធ',
    'thursday': 'ថ្ងៃព្រហស្បតិ៍',
    'friday': 'ថ្ងៃសុក្រ',
    'sat': 'សៅរ៍',
    'sun': 'អាទិត្យ',
    'mon': 'ច័ន្ទ',
    'tue': 'អង្គារ',
    'wed': 'ពុធ',
    'thu': 'ព្រហ',
    'fri': 'សុក្រ',
    'morning:': 'ពេលព្រឹក៖',
    'afternoon:': 'ពេលរសៀល៖',
    'start date:': 'ថ្ងៃចាប់ផ្តើម៖',
    'start date': 'ថ្ងៃចាប់ផ្តើម',
    'start:': 'ចាប់ផ្តើម៖',
    'end date': 'ថ្ងៃបញ្ចប់',
    'auto end date': 'ថ្ងៃបញ្ចប់ស្វ័យប្រវត្តិ',
    'all levels': 'គ្រប់កម្រិត',
    'all': 'ទាំងអស់',
    'present': 'វត្តមាន',
    'present:': 'វត្តមាន៖',
    'present (on-time)': 'វត្តមាន (ទាន់ម៉ោង)',
    'present (on-time):': 'វត្តមាន (ទាន់ម៉ោង)៖',
    'absent': 'អវត្តមាន',
    'absent:': 'អវត្តមាន៖',
    'late': 'មកយឺត',
    'late arrival': 'មកយឺត',
    'late arrival:': 'មកយឺត៖',
    'makeup': 'រៀនជំនួស',
    'status': 'ស្ថានភាព',
    'status:': 'ស្ថានភាព៖',
    'action': 'សកម្មភាព',
    'actions': 'សកម្មភាព',
    'cancel': 'បោះបង់',
    'close': 'បិទ',
    'save': 'រក្សាទុក',
    'save all changes': 'រក្សាទុកការផ្លាស់ប្តូរទាំងអស់',
    'edit': 'កែសម្រួល',
    'delete': 'លុប',
    'remove': 'ដកចេញ',
    'restore': 'ស្តារឡើងវិញ',
    'reset': 'កំណត់ឡើងវិញ',
    'reset default': 'កំណត់លំនាំដើម',
    'reset all': 'កំណត់ឡើងវិញទាំងអស់',
    'print': 'បោះពុម្ព',
    'copy': 'ចម្លង',
    'share': 'ចែករំលែក',
    'view': 'មើល',
    'view details': 'មើលព័ត៌មានលម្អិត',
    'search': 'ស្វែងរក',
    'clear': 'សម្អាត',
    'select all': 'ជ្រើសទាំងអស់',
    'active': 'កំពុងដំណើរការ',
    'completed': 'បានបញ្ចប់',
    'pending': 'រង់ចាំ',
    'suspended': 'បានផ្អាក',
    'protected': 'បានការពារ',
    'unassigned': 'មិនទាន់កំណត់',
    'default': 'លំនាំដើម',
    'level': 'កម្រិត',
    'class': 'ថ្នាក់',
    'class:': 'ថ្នាក់៖',
    'class / grade': 'ថ្នាក់ / កម្រិត',
    'day': 'ថ្ងៃ',
    'date': 'កាលបរិច្ឆេទ',
    'date:': 'កាលបរិច្ឆេទ៖',
    'date & time': 'កាលបរិច្ឆេទ និងម៉ោង',
    'date / time': 'កាលបរិច្ឆេទ / ម៉ោង',
    'time': 'ម៉ោង',
    'timestamp': 'ពេលវេលា',
    'timestamp:': 'ពេលវេលា៖',
    'study time': 'ម៉ោងសិក្សា',
    'study time (attendance)': 'ម៉ោងសិក្សា (វត្តមាន)',
    'remark': 'កំណត់សម្គាល់',
    'name': 'ឈ្មោះ',
    'role': 'តួនាទី',
    'method': 'វិធីសាស្ត្រ',
    'minutes': 'នាទី',
    'records': 'កំណត់ត្រា',
    'you': 'អ្នក',
    'me': 'ខ្ញុំ',
    'or': 'ឬ',
    'tip:': 'គន្លឹះ៖',
    'off': 'បិទ',
    '← previous': '← មុន',
    'next →': 'បន្ទាប់ →',

    // Attendance Matrix Tab
    'student attendance roll sheet': 'តារាងវត្តមានសិស្ស',
    '+ add student list': '+ បន្ថែមបញ្ជីសិស្ស',
    '+ add session list': '+ បន្ថែមបញ្ជីវេនសិក្សា',
    'add new session student list': 'បន្ថែមបញ្ជីសិស្សតាមវេនសិក្សាថ្មី',
    'create session list': 'បង្កើតបញ្ជីវេនសិក្សា',
    'session time title *': 'ចំណងជើងម៉ោងសិក្សា *',
    'subtitle / level label': 'ចំណងជើងរង / កម្រិតថ្នាក់',
    'print sheet': 'បោះពុម្ពតារាង',
    'click any cell to toggle status:': 'ចុចលើប្រអប់ណាមួយដើម្បីប្តូរស្ថានភាព៖',
    '= present': '= វត្តមាន',
    '✓ = present': '✓ = វត្តមាន',
    '= late': '= មកយឺត',
    'l = late': 'L = មកយឺត',
    '= absent': '= អវត្តមាន',
    'blank = absent': 'ទទេ = អវត្តមាន',
    'm = makeup': 'M = រៀនជំនួស',
    'click any field (': 'ចុចលើប្រអប់ណាមួយ (',
    'time, name, level, session, dates, remark': 'ម៉ោង ឈ្មោះ កម្រិត វេន កាលបរិច្ឆេទ កំណត់សម្គាល់',
    ') to edit inline, or click a cell to toggle:': ') ដើម្បីកែផ្ទាល់ ឬចុចលើប្រអប់ដើម្បីប្តូរ៖',
    'weekend overview:': 'ទិដ្ឋភាពចុងសប្តាហ៍៖',
    'combined (sat & sun)': 'រួមគ្នា (សៅរ៍ និងអាទិត្យ)',
    'separate sheets': 'បំបែកតាមថ្ងៃ',
    'remove list': 'លុបបញ្ជី',
    'different-time check-in note:': 'កំណត់សម្គាល់ការចូលរៀនខុសម៉ោង៖',
    'remark note:': 'កំណត់សម្គាល់៖',
    'edit remark note': 'កែសម្រួលកំណត់សម្គាល់',
    'student remark note': 'កំណត់សម្គាល់សិស្ស',
    'clear note': 'លុបកំណត់សម្គាល់',
    'save note': 'រក្សាទុកកំណត់សម្គាល់',
    'edit check-in time:': 'កែម៉ោងចូលរៀន៖',
    'check-in day (date)': 'ថ្ងៃចូលរៀន (កាលបរិច្ឆេទ)',
    'check-in time': 'ម៉ោងចូលរៀន',
    'check-in time:': 'ម៉ោងចូលរៀន៖',
    'branch term dates': 'កាលបរិច្ឆេទវគ្គសិក្សាតាមសាខា',
    'custom branch date': 'កាលបរិច្ឆេទផ្ទាល់ខ្លួនតាមសាខា',
    'edit in terms': 'កែក្នុងវគ្គសិក្សា',
    'manage branch dates': 'គ្រប់គ្រងថ្ងៃតាមសាខា',
    'add student to session': 'បន្ថែមសិស្សទៅក្នុងវេនសិក្សា',
    'search, filter & select students to move into this session list': 'ស្វែងរក ច្រោះ និងជ្រើសរើសសិស្សដើម្បីផ្លាស់ទីទៅបញ្ជីនេះ',
    'find & select students': 'ស្វែងរក និងជ្រើសរើសសិស្ស',
    'hide already in list': 'លាក់សិស្សដែលមានក្នុងបញ្ជីហើយ',
    'already here': 'មាននៅទីនេះហើយ',
    'select students to move': 'ជ្រើសរើសសិស្សដើម្បីផ្លាស់ទី',
    'move to list': 'ផ្លាស់ទីទៅបញ្ជី',
    'move student to list': 'ផ្លាស់ទីសិស្សទៅបញ្ជី',
    'remove student from list': 'ដកសិស្សចេញពីបញ្ជី',
    "select how you would like to update this student's enrollment": 'ជ្រើសរើសវិធីដែលអ្នកចង់កែប្រែការចុះឈ្មោះសិស្សនេះ',
    'choose an action': 'ជ្រើសរើសសកម្មភាព',
    'remove from this list only': 'ដកចេញពីបញ្ជីនេះតែប៉ុណ្ណោះ',
    'recommended': 'ណែនាំ',
    'unassigns from this session slot only. student profile & history stay saved in student management.': 'ដកចេញតែពីម៉ោងសិក្សានេះប៉ុណ្ណោះ។ ព័ត៌មាន និងប្រវត្តិសិស្សនៅរក្សាទុកក្នុងការគ្រប់គ្រងសិស្ស។',
    'delete student completely': 'លុបសិស្សទាំងស្រុង',
    'move to trash': 'ផ្ទេរទៅធុងសំរាម',
    'removes student across all devices. can still be restored later from the trash bin.': 'លុបសិស្សចេញពីគ្រប់ឧបករណ៍។ អាចស្តារឡើងវិញបានពីធុងសំរាម។',
    'syncs live across all devices': 'ធ្វើសមកាលកម្មផ្ទាល់លើគ្រប់ឧបករណ៍',
    'no students in this session yet — click': 'មិនទាន់មានសិស្សក្នុងវេនសិក្សានេះទេ — ចុច',
    'below to add or assign students.': 'ខាងក្រោមដើម្បីបន្ថែមសិស្ស។',
    'no session lists shown for this branch and day filter.': 'មិនមានបញ្ជីវេនសិក្សាសម្រាប់សាខា និងថ្ងៃដែលបានជ្រើសទេ។',
    'note + enter': 'កំណត់សម្គាល់ + Enter',

    // Student Management Tab & Modals
    'student management • attendance study time & enrollment': 'គ្រប់គ្រងសិស្ស • ម៉ោងសិក្សា និងការចុះឈ្មោះ',
    'student name': 'ឈ្មោះសិស្ស',
    'student name:': 'ឈ្មោះសិស្ស៖',
    'student id': 'លេខសម្គាល់សិស្ស',
    'student id:': 'លេខសម្គាល់សិស្ស៖',
    'student id & class': 'លេខសម្គាល់ និងថ្នាក់',
    'schedule day': 'ថ្ងៃសិក្សា',
    'schedule day:': 'ថ្ងៃសិក្សា៖',
    'schedule:': 'កាលវិភាគ៖',
    'create branch': 'បង្កើតសាខា',
    '+ create branch': '+ បង្កើតសាខា',
    '+ create branch...': '+ បង្កើតសាខាថ្មី...',
    '+ create new branch...': '+ បង្កើតសាខាថ្មី...',
    'add a new academy branch location to the system.': 'បន្ថែមទីតាំងសាខាសាលាថ្មីទៅក្នុងប្រព័ន្ធ។',
    'branch name *': 'ឈ្មោះសាខា *',
    'trash bin': 'ធុងសំរាម',
    'in trash': 'ក្នុងធុងសំរាម',
    'open trash bin': 'បើកធុងសំរាម',
    'clear trash bin': 'សម្អាតធុងសំរាម',
    'restore deleted students': 'ស្តារសិស្សដែលបានលុប',
    'trash bin is empty locally': 'ធុងសំរាមទទេ',
    'restore all roster': 'ស្តារបញ្ជីសិស្សទាំងអស់',
    'restore all original students to firebase': 'ស្តារសិស្សដើមទាំងអស់ទៅ Firebase',
    'level count & sheet': 'ចំនួនសិស្សតាមកម្រិត',
    'level sheet': 'តារាងកម្រិត',
    'student count by level & program': 'ចំនួនសិស្សតាមកម្រិត និងកម្មវិធីសិក្សា',
    'aaa robotics • student level count': 'AAA ROBOTICS • ចំនួនសិស្សតាមកម្រិត',
    'total by branch': 'សរុបតាមសាខា',
    'open level count modal': 'បើកតារាងចំនួនសិស្សតាមកម្រិត',
    'send student level count (by branch) to telegram': 'ផ្ញើចំនួនសិស្សតាមកម្រិតទៅ Telegram',
    'register new student': 'ចុះឈ្មោះសិស្សថ្មី',
    'edit student profile': 'កែសម្រួលព័ត៌មានសិស្ស',
    'delete student': 'លុបសិស្ស',
    'save student': 'រក្សាទុកសិស្ស',
    'student profile photo': 'រូបភាពប្រវត្តិរូបសិស្ស',
    'upload image': 'បញ្ចូលរូបភាព',
    'adjust photo': 'កែតម្រូវរូបភាព',
    'adjust & fit circle profile': 'កែតម្រូវរូបភាពរង្វង់',
    'apply & fit to circle': 'អនុវត្ត និងដាក់ក្នុងរង្វង់',
    'auto fit face': 'តម្រូវមុខស្វ័យប្រវត្តិ',
    'fit width': 'ពេញទទឹង',
    'fit height': 'ពេញកម្ពស់',
    'rotate 90°': 'បង្វិល 90°',
    'zoom:': 'ពង្រីក៖',
    'smart alignment presets': 'ការតម្រឹមរហ័ស',
    'live circle previews': 'មើលជាមុនរាងរង្វង់',
    'hd circular framing preview active': 'កំពុងបង្ហាញរូបភាពរង្វង់ច្បាស់ HD',
    'drag to position • scroll to zoom': 'អូសដើម្បីរំកិល • រមូរដើម្បីពង្រីក',
    'drag to position, scroll or slide to zoom, and fit perfectly in the circular avatar.': 'អូសដើម្បីរំកិល រមូរដើម្បីពង្រីក និងតម្រូវឱ្យស្អាតក្នុងរង្វង់។',
    'supports png, jpg, webp (interactive circular framing)': 'គាំទ្រ PNG, JPG, WEBP',
    'choose file...': 'ជ្រើសរើសឯកសារ...',
    'choose photo file...': 'ជ្រើសរើសរូបភាព...',
    'or paste image url (https://...)': 'ឬបិទភ្ជាប់តំណរូបភាព (https://...)',
    'full name': 'ឈ្មោះពេញ',
    'full name *': 'ឈ្មោះពេញ *',
    'student id (auto-set)': 'លេខសម្គាល់សិស្ស (ស្វ័យប្រវត្តិ)',
    'subject choice / class': 'មុខវិជ្ជា / ថ្នាក់',
    'subject choice / class *': 'មុខវិជ្ជា / ថ្នាក់ *',
    'study time *': 'ម៉ោងសិក្សា *',
    'schedule day *': 'ថ្ងៃសិក្សា *',
    'academy branch': 'សាខាសាលា',
    'academy branch *': 'សាខាសាលា *',
    'student already registered': 'សិស្សនេះមានឈ្មោះក្នុងប្រព័ន្ធរួចហើយ',
    'open existing profile': 'បើកប្រវត្តិរូបដែលមានស្រាប់',
    '+ add': '+ បន្ថែម',
    '+ add / edit': '+ បន្ថែម / កែ',
    'add time (e.g. 3:30pm - 5:00pm)': 'បន្ថែមម៉ោង (ឧ. 3:30PM - 5:00PM)',
    'search by name, id, class, or branch...': 'ស្វែងរកតាមឈ្មោះ លេខសម្គាល់ ថ្នាក់ ឬសាខា...',
    'search student...': 'ស្វែងរកសិស្ស...',
    'search student logs...': 'ស្វែងរកកំណត់ត្រាសិស្ស...',
    'search admin, action, or note...': 'ស្វែងរកអ្នកគ្រប់គ្រង សកម្មភាព ឬកំណត់សម្គាល់...',
    'type student name, id (e.g. stu-014), level, or study time...': 'វាយឈ្មោះសិស្ស លេខសម្គាល់ (ឧ. STU-014) កម្រិត ឬម៉ោងសិក្សា...',
    'no student records found.': 'មិនមានទិន្នន័យសិស្សទេ។',
    'no student records found matching search or selected filters.': 'មិនមានសិស្សត្រូវនឹងការស្វែងរក ឬការច្រោះទេ។',
    'no students matching search / filter': 'មិនមានសិស្សត្រូវនឹងការស្វែងរកទេ',
    'no students registered for this branch filter.': 'មិនមានសិស្សចុះឈ្មោះសម្រាប់សាខានេះទេ។',
    'no students found for this branch and study day.': 'មិនមានសិស្សសម្រាប់សាខា និងថ្ងៃសិក្សានេះទេ។',

    // Attendance Logs Tab
    'attendance & admin audit logs': 'កំណត់ត្រាវត្តមាន និងសកម្មភាពអ្នកគ្រប់គ្រង',
    'real-time synchronization for student check-ins and administrator login activity.': 'ធ្វើសមកាលកម្មផ្ទាល់សម្រាប់ការចូលរៀនរបស់សិស្ស និងសកម្មភាពអ្នកគ្រប់គ្រង។',
    'student check-in logs': 'កំណត់ត្រាចូលរៀនរបស់សិស្ស',
    'student logs': 'កំណត់ត្រាសិស្ស',
    'admin activity logs': 'កំណត់ត្រាសកម្មភាពអ្នកគ្រប់គ្រង',
    'admin logins & activity': 'ការចូលប្រព័ន្ធ និងសកម្មភាពអ្នកគ្រប់គ្រង',
    'admin logins': 'ការចូលប្រព័ន្ធ',
    'admin logouts': 'ការចាកចេញ',
    'logins': 'ការចូលប្រព័ន្ធ',
    'activity': 'សកម្មភាព',
    'activity details': 'ព័ត៌មានលម្អិតសកម្មភាព',
    'security': 'សុវត្ថិភាព',
    'student additions': 'ការបន្ថែមសិស្ស',
    'student deletions': 'ការលុបសិស្ស',
    'student restores': 'ការស្តារសិស្ស',
    'total attendance logs': 'កំណត់ត្រាវត្តមានសរុប',
    'no attendance entries recorded for this filter.': 'មិនមានកំណត់ត្រាវត្តមានសម្រាប់ការច្រោះនេះទេ។',
    'no administrator activity logs match this filter.': 'មិនមានកំណត់ត្រាសកម្មភាពអ្នកគ្រប់គ្រងត្រូវនឹងការច្រោះនេះទេ។',

    // Dashboard / Analytics Tab
    'executive attendance & analytics dashboard': 'ផ្ទាំងវិភាគទិន្នន័យ និងវត្តមានគ្រប់គ្រង',
    'executive analytics dashboard': 'ផ្ទាំងវិភាគទិន្នន័យគ្រប់គ្រង',
    'real-time attendance metrics, multi-class performance breakdown, and biometric diagnostic telemetry.': 'ទិន្នន័យវត្តមានផ្ទាល់ ការវិភាគតាមថ្នាក់ និងស្ថានភាពប្រព័ន្ធស្កេនមុខ។',
    'branch distribution': 'ការបែងចែកតាមសាខា',
    'track students across academy branches': 'តាមដានចំនួនសិស្សតាមសាខានីមួយៗ',
    'program breakdown': 'ការបែងចែកតាមកម្មវិធីសិក្សា',
    'program statistics': 'ស្ថិតិកម្មវិធីសិក្សា',
    'track student enrollment by level': 'តាមដានការចុះឈ្មោះសិស្សតាមកម្រិត',
    'attendance habits': 'ទម្លាប់វត្តមានសិស្ស',
    'attendance summary': 'សង្ខេបវត្តមាន',
    'track student check-in volume across the last 7 days': 'តាមដានចំនួនសិស្សចូលរៀនក្នុងរយៈពេល 7 ថ្ងៃចុងក្រោយ',
    'export report (pdf)': 'ទាញយករបាយការណ៍ (PDF)',
    'no student levels found yet.': 'មិនទាន់មានកម្រិតសិស្សទេ។',

    // Terms Tab
    'term control & academic session management': 'គ្រប់គ្រងវគ្គសិក្សា និងកាលវិភាគប្រចាំវគ្គ',
    'configure active terms, manage 11-week class matrix schedules, set check-in cutoffs, and session rules.': 'កំណត់វគ្គសិក្សាសកម្ម គ្រប់គ្រងតារាង 11 សប្តាហ៍ និងកាលវិភាគវត្តមាន។',
    'academic terms history & schedule roster': 'ប្រវត្តិវគ្គសិក្សា និងកាលវិភាគ',
    'term rules & check-in controls': 'ច្បាប់វគ្គសិក្សា និងការកំណត់វត្តមាន',
    'term progress completion': 'វឌ្ឍនភាពវគ្គសិក្សា',
    'current real-date week': 'សប្តាហ៍បច្ចុប្បន្នតាមថ្ងៃពិត',
    'real-date synced': 'សមកាលកម្មតាមថ្ងៃពិត',
    'active term': 'វគ្គសិក្សាសកម្ម',
    'active term name': 'ឈ្មោះវគ្គសិក្សាសកម្ម',
    'academic term:': 'វគ្គសិក្សា៖',
    'term:': 'វគ្គសិក្សា៖',
    'term start date': 'ថ្ងៃចាប់ផ្តើមវគ្គសិក្សា',
    'late grace period': 'រយៈពេលអនុគ្រោះមកយឺត',
    'late grace (min)': 'អនុគ្រោះមកយឺត (នាទី)',
    'late grace (mins)': 'អនុគ្រោះមកយឺត (នាទី)',
    'class schedule days': 'ថ្ងៃសិក្សាប្រចាំសប្តាហ៍',
    'class session schedules': 'កាលវិភាគម៉ោងសិក្សា',
    '+ add term': '+ បន្ថែមវគ្គសិក្សា',
    '+ create new term': '+ បង្កើតវគ្គសិក្សាថ្មី',
    'sync week with real date': 'ធ្វើសមកាលកម្មសប្តាហ៍តាមថ្ងៃពិត',
    '+ advance week': '+ បង្កើនសប្តាហ៍',
    'term name': 'ឈ្មោះវគ្គសិក្សា',
    'total weeks': 'ចំនួនសប្តាហ៍សរុប',
    'activate term': 'ដាក់ឱ្យដំណើរការ',
    'current term': 'វគ្គបច្ចុប្បន្ន',
    'create new academic term': 'បង្កើតវគ្គសិក្សាថ្មី',
    'academic term name *': 'ឈ្មោះវគ្គសិក្សា *',
    'start date *': 'ថ្ងៃចាប់ផ្តើម *',
    'end date *': 'ថ្ងៃបញ្ចប់ *',
    'total class weeks *': 'ចំនួនសប្តាហ៍សិក្សា *',
    'late grace period (mins)': 'រយៈពេលអនុគ្រោះមកយឺត (នាទី)',
    'save & activate term': 'រក្សាទុក និងដាក់ឱ្យដំណើរការ',
    'save term rules': 'រក្សាទុកច្បាប់វគ្គសិក្សា',
    'branch term start dates': 'ថ្ងៃចាប់ផ្តើមវគ្គសិក្សាតាមសាខា',
    'term rules can only be modified by an administrator.': 'ច្បាប់វគ្គសិក្សាអាចកែប្រែបានតែដោយអ្នកគ្រប់គ្រងប៉ុណ្ណោះ។',
    'auto-absent rule:': 'ច្បាប់អវត្តមានស្វ័យប្រវត្តិ៖',

    // Exams Tab
    'exam control & student grade management': 'គ្រប់គ្រងការប្រឡង និងពិន្ទុសិស្ស',
    'manage robotics final examinations, practical project scores, theory quizzes, and class grade sheets.': 'គ្រប់គ្រងការប្រឡងបញ្ចប់វគ្គ ពិន្ទុគម្រោងអនុវត្ត និងតារាងពិន្ទុសិស្ស។',
    '+ create new exam': '+ បង្កើតការប្រឡងថ្មី',
    'create new examination / assessment': 'បង្កើតការប្រឡង / ការវាយតម្លៃថ្មី',
    'exam title / assessment name *': 'ចំណងជើងការប្រឡង *',
    'assessment type *': 'ប្រភេទការវាយតម្លៃ *',
    'exam date *': 'កាលបរិច្ឆេទប្រឡង *',
    'target class *': 'ថ្នាក់គោលដៅ *',
    'max score (points) *': 'ពិន្ទុអតិបរមា *',
    'create separate exam for each branch': 'បង្កើតការប្រឡងដាច់ដោយឡែកសម្រាប់សាខានីមួយៗ',
    'generate an individual exam grade sheet for every branch automatically': 'បង្កើតតារាងពិន្ទុការប្រឡងសម្រាប់សាខានីមួយៗដោយស្វ័យប្រវត្តិ',
    'create & save exam': 'បង្កើត និងរក្សាទុកការប្រឡង',
    'save exam grades': 'រក្សាទុកពិន្ទុប្រឡង',
    'total examinations': 'ការប្រឡងសរុប',
    'class pass rate': 'អត្រាជាប់ក្នុងថ្នាក់',
    'highest class score': 'ពិន្ទុខ្ពស់បំផុតក្នុងថ្នាក់',
    'practical project': 'គម្រោងអនុវត្តផ្ទាល់',
    'theory exam': 'ការប្រឡងទ្រឹស្តី',
    'coding quiz': 'តេស្តសរសេរកូដ',
    'final evaluation': 'ការវាយតម្លៃចុងក្រោយ',
    'score': 'ពិន្ទុ',
    'grade': 'និទ្ទេស',
    'no examinations found for selected criteria': 'មិនមានការប្រឡងសម្រាប់ការជ្រើសរើសនេះទេ',

    // Courses Tab
    'course curriculum & lesson management': 'គ្រប់គ្រងកម្មវិធីសិក្សា និងមេរៀន',
    'curriculum & course management': 'គ្រប់គ្រងកម្មវិធីសិក្សា និងមេរៀន',
    'manage multi-level courses (level 1, level 2, etc.), 11-session breakdown, and canva, pdf & interactive lesson presentation links.': 'គ្រប់គ្រងកម្មវិធីសិក្សាច្រើនកម្រិត 11 វេន និងតំណភ្ជាប់មេរៀន Canva ឬ PDF។',
    '+ add new level': '+ បន្ថែមកម្រិតថ្មី',
    'add course level': 'បន្ថែមកម្រិតមេរៀន',
    'edit level details': 'កែព័ត៌មានលម្អិតកម្រិត',
    'delete level': 'លុបកម្រិត',
    'save level': 'រក្សាទុកកម្រិត',
    'save course changes': 'រក្សាទុកការកែមេរៀន',
    'course level': 'កម្រិតមេរៀន',
    'level name *': 'ឈ្មោះកម្រិត *',
    'description / syllabus summary': 'ការពិពណ៌នា / សង្ខេបកម្មវិធីសិក្សា',
    'configure course level name and auto-generate 11 curriculum sessions.': 'កំណត់ឈ្មោះកម្រិត និងបង្កើតមេរៀន 11 វេនដោយស្វ័យប្រវត្តិ។',
    'curriculum session': 'វេនមេរៀន',
    'lesson topic / title': 'ប្រធានបទ / ចំណងជើងមេរៀន',
    'lesson link': 'តំណភ្ជាប់មេរៀន',
    'launch & actions': 'បើក និងសកម្មភាព',
    'open lesson': 'បើកមេរៀន',
    'open canva': 'បើក Canva',
    'open pdf': 'បើក PDF',
    'open slides': 'បើកស្លាយ',
    'open video': 'បើកវីដេអូ',
    'open drive': 'បើក Drive',
    'no link yet': 'មិនទាន់មានតំណភ្ជាប់',
    'copy title': 'ចម្លងចំណងជើង',
    'no course levels found': 'មិនមានកម្រិតមេរៀនទេ',
    'open course tab to view levels': 'បើកផ្ទាំងមេរៀនដើម្បីមើលកម្រិត',

    // Logbook Tab
    'students learning logbook': 'សៀវភៅតាមដានការសិក្សារបស់សិស្ស',
    '1-on-1 student logbook': 'សៀវភៅតាមដានសិស្សម្នាក់ៗ',
    'student academic progress & learning logbook': 'វឌ្ឍនភាពសិក្សា និងសៀវភៅតាមដានសិស្ស',
    'student learning logbook • performance & project evaluation': 'សៀវភៅតាមដានសិស្ស • ការវាយតម្លៃគម្រោង និងការសិក្សា',
    'select student:': 'ជ្រើសរើសសិស្ស៖',
    'no student selected': 'មិនទាន់បានជ្រើសរើសសិស្ស',
    'please select a student from the dropdown above to view their 11-session logbook.': 'សូមជ្រើសរើសសិស្សពីបញ្ជីខាងលើ ដើម្បីមើលសៀវភៅតាមដាន 11 វេន។',
    '+ add session record': '+ បន្ថែមកំណត់ត្រាវេនសិក្សា',
    'record student session progress': 'កត់ត្រាវឌ្ឍនភាពវេនសិក្សាសិស្ស',
    'print student report': 'បោះពុម្ពរបាយការណ៍សិស្ស',
    '🖨️ print student report': '🖨️ បោះពុម្ពរបាយការណ៍សិស្ស',
    'course progress': 'វឌ្ឍនភាពសិក្សា',
    'sessions evaluated': 'វេនដែលបានវាយតម្លៃ',
    'robots built': 'រ៉ូបូតដែលបានសាងសង់',
    'practical projects': 'គម្រោងអនុវត្តផ្ទាល់',
    '11-week robotics curriculum completion': 'ការបញ្ចប់កម្មវិធីសិក្សារ៉ូបូទិក 11 សប្តាហ៍',
    'curriculum lesson topic': 'ប្រធានបទមេរៀន',
    'curriculum lesson topic *': 'ប្រធានបទមេរៀន *',
    'practical robot / circuit built by student': 'រ៉ូបូត / សៀគ្វីអនុវត្តដែលសិស្សបានសាងសង់',
    'robot / circuit built': 'រ៉ូបូត / សៀគ្វីដែលបានសាងសង់',
    'project:': 'គម្រោង៖',
    'homework': 'កិច្ចការផ្ទះ',
    'homework / assignment': 'កិច្ចការផ្ទះ',
    'homework status:': 'ស្ថានភាពកិច្ចការផ្ទះ៖',
    'instructor / evaluator': 'គ្រូបង្រៀន / អ្នកវាយតម្លៃ',
    'instructor / evaluator *': 'គ្រូបង្រៀន / អ្នកវាយតម្លៃ *',
    'evaluator': 'អ្នកវាយតម្លៃ',
    'evaluator:': 'អ្នកវាយតម្លៃ៖',
    'teacher remarks': 'កំណត់សម្គាល់គ្រូ',
    'attendance status': 'ស្ថានភាពវត្តមាន',
    'attendance status:': 'ស្ថានភាពវត្តមាន៖',
    'session date': 'កាលបរិច្ឆេទវេនសិក្សា',
    'session date:': 'កាលបរិច្ឆេទវេនសិក្សា៖',
    'save session record': 'រក្សាទុកកំណត់ត្រាវេនសិក្សា',
    'delete session': 'លុបវេនសិក្សា',
    'completed 100%': 'បានបញ្ចប់ 100%',
    'partially done': 'បានធ្វើមួយផ្នែក',
    'pending submission': 'រង់ចាំការដាក់ជូន',
    'no homework': 'គ្មានកិច្ចការផ្ទះ',
    'evaluation not yet recorded for this student session.': 'មិនទាន់មានការកត់ត្រាវាយតម្លៃសម្រាប់វេនសិក្សានេះទេ។',

    // Settings, Admin Profile, Telegram, Backup & Google Sheets
    'system settings': 'ការកំណត់ប្រព័ន្ធ',
    'configure your system preferences and attendance rules': 'កំណត់ចំណូលចិត្តប្រព័ន្ធ និងច្បាប់វត្តមានរបស់អ្នក',
    'attendance & schedule': 'វត្តមាន និងកាលវិភាគ',
    'control which days and hours attendance check-in is allowed': 'គ្រប់គ្រងថ្ងៃ និងម៉ោងដែលអនុញ្ញាតឱ្យចុះឈ្មោះវត្តមាន',
    'allow check-in all days (mon – sun)': 'អនុញ្ញាតឱ្យចុះឈ្មោះគ្រប់ថ្ងៃ (ច័ន្ទ – អាទិត្យ)',
    'saturday & sunday only': 'តែថ្ងៃសៅរ៍ និងថ្ងៃអាទិត្យប៉ុណ្ណោះ',
    'schedule mode': 'របៀបកាលវិភាគ',
    'restrict to specific hours': 'កំណត់ម៉ោងជាក់លាក់',
    'open time': 'ម៉ោងបើក',
    'close time': 'ម៉ោងបិទ',
    'save attendance rules': 'រក្សាទុកច្បាប់វត្តមាន',
    'automatic class-finish reports': 'របាយការណ៍បញ្ចប់ថ្នាក់ស្វ័យប្រវត្តិ',
    'generate end-of-session weekend attendance summaries': 'បង្កើតរបាយការណ៍សង្ខេបវត្តមានចុងសប្តាហ៍ដោយស្វ័យប្រវត្តិ',
    'check-in sound effects': 'សំឡេងពេលចុះឈ្មោះចូលរៀន',
    'play audio chimes on successful student id check-in': 'បន្លឺសំឡេងពេលសិស្សចុះឈ្មោះចូលរៀនជោគជ័យ',
    'play confirmation chime on scan, id check-in, and save': 'បន្លឺសំឡេងបញ្ជាក់ពេលស្កេន ចុះឈ្មោះ និងរក្សាទុក',
    'default check-in branch': 'សាខាលំនាំដើមសម្រាប់ចុះឈ្មោះ',
    'default campus for this computer, sound chimes, and auto reports': 'សាខាលំនាំដើម សំឡេងជូនដំណឹង និងរបាយការណ៍ស្វ័យប្រវត្តិ',
    'customize display title, sidebar brand name, and id prefix': 'កែសម្រួលចំណងជើងប្រព័ន្ធ ឈ្មោះរបារចំហៀង និងបុព្វបទលេខសម្គាល់',
    'top header title': 'ចំណងជើងផ្នែកខាងលើ',
    'sidebar short name': 'ឈ្មោះខ្លីរបារចំហៀង',
    'student id prefix': 'បុព្វបទលេខសម្គាល់សិស្ស',
    'system color theme accent': 'ពណ៌រចនាប្រព័ន្ធ',
    'manage active school campuses and robotics curriculum levels': 'គ្រប់គ្រងសាខាសាលា និងកម្រិតកម្មវិធីសិក្សារ៉ូបូទិក',
    'admin accounts': 'គណនីអ្នកគ្រប់គ្រង',
    'admin accounts created': 'គណនីអ្នកគ្រប់គ្រងដែលបានបង្កើត',
    'total admins': 'អ្នកគ្រប់គ្រងសរុប',
    '+ add admin': '+ បន្ថែមអ្នកគ្រប់គ្រង',
    '+ register new admin': '+ ចុះឈ្មោះអ្នកគ្រប់គ្រងថ្មី',
    'register new administrator': 'ចុះឈ្មោះអ្នកគ្រប់គ្រងថ្មី',
    'create an administrative account with system credentials.': 'បង្កើតគណនីអ្នកគ្រប់គ្រងជាមួយឈ្មោះ និងពាក្យសម្ងាត់។',
    'admin full name *': 'ឈ្មោះពេញអ្នកគ្រប់គ្រង *',
    'admin name': 'ឈ្មោះអ្នកគ្រប់គ្រង',
    'admin role *': 'តួនាទីអ្នកគ្រប់គ្រង *',
    'title / role *': 'តួនាទី / មុខតំណែង *',
    'login username *': 'ឈ្មោះអ្នកប្រើប្រាស់ *',
    'username *': 'ឈ្មោះអ្នកប្រើប្រាស់ *',
    'password *': 'ពាក្យសម្ងាត់ *',
    'new password': 'ពាក្យសម្ងាត់ថ្មី',
    'reset pw': 'កំណត់ពាក្យសម្ងាត់ឡើងវិញ',
    'save admin account': 'រក្សាទុកគណនីអ្នកគ្រប់គ្រង',
    'save admin profile': 'រក្សាទុកប្រវត្តិរូបអ្នកគ្រប់គ្រង',
    'profile info': 'ព័ត៌មានប្រវត្តិរូប',
    'profile picture & identity': 'រូបភាពប្រវត្តិរូប និងអត្តសញ្ញាណ',
    'update your name, avatar picture, contact, and administrative credentials.': 'ធ្វើបច្ចុប្បន្នភាពឈ្មោះ រូបភាព ទំនាក់ទំនង និងព័ត៌មានអ្នកគ្រប់គ្រងរបស់អ្នក។',
    'contact phone': 'លេខទូរស័ព្ទទំនាក់ទំនង',
    'email address': 'អាសយដ្ឋានអ៊ីមែល',
    'department / bio note': 'ផ្នែក / កំណត់សម្គាល់ផ្ទាល់ខ្លួន',
    'reset profile': 'កំណត់ប្រវត្តិរូបឡើងវិញ',
    'export profile json': 'នាំចេញប្រវត្តិរូប JSON',
    'admin account security credentials': 'ព័ត៌មានសុវត្ថិភាពគណនីអ្នកគ្រប់គ្រង',
    'protect shared classroom devices with auto-lock and audit logs': 'ការពារឧបករណ៍រួមក្នុងថ្នាក់ដោយការចាក់សោស្វ័យប្រវត្តិ',
    'auto-logout after inactivity': 'ចាកចេញស្វ័យប្រវត្តិពេលមិនប្រើប្រាស់',
    'disabled (stay signed in)': 'បិទ (រក្សាការចូលប្រព័ន្ធ)',
    'quick lock pin code': 'លេខកូដ PIN ចាក់សោរហ័ស',
    'pin code': 'លេខកូដ PIN',
    'telegram alerts': 'ការជូនដំណឹង Telegram',
    'telegram alert settings': 'ការកំណត់ការជូនដំណឹង Telegram',
    'telegram alerts configuration': 'ការកំណត់ប្រព័ន្ធ Telegram',
    'connect your telegram bot and choose which events notify your group': 'ភ្ជាប់ Telegram Bot និងជ្រើសរើសព្រឹត្តិការណ៍ដែលត្រូវជូនដំណឹង',
    'master switch for all automatic telegram notifications': 'កុងតាក់មេសម្រាប់ការជូនដំណឹង Telegram ស្វ័យប្រវត្តិទាំងអស់',
    'telegram bot enabled:': 'បើកប្រើ Telegram Bot៖',
    'telegram bot token *': 'Telegram Bot Token *',
    'telegram chat id / channel *': 'Telegram Chat ID / Channel *',
    'bot token': 'Bot Token',
    'bot token:': 'Bot Token៖',
    'chat id': 'Chat ID',
    'chat id:': 'Chat ID៖',
    'check-in alerts': 'ជូនដំណឹងពេលចូលរៀន',
    'late alerts': 'ជូនដំណឹងពេលមកយឺត',
    'test connection': 'សាកល្បងការតភ្ជាប់',
    'test telegram alert': 'សាកល្បងផ្ញើសារ Telegram',
    'save telegram settings': 'រក្សាទុកការកំណត់ Telegram',
    'save settings': 'រក្សាទុកការកំណត់',
    'cloud sync': 'សមកាលកម្ម Cloud',
    'sync cloud now': 'ធ្វើសមកាលកម្ម Cloud ឥឡូវ',
    'sync students to firestore': 'ផ្ញើទិន្នន័យសិស្សទៅ Firestore',
    'cloud firestore backup': 'ការបម្រុងទុក Cloud Firestore',
    'firebase realtime db': 'មូលដ្ឋានទិន្នន័យ Firebase ផ្ទាល់',
    'live firebase rtdb': 'Firebase RTDB ផ្ទាល់',
    'live cloud sync status and browser storage capacity': 'ស្ថានភាពសមកាលកម្ម Cloud និងទំហំផ្ទុកកម្មវិធីរុករក',
    'localstorage usage': 'ការប្រើប្រាស់ LocalStorage',
    'download backup (.json)': 'ទាញយកឯកសារបម្រុងទុក (.json)',
    'download full backup (.json)': 'ទាញយកឯកសារបម្រុងទុកពេញ (.json)',
    'export json backup': 'នាំចេញឯកសារបម្រុងទុក JSON',
    'restore backup (.json)': 'ស្តារឯកសារបម្រុងទុក (.json)',
    'export all records to json or archive older attendance logs': 'នាំចេញទិន្នន័យទាំងអស់ជា JSON ឬរក្សាទុកកំណត់ត្រាចាស់ៗ',
    'archive old term attendance logs': 'រក្សាទុកកំណត់ត្រាវត្តមានវគ្គចាស់',
    'google sheet:': 'Google Sheet៖',
    'open live google sheet': 'បើក Google Sheet ផ្ទាល់',
    'open in google sheets': 'បើកក្នុង Google Sheets',
    'sync sheet now': 'ធ្វើសមកាលកម្ម Sheet ឥឡូវ',
    'setup auto-sync': 'កំណត់សមកាលកម្មស្វ័យប្រវត្តិ',
    'auto-sync on': 'សមកាលកម្មស្វ័យប្រវត្តិ បើក',
    'copy styled table': 'ចម្លងតារាងស្អាត',
    'copy apps script': 'ចម្លង Apps Script',
    'save url': 'រក្សាទុកតំណ URL',
    'no admin accounts loaded.': 'មិនទាន់មានគណនីអ្នកគ្រប់គ្រងទេ។',

    // Daily Report PDF Modal
    'executive class attendance report': 'របាយការណ៍វត្តមានថ្នាក់រៀនប្រចាំថ្ងៃ',
    'aaa robotics academy • official daily session summary & pdf export': 'សាលា AAA Robotics • សង្ខេបវត្តមានប្រចាំថ្ងៃ និងទាញយក PDF',
    'download pdf': 'ទាញយក PDF',
    'save as pdf': 'រក្សាទុកជា PDF',
    'generating pdf...': 'កំពុងបង្កើតឯកសារ PDF...',
    'send telegram': 'ផ្ញើទៅ Telegram',
    'send to telegram': 'ផ្ញើទៅ Telegram',
    'send telegram report': 'ផ្ញើរបាយការណ៍ទៅ Telegram',
    'saturday class report': 'របាយការណ៍ថ្នាក់ថ្ងៃសៅរ៍',
    'sunday class report': 'របាយការណ៍ថ្នាក់ថ្ងៃអាទិត្យ',
    'all enrolled students': 'សិស្សចុះឈ្មោះទាំងអស់',
    'session': 'វេនសិក្សា',
    'official attendance report': 'របាយការណ៍វត្តមានផ្លូវការ',
    'total roster': 'សិស្សក្នុងបញ្ជីសរុប',
    'daily attendance completion rate': 'អត្រាវត្តមានប្រចាំថ្ងៃ',
    'instructor signature': 'ហត្ថលេខាគ្រូបង្រៀន',
    'evaluating instructor signature': 'ហត្ថលេខាគ្រូបង្រៀនវាយតម្លៃ',
    'academic director / headmaster signature': 'ហត្ថលេខានាយកសិក្សា',
    'report date:': 'កាលបរិច្ឆេទរបាយការណ៍៖',
    'campus scope:': 'វិសាលភាពសាខា៖',
    'branch scope:': 'វិសាលភាពសាខា៖',
    'prepared by:': 'រៀបចំដោយ៖',
    'ref id:': 'លេខយោង៖',
    'class hours:': 'ម៉ោងសិក្សា៖',
    'study day:': 'ថ្ងៃសិក្សា៖',
    'generated at:': 'បង្កើតនៅពេល៖',
    'sent by:': 'ផ្ញើដោយ៖',
    'official institutional stamp & verification': 'ត្រា និងការបញ្ជាក់ផ្លូវការរបស់សាលា'
  };

  // Dynamic Pattern Rules for numbers, dates & embedded values
  const KM_PATTERNS = [
    { re: /^All Branches \((\d+)\)$/i, fn: (_, n) => `គ្រប់សាខាទាំងអស់ (${n})` },
    { re: /^(\d+)\s+Online$/i, fn: (_, n) => `${n} កំពុងអនឡាញ` },
    { re: /^(\d+)\s+Weeks?$/i, fn: (_, n) => `${n} សប្តាហ៍` },
    { re: /^(\d+)\s+Students?$/i, fn: (_, n) => `សិស្ស ${n} នាក់` },
    { re: /^(\d+)\s+Branches$/i, fn: (_, n) => `${n} សាខា` },
    { re: /^(\d+)\s+Active Levels$/i, fn: (_, n) => `${n} កម្រិតសកម្ម` },
    { re: /^\+(\d+)\s+Classes$/i, fn: (_, n) => `+${n} ថ្នាក់` },
    { re: /^(\d+)\s+students?\s+selected$/i, fn: (_, n) => `បានជ្រើសសិស្ស ${n} នាក់` },
    { re: /^Move (\d+) Students to List$/i, fn: (_, n) => `ផ្លាស់ទីសិស្ស ${n} នាក់ទៅបញ្ជី` },
    { re: /^\+ Add Student to (.+)$/i, fn: (_, slot) => `+ បន្ថែមសិស្សទៅ ${slot}` },
    { re: /^Add Student → (.+)$/i, fn: (_, slot) => `បន្ថែមសិស្ស → ${slot}` },
    { re: /^Session (\d+)\s*\/\s*(\d+)$/i, fn: (_, a, b) => `វេនទី ${a} / ${b}` },
    { re: /^Session (\d+) \(Final Project\)$/i, fn: (_, n) => `វេនទី ${n} (គម្រោងចុងក្រោយ)` },
    { re: /^Session (\d+)$/i, fn: (_, n) => `វេនទី ${n}` },
    { re: /^\+ Record Session (\d+)$/i, fn: (_, n) => `+ កត់ត្រាវេនទី ${n}` },
    { re: /^Edit Session (\d+) Evaluation$/i, fn: (_, n) => `កែសម្រួលការវាយតម្លៃវេនទី ${n}` },
    { re: /^Record Session (\d+) Evaluation$/i, fn: (_, n) => `កត់ត្រាការវាយតម្លៃវេនទី ${n}` },
    { re: /^Week (\d+)\s*\/\s*(\d+)$/i, fn: (_, a, b) => `សប្តាហ៍ទី ${a} / ${b}` },
    { re: /^Week (\d+)$/i, fn: (_, n) => `សប្តាហ៍ទី ${n}` },
    { re: /^Saturday · (\d+)$/i, fn: (_, n) => `ថ្ងៃសៅរ៍ · ${n}` },
    { re: /^Sunday · (\d+)$/i, fn: (_, n) => `ថ្ងៃអាទិត្យ · ${n}` },
    { re: /^(\d+)% On-Time$/i, fn: (_, n) => `${n}% ទាន់ម៉ោង` },
    { re: /^(\d+)% Arrival$/i, fn: (_, n) => `${n}% មកយឺត` },
    { re: /^(\d+)% Class$/i, fn: (_, n) => `${n}% រៀនជំនួស` },
    { re: /^(\d+)% Unexcused$/i, fn: (_, n) => `${n}% អវត្តមាន` },
    { re: /^(\d+)\s+on-time$/i, fn: (_, n) => `${n} ទាន់ម៉ោង` },
    { re: /^(\d+)\s+late arrivals?$/i, fn: (_, n) => `${n} មកយឺត` },
    { re: /^(\d+)\s+face$/i, fn: (_, n) => `ទិន្នន័យមុខ ${n}` },
    { re: /^(\d+)\s+Present \/ Makeup$/i, fn: (_, n) => `វត្តមាន / រៀនជំនួស ${n} ដង` },
    { re: /^(\d+)\s+Regular \+ (\d+)\s+Makeup$/i, fn: (_, a, b) => `ធម្មតា ${a} + រៀនជំនួស ${b}` },
    { re: /^From Saturday \(Makeup\)$/i, fn: () => `មកពីថ្ងៃសៅរ៍ (រៀនជំនួស)` },
    { re: /^From Sunday \(Makeup\)$/i, fn: () => `មកពីថ្ងៃអាទិត្យ (រៀនជំនួស)` },
    { re: /^Restore Removed Session Lists \((\d+)\)$/i, fn: (_, n) => `ស្តារបញ្ជីវេនដែលបានលុប (${n})` },
    { re: /^Showing (\d+) student\(s\)$/i, fn: (_, n) => `បង្ហាញសិស្ស ${n} នាក់` },
    { re: /^(\d+)% \((\d+)\/(\d+) Sessions\)$/i, fn: (_, p, a, b) => `${p}% (${a}/${b} វេន)` },
    { re: /^Save as (.+) Start Date$/i, fn: (_, br) => `រក្សាទុកជាថ្ងៃចាប់ផ្តើមរបស់ ${br}` },
    { re: /^Student Attendance Roster — (.+)$/i, fn: (_, rest) => `បញ្ជីវត្តមានសិស្ស — ${rest}` },
    { re: /^Makeup & Different-Day \/ Different-Time Check-In Notes \((\d+)\)$/i, fn: (_, n) => `កំណត់សម្គាល់ការរៀនជំនួស និងការចូលរៀនខុសថ្ងៃ/ខុសម៉ោង (${n})` },
    { re: /^Visiting Makeup Students Who Checked In on (.+) \((\d+)\)$/i, fn: (_, day, n) => `សិស្សរៀនជំនួសដែលបានចូលរៀននៅ${day === 'Sunday' ? 'ថ្ងៃអាទិត្យ' : day === 'Saturday' ? 'ថ្ងៃសៅរ៍' : day} (${n})` }
  ];

  // Containers whose inner student/user data must NEVER be altered
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'SVG', 'PATH', 'TEXTAREA']);
  const SKIP_SELECTOR = '[data-no-i18n], .user-name-text, .rs-name-input, .student-log-name, .qa-st-name, .rs-del-stu-name, #topNavUser, #matchName, #topLiveClock';

  const originalTextMap = new WeakMap();
  let currentLang = 'en';
  let observer = null;
  let rafScheduled = false;

  function translateString(raw) {
    if (!raw || typeof raw !== 'string') return raw;
    const leading = raw.match(/^\s*/)[0];
    const trailing = raw.match(/\s*$/)[0];
    const trimmed = raw.trim();
    if (!trimmed) return raw;

    const normalized = trimmed.replace(/\s+/g, ' ').toLowerCase();
    if (Object.prototype.hasOwnProperty.call(KM_DICT, normalized)) {
      return leading + KM_DICT[normalized] + trailing;
    }

    const compact = trimmed.replace(/\s+/g, ' ');
    for (let i = 0; i < KM_PATTERNS.length; i++) {
      const p = KM_PATTERNS[i];
      if (p.re.test(compact)) {
        return leading + compact.replace(p.re, p.fn) + trailing;
      }
    }
    return raw;
  }

  function shouldSkipElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.closest && el.closest(SKIP_SELECTOR)) return true;
    return false;
  }

  function applyToNode(root) {
    if (!root) return;
    const isKm = currentLang === 'km';

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || shouldSkipElement(parent)) continue;

      if (!originalTextMap.has(node)) {
        originalTextMap.set(node, node.nodeValue);
      } else if (!isKm) {
        const orig = originalTextMap.get(node);
        if (node.nodeValue !== orig) node.nodeValue = orig;
        continue;
      }

      if (isKm) {
        const orig = originalTextMap.get(node);
        const translated = translateString(orig);
        if (translated !== orig && node.nodeValue !== translated) {
          node.nodeValue = translated;
        } else if (translated === orig) {
          const fresh = translateString(node.nodeValue);
          if (fresh !== node.nodeValue) {
            originalTextMap.set(node, node.nodeValue);
            node.nodeValue = fresh;
          }
        }
      }
    }

    // Translate placeholders on inputs/textareas
    const phEls = root.querySelectorAll ? root.querySelectorAll('input[placeholder], textarea[placeholder]') : [];
    phEls.forEach(el => {
      if (shouldSkipElement(el)) return;
      if (!el.hasAttribute('data-i18n-orig-ph')) {
        el.setAttribute('data-i18n-orig-ph', el.getAttribute('placeholder') || '');
      }
      const origPh = el.getAttribute('data-i18n-orig-ph') || '';
      if (isKm) {
        const tr = translateString(origPh);
        if (el.getAttribute('placeholder') !== tr) el.setAttribute('placeholder', tr);
      } else {
        if (el.getAttribute('placeholder') !== origPh) el.setAttribute('placeholder', origPh);
      }
    });
  }

  function syncSwitcherButtons() {
    const isKm = currentLang === 'km';
    const topBtn = document.getElementById('langSwitchBtn');
    if (topBtn) {
      topBtn.setAttribute('data-lang', currentLang);
      topBtn.setAttribute('title', isKm ? 'Switch to English (Ruda)' : 'ប្តូរទៅភាសាខ្មែរ (Dangrek)');
      const lbl = topBtn.querySelector('.lang-switch-label');
      if (lbl) lbl.textContent = isKm ? 'EN' : 'ខ្មែរ';
    }
    document.querySelectorAll('.lang-seg-btn').forEach(btn => {
      const btnLang = btn.getAttribute('data-set-lang');
      btn.classList.toggle('active', btnLang === currentLang);
    });
  }

  function setLang(lang) {
    const next = (lang === 'km') ? 'km' : 'en';
    currentLang = next;
    try { localStorage.setItem(STORAGE_KEY, next); } catch (e) { }

    document.documentElement.setAttribute('lang', next);
    if (document.body) {
      document.body.classList.toggle('lang-km', next === 'km');
      document.body.classList.toggle('lang-en', next === 'en');
    }

    syncSwitcherButtons();

    if (observer) observer.disconnect();
    if (document.body) applyToNode(document.body);
    startObserver();
  }

  function toggleLang() {
    setLang(currentLang === 'km' ? 'en' : 'km');
  }

  function startObserver() {
    if (!document.body || typeof MutationObserver === 'undefined') return;
    if (!observer) {
      observer = new MutationObserver(() => {
        if (currentLang !== 'km' || rafScheduled) return;
        rafScheduled = true;
        requestAnimationFrame(() => {
          rafScheduled = false;
          if (currentLang !== 'km') return;
          observer.disconnect();
          applyToNode(document.body);
          observer.observe(document.body, { childList: true, subtree: true, characterData: true });
        });
      });
    }
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function init() {
    let saved = 'en';
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      if (v === 'km' || v === 'en') saved = v;
    } catch (e) { }
    setLang(saved);
  }

  window.i18n = {
    getLang: () => currentLang,
    setLang,
    toggleLang,
    applyToNode
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
