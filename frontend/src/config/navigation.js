export const roleHome = {
  SUPER_ADMIN: '/super-admin/dashboard',
  SCHOOL_ADMIN: '/admin/dashboard',
  TEACHER: '/teacher/dashboard',
};

export const navigationByRole = {
  SUPER_ADMIN: [
    { label: 'Overview', to: '/super-admin/dashboard' },
    { label: 'Schools', to: '/super-admin/schools' },
    { label: 'Demo inquiries', to: '/super-admin/demo-requests' },
    { label: 'Account settings', to: '/super-admin/settings' },
  ],
  SCHOOL_ADMIN: [
    {
      heading: 'WORKSPACE',
      items: [
        { label: 'Overview', to: '/admin/dashboard' },
        { label: 'Classes', to: '/admin/classes' },
        { label: 'Students', to: '/admin/students' },
        { label: 'Teachers', to: '/admin/teachers' },
        { label: 'Academic sessions', to: '/admin/sessions' },
        { label: 'Subjects', to: '/admin/subjects' },
        { label: 'Teacher assignments', to: '/admin/assignments' },
      ],
    },
    {
      heading: 'ACADEMICS',
      items: [
        { label: 'Attendance', to: '/admin/attendance' },
        { label: 'Examinations', to: '/admin/examinations' },
        { label: 'Report Cards', to: '/admin/report-cards' },
        { label: 'Analytics', to: '/admin/analytics' },
        { label: 'AI insights & remarks', to: '/admin/insights' },
      ],
    },
    {
      heading: 'PREFERENCES',
      items: [{ label: 'Settings', to: '/admin/settings' }],
    },
  ],
  TEACHER: [
    {
      heading: 'WORKSPACE',
      items: [
        { label: 'Overview', to: '/teacher/dashboard' },
        { label: 'My Classes', to: '/teacher/classes' },
        { label: 'My Subjects', to: '/teacher/subjects' },
        { label: 'Students', to: '/teacher/students' },
      ],
    },
    {
      heading: 'ACADEMICS',
      items: [
        { label: 'Attendance', to: '/teacher/attendance' },
        { label: 'Examinations & marks', to: '/teacher/examinations' },
        { label: 'Results', to: '/teacher/results' },
        { label: 'Report cards', to: '/teacher/report-cards' },
        { label: 'Analytics & insights', to: '/teacher/analytics' },
        { label: 'Personalized remarks', to: '/teacher/insights' },
      ],
    },
    { heading: 'PREFERENCES', items: [{ label: 'Settings', to: '/teacher/settings' }] },
  ],
};
