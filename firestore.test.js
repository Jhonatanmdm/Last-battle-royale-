const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE = "alice_uid_01";
const BOB = "bob_uid_02";
const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function validProfile(uid, ts) {
  return {
    userId: uid,
    displayName: "ViperBR",
    callsign: "VIPER01",
    level: 1,
    xp: 0,
    coins: 2500,
    gems: 150,
    wins: 0,
    matchesPlayed: 0,
    eliminations: 0,
    selectedCharacterId: "kaelen",
    selectedWeaponId: "ar_valkyrie",
    selectedWeaponSkinId: "skin_default",
    ownedCharacterIds: ["kaelen"],
    ownedSkinIds: ["skin_default"],
    graphicsQuality: "HIGH",
    masterVolume: 0.85,
    sensitivity: 1.0,
    autoAimEnabled: true,
    createdAt: ts,
    updatedAt: ts,
  };
}

function validRoom(hostId, ts) {
  return {
    hostId,
    roomCode: "LBR842",
    mode: "SQUAD",
    mapName: "Ilha Solaris",
    status: "WAITING",
    visibility: "PUBLIC",
    maxPlayers: 8,
    playerIds: [hostId],
    planeAngleDeg: 45.0,
    zoneCenterX: 12.0,
    zoneCenterZ: -8.0,
    zoneRadius: 160.0,
    countdownEndsMs: 0,
    createdAt: ts,
    updatedAt: ts,
  };
}

function validRoomPlayer(roomId, playerId, ts) {
  return {
    roomId,
    playerId,
    displayName: "ViperBR",
    characterId: "kaelen",
    weaponId: "ar_valkyrie",
    weaponSkinId: "skin_default",
    teamSlot: 1,
    ready: false,
    visibility: "PUBLIC",
    phase: "LOBBY",
    posX: 0.0,
    posY: 1.0,
    posZ: 0.0,
    yaw: 0.0,
    hp: 100,
    ammo: 30,
    kills: 0,
    fireSeq: 0,
    createdAt: ts,
    updatedAt: ts,
  };
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules, host: emulatorHost, port: emulatorPort },
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

beforeEach(async () => {
  if (testEnv) await testEnv.clearFirestore();
});

test("Unauthenticated users are denied everywhere", async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  const ts = new Date(Date.now() - 1000);
  await assertFails(db.collection("users").doc(ALICE).get());
  await assertFails(db.collection("users").doc(ALICE).set(validProfile(ALICE, ts)));
  await assertFails(db.collection("rooms").where("visibility", "==", "PUBLIC").get());
  await assertFails(db.collection("public_players").where("discoverable", "==", true).get());
});

test("User profile ownership, partial updates, and extra-field rejection", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE).firestore();
  const bobDb = testEnv.authenticatedContext(BOB).firestore();
  const ts = new Date(Date.now() - 5000);

  await assertSucceeds(aliceDb.collection("users").doc(ALICE).set(validProfile(ALICE, ts)));
  await assertFails(bobDb.collection("users").doc(ALICE).get());
  await assertFails(bobDb.collection("users").doc(ALICE).update({ coins: 999999, updatedAt: ts }));

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE).update({
      selectedCharacterId: "nyx",
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Reject immutable createdAt change
  await assertFails(
    aliceDb.collection("users").doc(ALICE).update({
      createdAt: new Date(Date.now() - 500),
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Reject shadow/ghost field and @DocumentId id field
  await assertFails(
    aliceDb.collection("users").doc(BOB).set({ ...validProfile(BOB, ts), id: BOB })
  );
  await assertFails(
    aliceDb.collection("users").doc(BOB).set({ ...validProfile(BOB, ts), isAdmin: true })
  );
});

test("Public players and friends scoping", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE).firestore();
  const bobDb = testEnv.authenticatedContext(BOB).firestore();
  const ts = new Date(Date.now() - 4000);

  await assertSucceeds(
    aliceDb.collection("public_players").doc(ALICE).set({
      userId: ALICE,
      displayName: "ViperBR",
      callsign: "VIPER01",
      level: 1,
      characterId: "kaelen",
      weaponSkinId: "skin_default",
      presence: "LOBBY",
      discoverable: true,
      createdAt: ts,
      updatedAt: ts,
    })
  );

  // Filtered query succeeds, unfiltered query fails
  await assertSucceeds(bobDb.collection("public_players").where("discoverable", "==", true).get());
  await assertFails(bobDb.collection("public_players").get());

  // Friends subcollection is owner-only
  await assertSucceeds(
    bobDb.collection("users").doc(BOB).collection("friends").doc(ALICE).set({
      friendUid: ALICE,
      displayName: "ViperBR",
      callsign: "VIPER01",
      characterId: "kaelen",
      createdAt: ts,
      updatedAt: ts,
    })
  );
  await assertSucceeds(bobDb.collection("users").doc(BOB).collection("friends").get());
  await assertFails(aliceDb.collection("users").doc(BOB).collection("friends").get());
});

test("Multiplayer rooms: create, join, player sync, combat damage, and terminal lock", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE).firestore();
  const bobDb = testEnv.authenticatedContext(BOB).firestore();
  const ts = new Date(Date.now() - 4000);
  const roomId = "room_test_01";

  await assertSucceeds(aliceDb.collection("rooms").doc(roomId).set(validRoom(ALICE, ts)));
  await assertSucceeds(bobDb.collection("rooms").where("visibility", "==", "PUBLIC").get());
  await assertFails(bobDb.collection("rooms").get());

  // Bob joins room
  await assertSucceeds(
    bobDb.collection("rooms").doc(roomId).update({
      playerIds: [ALICE, BOB],
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Both create their player docs
  await assertSucceeds(
    aliceDb.collection("rooms").doc(roomId).collection("players").doc(ALICE).set(validRoomPlayer(roomId, ALICE, ts))
  );
  await assertSucceeds(
    bobDb.collection("rooms").doc(roomId).collection("players").doc(BOB).set(validRoomPlayer(roomId, BOB, ts))
  );

  // Query aligned with rule
  await assertSucceeds(
    aliceDb.collection("rooms").doc(roomId).collection("players")
      .where("roomId", "==", roomId)
      .where("visibility", "==", "PUBLIC")
      .get()
  );

  // Combat hit reduces HP downward
  await assertSucceeds(
    aliceDb.collection("rooms").doc(roomId).collection("players").doc(BOB).update({
      hp: 75,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Cannot heal another player
  await assertFails(
    aliceDb.collection("rooms").doc(roomId).collection("players").doc(BOB).update({
      hp: 100,
      updatedAt: new Date(Date.now() - 400),
    })
  );

  // Combat event creation
  await assertSucceeds(
    aliceDb.collection("rooms").doc(roomId).collection("events").doc("evt_1").set({
      roomId,
      senderId: ALICE,
      targetId: BOB,
      eventType: "HIT",
      damage: 25,
      visibility: "PUBLIC",
      message: "Acerto!",
      createdAt: new Date(Date.now() - 500),
    })
  );

  // Host finishes room -> terminal state locked
  await assertSucceeds(
    aliceDb.collection("rooms").doc(roomId).update({
      status: "FINISHED",
      updatedAt: new Date(Date.now() - 200),
    })
  );
  await assertFails(
    aliceDb.collection("rooms").doc(roomId).update({
      status: "WAITING",
      updatedAt: new Date(Date.now() - 100),
    })
  );
});
