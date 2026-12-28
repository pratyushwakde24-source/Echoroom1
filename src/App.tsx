/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MotionConfig } from 'framer-motion';
import { AppProvider } from './context/AppContext.tsx';
import { RouterProvider, matchRoute, useRouter } from './lib/router.tsx';
import { AppShell } from './components/AppShell.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { PracticePickerPage } from './pages/PracticePickerPage.tsx';
import { PracticeRoomPage } from './pages/PracticeRoomPage.tsx';
import { PronunciationLabPage } from './pages/PronunciationLabPage.tsx';
import { ClubsLobbyPage } from './pages/ClubsLobbyPage.tsx';
import { ClubRoomPage } from './pages/ClubRoomPage.tsx';
import { TeacherCockpitPage } from './pages/TeacherCockpitPage.tsx';
import { ProgressPage } from './pages/ProgressPage.tsx';

function EchoRoomRoutes() {
  const { pathname } = useRouter();

  const practiceMatch = matchRoute('/practice/:scenarioId', pathname);
  if (practiceMatch) {
    return (
      <AppShell>
        <PracticeRoomPage scenarioId={practiceMatch.scenarioId} />
      </AppShell>
    );
  }

  const clubMatch = matchRoute('/clubs/:roomId', pathname);
  if (clubMatch) {
    return (
      <AppShell>
        <ClubRoomPage roomId={clubMatch.roomId} />
      </AppShell>
    );
  }

  const cockpitMatch = matchRoute('/cockpit/:roomId', pathname);
  if (cockpitMatch) {
    return (
      <AppShell>
        <TeacherCockpitPage roomId={cockpitMatch.roomId} />
      </AppShell>
    );
  }

  if (pathname === '/practice') {
    return (
      <AppShell>
        <PracticePickerPage />
      </AppShell>
    );
  }

  if (pathname === '/lab') {
    return (
      <AppShell>
        <PronunciationLabPage />
      </AppShell>
    );
  }

  if (pathname === '/clubs') {
    return (
      <AppShell>
        <ClubsLobbyPage />
      </AppShell>
    );
  }

  if (pathname === '/progress') {
    return (
      <AppShell>
        <ProgressPage />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <LandingPage />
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
