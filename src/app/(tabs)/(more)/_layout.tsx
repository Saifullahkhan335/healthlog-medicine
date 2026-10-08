import { Stack } from 'expo-router';

import { useStackOptions } from '@/components/navigation/stack-options';

export default function MoreStack() {
  const { largeTitle } = useStackOptions();
  return (
    <Stack screenOptions={largeTitle}>
      <Stack.Screen name="more" options={{ title: 'Browse' }} />
    </Stack>
  );
}
