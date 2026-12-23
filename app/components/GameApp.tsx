"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { pickRandomBotCar } from "@/game/core/bot";
import { buildTrack } from "@/game/track/track";
import {
  BOT_DIFFICULTY_LABELS,
  CAR_INFO,
  COURSE_INFO,
  directionLabel,
  TIME_OF_DAY_LABELS,
} from "@/lib/catalog";
import { identityStore, INITIAL_IDENTITY, type Identity } from "@/lib/client/identity";
import { DEFAULT_CHOICES, storage, type Choices } from "@/lib/client/storage";
import { TRACKS } from "@/tracks";
import CarScreen from "./menu/CarScreen";
import CourseScreen from "./menu/CourseScreen";
import HomeScreen from "./menu/HomeScreen";
import LoadingScreen from "./menu/LoadingScreen";
import ModeScreen from "./menu/ModeScreen";
import NameScreen from "./menu/NameScreen";
import RecoveryCodeDialog from "./menu/RecoveryCodeDialog";
import RaceView, { type RaceSetup } from "./RaceView";
import SoundControl, { useSound } from "./SoundControl";

type Step = "home" | "name" | "mode" | "car" | "course" | "loading" | "race";

const nameOf = (identity: Identity) =>
  identity.status === "registered" || identity.status === "offline"
    ? identity.name
    : null;

function offlineNotice(identity: Identity): string | null {
  if (identity.status !== "offline") return null;
  if (!identity.pending) return "Offline: you can play, but times may not be saved.";
  return `Offline: "${identity.name}" will be claimed when the connection returns. Times cannot be saved until then.`;
}

/** The game's flow: home, name, car, course, loading, race. */
export default function GameApp() {
  const { identity, newCode } = useSyncExternalStore(
    identityStore.subscribe,
    identityStore.getState,
    () => INITIAL_IDENTITY,
  );
  const [step, setStep] = useState<Step>("home");
  const [choices, setChoices] = useState<Choices>(DEFAULT_CHOICES);
  const [setup, setSetup] = useState<RaceSetup | null>(null);
  const [busy, setBusy] = useState(false);
  useSound();

  useEffect(() => {
    const refresh = () => void identityStore.refresh();
    refresh();
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, []);

  const change = useCallback((changes: Partial<Choices>) => {
    storage.saveChoices(changes);
    setChoices((current) => ({ ...current, ...changes }));
  }, []);
  const changeCamera = useCallback(
    (camera: Choices["camera"]) => change({ camera }),
    [change],
  );
  const changeQuality = useCallback(
    (quality: Choices["quality"]) => change({ quality }),
    [change],
  );
  const startRace = useCallback(() => setStep("race"), []);

  const chooseMode = () => {
    setChoices(storage.loadChoices());
    setStep("mode");
  };

  const start = async () => {
    setBusy(true);
    const who = await identityStore.refresh();
    setBusy(false);
    // returning players skip name entry
    if (nameOf(who)) chooseMode();
    else setStep("name");
  };

  const load = () => {
    const { mode, botDifficulty, course, direction, car, timeOfDay } = choices;
    const data = TRACKS[course];
    const botCar = mode === "vs-bot" ? pickRandomBotCar() : null;
    setSetup({
      track: buildTrack(data, direction),
      hud: {
        playerName: nameOf(identityStore.getState().identity) ?? "DRIVER",
        carName: CAR_INFO[car].name,
        courseName: COURSE_INFO[course].name,
        directionLabel: directionLabel(course, direction),
        timeOfDay: TIME_OF_DAY_LABELS[timeOfDay],
        personalBest: "…",
        bot: botCar
          ? {
              difficultyLabel: BOT_DIFFICULTY_LABELS[botDifficulty],
              carName: CAR_INFO[botCar].name,
            }
          : undefined,
      },
      mode,
      bot: botCar ? { difficulty: botDifficulty, car: botCar } : null,
      course,
      direction,
      car,
      timeOfDay,
    });
    setStep("loading");
  };

  const codeDialog = newCode && (
    <RecoveryCodeDialog credentials={newCode} onClose={identityStore.acknowledgeCode} />
  );

  if (step === "race" && setup) {
    return (
      <RaceView
        setup={setup}
        identity={identityStore}
        storage={storage}
        cameraMode={choices.camera}
        onCameraChange={changeCamera}
        quality={choices.quality}
        onQualityChange={changeQuality}
        onChangeCourse={() => setStep("course")}
        onMainMenu={() => setStep("home")}
        onChooseName={() => setStep("name")}
        afterRace={codeDialog}
      />
    );
  }
  if (step === "loading") return <LoadingScreen onDone={startRace} />;

  const screen = () => {
    switch (step) {
      case "name":
        return (
          <NameScreen
            identity={identity}
            onClaim={identityStore.claim}
            onRecover={identityStore.recover}
            onDone={chooseMode}
            onBack={() => setStep("home")}
          />
        );
      case "mode":
        return (
          <ModeScreen
            mode={choices.mode}
            notice={offlineNotice(identity)}
            onSelect={(mode) => {
              change({ mode });
              setStep("car");
            }}
            onBack={() => setStep("home")}
          />
        );
      case "car":
        return (
          <CarScreen
            car={choices.car}
            notice={offlineNotice(identity)}
            onChange={(car) => change({ car })}
            // a pending name can turn out to be taken while the player is choosing
            onNext={() => setStep(identity.status === "none" ? "name" : "course")}
            onBack={() => setStep("mode")}
          />
        );
      case "course":
        return (
          <CourseScreen
            choices={choices}
            onChange={change}
            onRace={load}
            onBack={() => setStep("car")}
          />
        );
      default:
        return <HomeScreen identity={identity} busy={busy} onStart={start} />;
    }
  };

  return (
    <>
      <SoundControl className="fixed right-3 top-3 z-10" />
      {screen()}
      {codeDialog}
    </>
  );
}
