import { Stack } from 'expo-router';

import { useStackOptions } from '@/components/navigation/stack-options';

export default function TrendsStack() {
  const { largeTitle } = useStackOptions();
  return (
    <Stack screenOptions={largeTitle}>
      <Stack.Screen name="insights" options={{ title: 'Trends' }} />
    </Stack>
  );
}
