import { Layout } from './Layout';
import { BootSequence } from '../ui/components/BootSequence';
import { CommandPalette } from '../ui/components/CommandPalette';
import '../intelligence/FusionEngine';
import '../intelligence/AIAgent';
import '../intelligence/Timeline';
import '../plugins/PluginAPI';
import '../user/WorkspaceManager';

function App() {
    return (
        <div className="antialiased font-mono overflow-hidden h-screen w-screen bg-black">
            <BootSequence />
            <CommandPalette />
            <Layout />
        </div>
    );
}

export default App;
