import React from 'react';
import { render } from '@testing-library/react-native';
import { NoteContextBlock } from '../NoteContextBlock';

describe('NoteContextBlock', () => {
  it('renders topic line when topicName is provided', () => {
    const { getByText } = render(
      <NoteContextBlock topicName="Houses" noteTitle="Lesson 1" notePreview="Preview text." />
    );

    expect(getByText('Houses')).toBeTruthy();
    expect(getByText('Lesson 1')).toBeTruthy();
    expect(getByText('Preview text.')).toBeTruthy();
  });

  it('omits topic line when topicName is null', () => {
    const { queryByText, getByText } = render(
      <NoteContextBlock topicName={null} noteTitle="Lesson 1" notePreview={null} />
    );

    expect(queryByText('Houses')).toBeNull();
    expect(getByText('Lesson 1')).toBeTruthy();
  });
});
