// App.jsx
import { useAppStore } from "./store/useAppStore";
import Join from "./components/Join";
import Host from "./components/Host";
import Player from "./components/Player";

export default function App() {
    const screen = useAppStore(s => s.screen);

    return (
        <>
            {screen === "join" && <Join />}
            {screen === "host" && <Host />}
            {screen === "player" && <Player />}
        </>
    );
}