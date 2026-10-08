import { Stack } from 'expo-router';

import { useStackOptions } from '@/components/navigation/stack-options';

export default function ReportsStack() {
  const { largeTitle } = useStackOptions();
  return (
    <Stack screenOptions={largeTitle}>
      <Stack.Screen name="reports" options={{ title: 'Reports' }} />
    </Stack>
  );
}
