/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { MotionConfig } from 'framer-motion';
import { AppProvider } from './context/AppContext.tsx';
import { RouterProvider, matchRoute, useRouter } from './lib/router.tsx';
import { AppShell } from './components/AppShell.tsx';

const LandingPage = lazy(() => import('./pages/LandingPage.tsx').then((m) => ({ default: m.LandingPage })));
const PracticePickerPage = lazy(() => import('./pages/PracticePickerPage.tsx').then((m) => ({ default: m.PracticePickerPage })));
const PracticeRoomPage = lazy(() => import('./pages/PracticeRoomPage.tsx').then((m) => ({ default: m.PracticeRoomPage })));
const PronunciationLabPage = lazy(() => import('./pages/PronunciationLabPage.tsx').then((m) => ({ default: m.PronunciationLabPage })));
const ClubsLobbyPage = lazy(() => import('./pages/ClubsLobbyPage.tsx').then((m) => ({ default: m.ClubsLobbyPage })));
const ClubRoomPage = lazy(() => import('./pages/ClubRoomPage.tsx').then((m) => ({ default: m.ClubRoomPage })));
const TeacherCockpitPage = lazy(() => import('./pages/TeacherCockpitPage.tsx').then((m) => ({ default: m.TeacherCockpitPage })));
const ProgressPage = lazy(() => import('./pages/ProgressPage.tsx').then((m) => ({ default: m.ProgressPage })));
const AuthPage = lazy(() => import('./pages/AuthPage.tsx').then((m) => ({ default: m.AuthPage })));

function RouteFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6" aria-label="Loading page">
      <div className="h-28 rounded-3xl skeleton" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="h-52 rounded-3xl skeleton" />
        <div className="h-52 rounded-3xl skeleton" />
        <div className="h-52 rounded-3xl skeleton" />
      </div>
    </div>
  );
}

function EchoRoomRoutes() {
  const { pathname } = useRouter();

  let page: React.ReactNode;
  const practiceMatch = matchRoute('/practice/:scenarioId', pathname);
  const clubMatch = matchRoute('/clubs/:roomId', pathname);
  const cockpitMatch = matchRoute('/cockpit/:roomId', pathname);

  if (practiceMatch) {
    page = <PracticeRoomPage scenarioId={practiceMatch.scenarioId} />;
  } else if (clubMatch) {
    page = <ClubRoomPage roomId={clubMatch.roomId} />;
  } else if (cockpitMatch) {
    page = <TeacherCockpitPage roomId={cockpitMatch.roomId} />;
  } else if (pathname === '/practice') {
    page = <PracticePickerPage />;
  } else if (pathname === '/lab') {
    page = <PronunciationLabPage />;
  } else if (pathname === '/clubs') {
    page = <ClubsLobbyPage />;
  } else if (pathname === '/progress') {
    page = <ProgressPage />;
  } else if (pathname === '/login') {
    page = <AuthPage mode="login" />;
  } else if (pathname === '/register') {
    page = <AuthPage mode="register" />;
  } else if (pathname === '/forgot-password') {
    page = <AuthPage mode="forgot" />;
  } else if (pathname === '/reset-password') {
    page = <AuthPage mode="reset" />;
  } else if (pathname === '/settings') {
    page = <AuthPage mode="settings" />;
  } else {
    page = <LandingPage />;
  }

  return (
    <AppShell>
      <Suspense fallback={<RouteFallback />}>{page}</Suspense>
    </AppShell>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <RouterProvider>
        <AppProvider>
          <EchoRoomRoutes />
        </AppProvider>
      </RouterProvider>
    </MotionConfig>
  );
}
