import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../../components/ui/Feedback.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { FormField, SelectField, TextInput } from '../../components/ui/FormField.jsx';
import { PublicLayout } from '../../layouts/PublicLayout.jsx';
import { submitDemoRequest } from '../../services/demoRequestApi.js';
import styles from './publicPages.module.css';

const schema = z.object({
  fullName: z.string().trim().min(1, 'Enter your name.').max(120),
  workEmail: z.email('Enter a valid work email.'),
  institutionName: z.string().trim().min(1, 'Enter your institution name.').max(160),
  requesterRole: z.string().trim().min(1, 'Choose your role.').max(120),
  schoolSizeRange: z.string().max(80).optional(),
  priorities: z.string().max(1000).optional(),
});

export function DemoRequestPage() {
  const navigate = useNavigate();
  const [requestError, setRequestError] = useState('');
  const [submissionKey] = useState(() => crypto.randomUUID());
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      workEmail: '',
      institutionName: '',
      requesterRole: '',
      schoolSizeRange: '',
      priorities: '',
    },
  });
  const submit = async (values) => {
    setRequestError('');
    try {
      await submitDemoRequest(values, undefined, submissionKey);
      navigate('/request-demo/confirmation', { replace: true, state: { submitted: true } });
    } catch (error) {
      setRequestError(error.message);
    }
  };
  return (
    <PublicLayout compactHeader>
      <section className={styles.demoPage}>
        <div className={styles.demoIntro}>
          <span className={styles.eyebrow}>A CALMER WAY TO RUN SCHOOL</span>
          <h1>Let’s make the school day feel lighter.</h1>
          <p>
            Tell us a little about your institution and we’ll arrange a conversation tailored to
            your team.
          </p>
          <div>
            <h2>What to expect</h2>
            <p>
              See the core workflows, ask practical questions, and decide whether Classwise fits
              your school.
            </p>
          </div>
        </div>
        <form className={styles.demoForm} onSubmit={handleSubmit(submit)} noValidate>
          <h2>Request a demo</h2>
          <p>Fields marked with * are required.</p>
          {requestError && <Alert tone="danger">{requestError}</Alert>}
          <FormField id="fullName" label="Full name" required error={errors.fullName?.message}>
            <TextInput
              id="fullName"
              autoComplete="name"
              placeholder="Your name"
              error={errors.fullName?.message}
              {...register('fullName')}
            />
          </FormField>
          <FormField id="workEmail" label="Work email" required error={errors.workEmail?.message}>
            <TextInput
              id="workEmail"
              type="email"
              autoComplete="email"
              placeholder="you@school.edu"
              error={errors.workEmail?.message}
              {...register('workEmail')}
            />
          </FormField>
          <FormField
            id="institutionName"
            label="Institution name"
            required
            error={errors.institutionName?.message}
          >
            <TextInput
              id="institutionName"
              autoComplete="organization"
              placeholder="Your school or institution"
              error={errors.institutionName?.message}
              {...register('institutionName')}
            />
          </FormField>
          <FormField
            id="requesterRole"
            label="Your role"
            required
            error={errors.requesterRole?.message}
          >
            <SelectField
              id="requesterRole"
              error={errors.requesterRole?.message}
              {...register('requesterRole')}
            >
              <option value="">Select your role</option>
              <option>School leader</option>
              <option>Teacher</option>
              <option>Administrator</option>
              <option>Other staff member</option>
            </SelectField>
          </FormField>
          <FormField
            id="schoolSizeRange"
            label="School size"
            error={errors.schoolSizeRange?.message}
          >
            <SelectField id="schoolSizeRange" {...register('schoolSizeRange')}>
              <option value="">Select an option</option>
              <option>Up to 250 learners</option>
              <option>251–500 learners</option>
              <option>501–1,000 learners</option>
              <option>More than 1,000 learners</option>
            </SelectField>
          </FormField>
          <FormField
            id="priorities"
            label="What would you like to improve?"
            error={errors.priorities?.message}
          >
            <textarea
              id="priorities"
              className={styles.textarea}
              rows="4"
              maxLength={1000}
              placeholder="Attendance, report cards, school-wide visibility…"
              {...register('priorities')}
            />
          </FormField>
          <Button type="submit" size="form" variant="publicPrimary" disabled={isSubmitting}>
            {isSubmitting ? 'Sending request…' : 'Request a demo'}
          </Button>
        </form>
      </section>
    </PublicLayout>
  );
}
