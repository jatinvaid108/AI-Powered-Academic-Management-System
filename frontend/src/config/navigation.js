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
        { label: 'Examinations · F5', to: '/admin/examinations' },
        { label: 'Report Cards · F5', to: '/admin/report-cards' },
        { label: 'Analytics & AI · F5', to: '/admin/analytics' },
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
        { label: 'Assigned Students', to: '/teacher/students' },
      ],
    },
    {
      heading: 'ACADEMICS',
      items: [
        { label: 'Attendance', to: '/teacher/attendance' },
        { label: 'Examinations', to: '/teacher/examinations' },
        { label: 'Report Cards', to: '/teacher/report-cards' },
        { label: 'Insights & remarks', to: '/teacher/insights' },
      ],
    },
    { heading: 'PREFERENCES', items: [{ label: 'Settings', to: '/teacher/settings' }] },
  ],
};
