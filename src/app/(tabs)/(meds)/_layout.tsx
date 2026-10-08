import { Stack } from 'expo-router';

import { useStackOptions } from '@/components/navigation/stack-options';

export default function MedicationsStack() {
  const { largeTitle } = useStackOptions();
  return (
    <Stack screenOptions={largeTitle}>
      <Stack.Screen name="medications" options={{ title: 'Medications' }} />
    </Stack>
  );
}
