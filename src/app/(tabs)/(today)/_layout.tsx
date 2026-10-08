import { Stack } from 'expo-router';

import { useStackOptions } from '@/components/navigation/stack-options';

export default function TodayStack() {
  const { largeTitle } = useStackOptions();
  return (
    <Stack screenOptions={largeTitle}>
      <Stack.Screen name="index" options={{ title: 'Today' }} />
    </Stack>
  );
}
