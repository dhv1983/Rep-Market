import React, { useEffect } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";

export default function CalendarTabScreen() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/");
  }, []);
  return <View style={{ flex: 1, backgroundColor: "#020617" }} />;
}
