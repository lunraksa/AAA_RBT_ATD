/* ==========================================================================
   AAA Robotics Attendance — Bilingual Engine (English: Ruda | Khmer: Dangrek)
   ========================================================================== */
(function () {
  const STORAGE_KEY = 'aaa_rbt_lang';

  // Comprehensive English -> Khmer UI Dictionary (normalized lowercase keys)
  const KM_DICT = {
    // Brand & Top Navbar
    'aaa robotics attendance': 'ប្រព័ន្ធវត្តមាន AAA Robotics',
    'aaa rbt': 'AAA RBT',
    'robotics system': 'ប្រព័ន្ធរ៉ូបូទិក',
    'daily report': 'របាយការណ៍ប្រចាំថ្ងៃ',
    'logout': 'ចាកចេញ',
    'login': 'ចូលប្រព័ន្ធ',
    'sign in': 'ចូលប្រព័ន្ធ',
    'sign out': 'ចាកចេញ',
    'not signed in': 'មិនទាន់ចូលប្រព័ន្ធ',
    'please log in': 'សូមចូលប្រព័ន្ធ',
    'head administrator': 'អ្នកគ្រប់គ្រងជាន់ខ្ពស់',
    'administrator': 'អ្នកគ្រប់គ្រង',
    'read only': 'មើលបានតែប៉ុណ្ណោះ',
    'notifications': 'ការជូនដំណឹង',
    'live admin logins, security & activity alerts': 'ការចូលប្រព័ន្ធ សុវត្ថិភាព និងសកម្មភាពផ្ទាល់',
    'mark read': 'សម្គាល់ថាបានអាន',
    'view full activity logs →': 'មើលកំណត់ត្រាសកម្មភាពទាំងអស់ →',

    // Sidebar & Mobile Bottom Navigation
    'menu': 'ម៉ឺនុយ',
    'insights': 'ទិន្នន័យសង្ខេប',
    'academic': 'ការសិក្សា',
    'system': 'ប្រព័ន្ធ',
    'home': 'ទំព័រដើម',
    'check in': 'ចុះឈ្មោះចូលរៀន',
    'check-in': 'ចុះឈ្មោះចូលរៀន',
    'attendance': 'វត្តមានសិស្ស',
    'attendance logs': 'កំណត់ត្រាវត្តមាន',
    'student management': 'គ្រប់គ្រងសិស្ស',
    'students': 'សិស្ស',
    'dashboard': 'ផ្ទាំងគ្រប់គ្រង',
    'reports': 'របាយការណ៍',
    'terms': 'វគ្គសិក្សា',
    'exams': 'ការប្រឡង',
    'courses': 'មេរៀន',
    'logbook': 'សៀវភៅតាមដាន',
    'settings': 'ការកំណត់',
    'language': 'ភាសា',

    // Top 4 KPI Stat Cards
    'total enrolled': 'សិស្សចុះឈ្មោះសរុប',
    'total enrolled students': 'សិស្សចុះឈ្មោះសរុប',
    'present today': 'វត្តមានថ្ងៃនេះ',
    'absent today': 'អវត្តមានថ្ងៃនេះ',
    'late arrivals': 'មកយឺតថ្ងៃនេះ',
    'active roster': 'បញ្ជីសិស្សសកម្ម',
    'on-time': 'ទាន់ម៉ោង',
    'attendance rate': 'អត្រាវត្តមាន',
    'punctuality score': 'ពិន្ទុគោរពម៉ោង',
    'biometric ai engine': 'ប្រព័ន្ធ AI ស្កេនមុខ',
    'online': 'អនឡាញ',
    'click to view': 'ចុចដើម្បីមើល',
    'students enrolled': 'សិស្សដែលបានចុះឈ្មោះ',
    'all campuses': 'គ្រប់សាខា',

    // Check In Tab
    'fast student id check in': 'ចុះឈ្មោះចូលរៀនរហ័សតាមលេខសម្គាល់សិស្ស',
    'sat & sun: open 24 hours': 'សៅរ៍ និងអាទិត្យ៖ បើក ២៤ ម៉ោង',
    'all days: open 24 hours': 'គ្រប់ថ្ងៃ៖ បើក ២៤ ម៉ោង',
    'all days (mon – sun): open 24h': 'គ្រប់ថ្ងៃ (ច័ន្ទ – អាទិត្យ)៖ បើក ២៤ ម៉ោង',
    'type or scan student id / roll number:': 'វាយ ឬស្កេនលេខសម្គាល់សិស្ស៖',
    'enter id (e.g. stu-001 or 001)': 'វាយលេខសម្គាល់ (ឧ. STU-001 ឬ 001)',
    'auto (student branch)': 'ស្វ័យប្រវត្តិ (តាមសាខាសិស្ស)',
    'mark present': 'សម្គាល់ វត្តមាន',
    'mark late': 'សម្គាល់ មកយឺត',
    'makeup class': 'រៀនជំនួស',
    'mark absent': 'សម្គាល់ អវត្តមាន',
    'check-in branch:': 'សាខាចុះឈ្មោះ៖',
    'one-tap quick attendance cards': 'កាតចុះឈ្មោះវត្តមានរហ័សមួយចុច',
    'click any student to mark attendance': 'ចុចលើឈ្មោះសិស្សណាមួយដើម្បីកត់ត្រាវត្តមាន',
    'last checked-in student': 'សិស្សទើបចុះឈ្មោះចុងក្រោយ',
    'active log': 'កំណត់ត្រាសកម្ម',
    'verification method:': 'វិធីផ្ទៀងផ្ទាត់៖',
    'id terminal check-in': 'ចុះឈ្មោះតាមលេខសម្គាល់',
    'quick admin actions': 'សកម្មភាពរហ័សអ្នកគ្រប់គ្រង',
    '+ register student': '+ ចុះឈ្មោះសិស្សថ្មី',
    'export csv log': 'នាំចេញឯកសារ CSV',
    'recent check-ins log': 'កំណត់ត្រាចូលរៀនថ្មីៗ',
    'live feed': 'ព័ត៌មានផ្ទាល់',
    'weekly attendance overview': 'ទិដ្ឋភាពទូទៅវត្តមានប្រចាំសប្តាហ៍',
    'current week': 'សប្តាហ៍បច្ចុប្បន្ន',

    // Days & Common Filters
    'branch:': 'សាខា៖',
    'branch': 'សាខា',
    'all branches': 'គ្រប់សាខាទាំងអស់',
    'day switch:': 'ជ្រើសរើសថ្ងៃ៖',
    'all days (sat & sun)': 'គ្រប់ថ្ងៃ (សៅរ៍ និងអាទិត្យ)',
    'all days': 'គ្រប់ថ្ងៃ',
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
    'start date:': 'ថ្ងៃចាប់ផ្តើម៖',
    'start date': 'ថ្ងៃចាប់ផ្តើម',
    'end date': 'ថ្ងៃបញ្ចប់',
    'all levels': 'គ្រប់កម្រិត',
    'all': 'ទាំងអស់',
    'present': 'វត្តមាន',
    'absent': 'អវត្តមាន',
    'late': 'មកយឺត',
    'late arrival': 'មកយឺត',
    'makeup': 'រៀនជំនួស',
    'status': 'ស្ថានភាព',
    'action': 'សកម្មភាព',
    'actions': 'សកម្មភាព',
    'cancel': 'បោះបង់',
    'close': 'បិទ',
    'save': 'រក្សាទុក',
    'edit': 'កែសម្រួល',
    'delete': 'លុប',
    'remove': 'ដកចេញ',
    'print': 'បោះពុម្ព',
    'search': 'ស្វែងរក',
    'clear': 'សម្អាត',
    'select all': 'ជ្រើសទាំងអស់',
    'active': 'កំពុងដំណើរការ',
    'completed': 'បានបញ្ចប់',
    'pending': 'រង់ចាំ',
    'unassigned': 'មិនទាន់កំណត់',
    'level': 'កម្រិត',
    'class': 'ថ្នាក់',
    'day': 'ថ្ងៃ',
    'date': 'កាលបរិច្ឆេទ',
    'time': 'ម៉ោង',
    'study time': 'ម៉ោងសិក្សា',
    'remark': 'កំណត់សម្គាល់',

    // Attendance Matrix Tab
    '+ add student list': '+ បន្ថែមបញ្ជីសិស្ស',
    'print sheet': 'បោះពុម្ពតារាង',
    'weekend overview:': 'ទិដ្ឋភាពចុងសប្តាហ៍៖',
    'combined (sat & sun)': 'រួមគ្នា (សៅរ៍ និងអាទិត្យ)',
    'separate sheets': 'បំបែកតាមថ្ងៃ',
    'remove list': 'លុបបញ្ជី',
    'different-time check-in note:': 'កំណត់សម្គាល់ការចូលរៀនខុសម៉ោង៖',
    'remark note:': 'កំណត់សម្គាល់៖',
    'branch term dates': 'កាលបរិច្ឆេទវគ្គសិក្សាតាមសាខា',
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

    // Student Management Tab & Modal
    'student name': 'ឈ្មោះសិស្ស',
    'student id': 'លេខសម្គាល់សិស្ស',
    'schedule day': 'ថ្ងៃសិក្សា',
    'create branch': 'បង្កើតសាខា',
    '+ create branch': '+ បង្កើតសាខា',
    'trash bin': 'ធុងសំរាម',
    'register new student': 'ចុះឈ្មោះសិស្សថ្មី',
    'edit student profile': 'កែសម្រួលព័ត៌មានសិស្ស',
    'save student': 'រក្សាទុកសិស្ស',
    'full name *': 'ឈ្មោះពេញ *',
    'student id (auto-set)': 'លេខសម្គាល់សិស្ស (ស្វ័យប្រវត្តិ)',
    'subject choice / class *': 'មុខវិជ្ជា / ថ្នាក់ *',
    'study time *': 'ម៉ោងសិក្សា *',
    'schedule day *': 'ថ្ងៃសិក្សា *',
    'academy branch *': 'សាខាសាលា *',
    'search by name, id, class, or branch...': 'ស្វែងរកតាមឈ្មោះ លេខសម្គាល់ ថ្នាក់ ឬសាខា...',
    'type student name, id (e.g. stu-014), level, or study time...': 'វាយឈ្មោះសិស្ស លេខសម្គាល់ (ឧ. STU-014) កម្រិត ឬម៉ោងសិក្សា...',

    // Attendance Logs Tab
    'student check-in logs': 'កំណត់ត្រាចូលរៀនរបស់សិស្ស',
    'admin activity logs': 'កំណត់ត្រាសកម្មភាពអ្នកគ្រប់គ្រង',
    'logins': 'ការចូលប្រព័ន្ធ',
    'activity': 'សកម្មភាព',
    'security': 'សុវត្ថិភាព',

    // Dashboard / Analytics Tab
    'executive analytics dashboard': 'ផ្ទាំងវិភាគទិន្នន័យគ្រប់គ្រង',
    'branch distribution': 'ការបែងចែកតាមសាខា',
    'track students across academy branches': 'តាមដានចំនួនសិស្សតាមសាខានីមួយៗ',
    'program breakdown': 'ការបែងចែកតាមកម្មវិធីសិក្សា',
    'total students': 'សិស្សសរុប',
    'attendance habits': 'ទម្លាប់វត្តមានសិស្ស',
    'export report (pdf)': 'ទាញយករបាយការណ៍ (PDF)',

    // Terms Tab
    'academic terms history & schedule roster': 'ប្រវត្តិវគ្គសិក្សា និងកាលវិភាគ',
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
    'branch term start dates': 'ថ្ងៃចាប់ផ្តើមវគ្គសិក្សាតាមសាខា',
    'reset all': 'កំណត់ឡើងវិញទាំងអស់',

    // Exams Tab
    'exam control & student grade management': 'គ្រប់គ្រងការប្រឡង និងពិន្ទុសិស្ស',
    '+ create new exam': '+ បង្កើតការប្រឡងថ្មី',
    'create new examination / assessment': 'បង្កើតការប្រឡង / ការវាយតម្លៃថ្មី',

    // Courses Tab
    'curriculum & course management': 'គ្រប់គ្រងកម្មវិធីសិក្សា និងមេរៀន',
    'open lesson': 'បើកមេរៀន',
    'open canva': 'បើក Canva',
    'open pdf': 'បើក PDF',
    'open slides': 'បើកស្លាយ',
    'open video': 'បើកវីដេអូ',
    'open drive': 'បើក Drive',

    // Logbook Tab
    'course progress': 'វឌ្ឍនភាពសិក្សា',
    'sessions evaluated': 'វេនដែលបានវាយតម្លៃ',
    'robots built': 'រ៉ូបូតដែលបានសាងសង់',
    'practical projects': 'គម្រោងអនុវត្តផ្ទាល់',
    '11-week robotics curriculum completion': 'ការបញ្ចប់កម្មវិធីសិក្សារ៉ូបូទិក ១១ សប្តាហ៍',
    'curriculum lesson topic *': 'ប្រធានបទមេរៀន *',
    'practical robot / circuit built by student': 'រ៉ូបូត / សៀគ្វីអនុវត្តដែលសិស្សបានសាងសង់',
    'homework / assignment': 'កិច្ចការផ្ទះ',
    'homework status:': 'ស្ថានភាពកិច្ចការផ្ទះ៖',
    'instructor / evaluator *': 'គ្រូបង្រៀន / អ្នកវាយតម្លៃ *',
    'save session record': 'រក្សាទុកកំណត់ត្រាវេនសិក្សា',
    'delete session': 'លុបវេនសិក្សា',
    'completed 100%': 'បានបញ្ចប់ ១០០%',
    'partially done': 'បានធ្វើមួយផ្នែក',
    'pending submission': 'រង់ចាំការដាក់ជូន',
    'no homework': 'គ្មានកិច្ចការផ្ទះ',

    // Settings Tab
    'system settings': 'ការកំណត់ប្រព័ន្ធ',
    'attendance & schedule': 'វត្តមាន និងកាលវិភាគ',
    'allow check-in all days (mon – sun)': 'អនុញ្ញាតឱ្យចុះឈ្មោះគ្រប់ថ្ងៃ (ច័ន្ទ – អាទិត្យ)',
    'saturday & sunday only': 'តែថ្ងៃសៅរ៍ និងថ្ងៃអាទិត្យប៉ុណ្ណោះ',
    'automatic class-finish reports': 'របាយការណ៍បញ្ចប់ថ្នាក់ស្វ័យប្រវត្តិ',
    'generate end-of-session weekend attendance summaries': 'បង្កើតរបាយការណ៍សង្ខេបវត្តមានចុងសប្តាហ៍ដោយស្វ័យប្រវត្តិ',
    'admin accounts': 'គណនីអ្នកគ្រប់គ្រង',
    'save settings': 'រក្សាទុកការកំណត់',

    // Daily Report PDF Modal
    'executive class attendance report': 'របាយការណ៍វត្តមានថ្នាក់រៀនប្រចាំថ្ងៃ',
    'aaa robotics academy • official daily session summary & pdf export': 'សាលា AAA Robotics • សង្ខេបវត្តមានប្រចាំថ្ងៃ និងទាញយក PDF',
    'download pdf': 'ទាញយក PDF',
    'save as pdf': 'រក្សាទុកជា PDF',
    'send telegram': 'ផ្ញើទៅ Telegram',
    'send telegram report': 'ផ្ញើរបាយការណ៍ទៅ Telegram',
    'saturday class report': 'របាយការណ៍ថ្នាក់ថ្ងៃសៅរ៍',
    'sunday class report': 'របាយការណ៍ថ្នាក់ថ្ងៃអាទិត្យ',
    'all enrolled students': 'សិស្សចុះឈ្មោះទាំងអស់',
    'session': 'វេនសិក្សា',
    'official attendance report': 'របាយការណ៍វត្តមានផ្លូវការ',
    'total roster': 'សិស្សក្នុងបញ្ជីសរុប',
    'daily attendance completion rate': 'អត្រាវត្តមានប្រចាំថ្ងៃ',
    'instructor signature': 'ហត្ថលេខាគ្រូបង្រៀន',
    'report date:': 'កាលបរិច្ឆេទរបាយការណ៍៖',
    'campus scope:': 'វិសាលភាពសាខា៖',
    'prepared by:': 'រៀបចំដោយ៖',
    'ref id:': 'លេខយោង៖'
  };

  // Dynamic Pattern Rules for numbers/names embedded inside UI strings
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
    { re: /^Session (\d+)$/i, fn: (_, n) => `វេនទី ${n}` },
    { re: /^\+ Record Session (\d+)$/i, fn: (_, n) => `+ កត់ត្រាវេនទី ${n}` },
    { re: /^Saturday · (\d+)$/i, fn: (_, n) => `ថ្ងៃសៅរ៍ · ${n}` },
    { re: /^Sunday · (\d+)$/i, fn: (_, n) => `ថ្ងៃអាទិត្យ · ${n}` },
    { re: /^(\d+)% On-Time$/i, fn: (_, n) => `${n}% ទាន់ម៉ោង` },
    { re: /^(\d+)% Arrival$/i, fn: (_, n) => `${n}% មកយឺត` },
    { re: /^(\d+)% Class$/i, fn: (_, n) => `${n}% រៀនជំនួស` },
    { re: /^(\d+)% Unexcused$/i, fn: (_, n) => `${n}% អវត្តមាន` },
    { re: /^(\d+)\s+Present \/ Makeup$/i, fn: (_, n) => `វត្តមាន / រៀនជំនួស ${n} ដង` },
    { re: /^Restore Removed Session Lists \((\d+)\)$/i, fn: (_, n) => `ស្តារបញ្ជីវេនដែលបានលុប (${n})` }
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

    // Translate text nodes
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || shouldSkipElement(parent)) continue;

      if (!originalTextMap.has(node)) {
        // Only record original English when not yet translated
        originalTextMap.set(node, node.nodeValue);
      } else if (!isKm) {
        // Restore exact English original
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
          // Text changed dynamically by app.js after initial store -> refresh stored English baseline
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

    // Pause observer while applying full DOM pass to avoid feedback loop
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
          observer.observe(document.body, { childList: true, subtree: true });
        });
      });
    }
    observer.observe(document.body, { childList: true, subtree: true });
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
