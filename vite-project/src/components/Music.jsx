import * as Tone from "tone";

const synth = new Tone.Synth().toDestination();
const now = Tone.now();
const note_arr = [
    ["C4", "8n", 0],
    ["E4", "8n", 0.25],
    ["G4", "8n", 0.5],
    ["C5", "8n", 0.75],
];

// note_arr.forEach((note) => {
//     note[2] += now;
//     console.log(note[0]);
//     synth.triggerAttackRelease(...note);
// });

// create two monophonic synths
const synthA = new Tone.FMSynth().toDestination();
const synthB = new Tone.AMSynth().toDestination();
//play a note every quarter-note
const loopA = new Tone.Loop((time) => {
	synthA.triggerAttackRelease("C4", "8n", time);
	synthB.triggerAttackRelease("G4", "8n", time);
	// synthB.triggerAttackRelease("G4", "8n", time);
}, "4n").start(0);
// //play another note every off quarter-note, by starting it "8n"
// const loopB = new Tone.Loop((time) => {
// 	synthB.triggerAttackRelease("C4", "8n", time);
// }, "4n").start("8n");
// // all loops start when the Transport is started
Tone.getTransport().start();
// // ramp up to 800 bpm over 10 seconds
// Tone.getTransport().bpm.rampTo(800, 10);

async function hit() {
    await Tone.start();

    // synth.triggerAttackRelease("E4", "8n", now + 0.5);
    // synth.triggerAttackRelease("G4", "8n", now + 1);
}

function Music() {
    return (
        <>
            <button onClick={async () => hit()}>플레이</button>
        </>
    );
}

export default Music;
