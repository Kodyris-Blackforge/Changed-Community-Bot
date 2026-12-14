import {DBLink} from '../BotUtils/BotLogin.mjs'
import {GatewayIntentBits,Partials,Events,MessageFlags} from 'discord.js'
import {fileURLToPath} from 'url'
import { GetTyping } from '../BotUtils/InteractionTyping.mjs'
import {getOptionsFlattened} from '../BotUtils/flattened.mjs'
import path from 'path'
import axios from 'axios';
import fs from 'fs/promises'


const gway = new DBLink(
	path.dirname(fileURLToPath(import.meta.url)),
	true,
	"Configs",
	[GatewayIntentBits.Guilds,
		GatewayIntentBits.GuildMembers,
		GatewayIntentBits.GuildMessages,
		GatewayIntentBits.MessageContent,
		GatewayIntentBits.DirectMessages,
		GatewayIntentBits.DirectMessageTyping,
		GatewayIntentBits.DirectMessagePolls,
		GatewayIntentBits.DirectMessageReactions,],
		[Partials.Channel, Partials.Message]
		)
await gway.wait()
const bot = gway.bot
const DevID = "168394293067776001"

// Whitelister
const WHITELIST_FLAG = '.whitelist';
const WL_SERVERS_FILE = 'WLServers';

async function fileExists(filePath) {
    try {
        await fs.access(filePath);
        return true;
    } catch {
        return false;
    }
}

async function enforceWhitelist() {
    const whitelistPath = path.resolve(process.cwd(), WHITELIST_FLAG);
    const wlServersPath = path.resolve(process.cwd(), WL_SERVERS_FILE);

    // 1. Check if the .whitelist flag file exists in the root directory
    if (!await fileExists(whitelistPath)) {
        console.log('[Whitelist] .whitelist file not found. Whitelist is disabled.');
        return;
    }

    console.log('[Whitelist] .whitelist file detected. Enforcing whitelist rules...');

    // 2. Check if the WLServers file exists, create it if missing
    let allowedGuildIds = [];
    if (!await fileExists(wlServersPath)) {
        console.log('[Whitelist] WLServers file not found. Creating a new one...');
        await fs.writeFile(wlServersPath, '', 'utf-8');
        console.log('[Whitelist] WLServers created. No servers are authorized yet.');
    } else {
        const fileContent = await fs.readFile(wlServersPath, 'utf-8');
        allowedGuildIds = fileContent
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(line => line.length > 0 && !line.startsWith('#')); // Supports # comments
    }

    // 3. Iterate through all guilds the bot is currently in
    for (const [guildId, guild] of bot.guilds.cache) {
        if (!allowedGuildIds.includes(guildId)) {
            try {
                console.log(`[Whitelist] Unauthorized server found: ${guild.name} (${guildId}). Leaving...`);
                await guild.leave();
            } catch (error) {
                console.error(`[Whitelist] Failed to leave guild ${guild.name} (${guildId}):`, error);
            }
        } else {
            console.log(`[Whitelist] Authorized server: ${guild.name} (${guildId})`);
        }
    }
}

// Run enforcement immediately after bot is ready via gway.wait()
await enforceWhitelist();

// 4. Dynamic check if the bot joins a new server while the whitelist is active
bot.on(Events.GuildCreate, async (guild) => {
    const whitelistPath = path.resolve(process.cwd(), WHITELIST_FLAG);
    const wlServersPath = path.resolve(process.cwd(), WL_SERVERS_FILE);

    if (!await fileExists(whitelistPath)) return;
    if (!await fileExists(wlServersPath)) return;

    const fileContent = await fs.readFile(wlServersPath, 'utf-8');
    const allowedGuildIds = fileContent
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line.length > 0 && !line.startsWith('#'));

    if (!allowedGuildIds.includes(guild.id)) {
        console.log(`[Whitelist] Joined unauthorized server post-startup: ${guild.name} (${guild.id}). Leaving...`);
        try {
            await guild.leave();
        } catch (error) {
            console.error(`[Whitelist] Failed to leave newly joined guild ${guild.name}:`, error);
        }
    }
});

const commandtable = {
    migrate: async (interaction)=>{
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        try {
            await interaction.user.send(`**Hello!**\n\nYou have requested to migrate to CMB's age system before its released.`)
            await interaction.user.send(`Note: This feature is indev, and isn't checked yet.`)
            await interaction.user.send(`**Rough Screening**\n\nBegin by sending your birthday in the following format:\nMONTH - YEAR\nEX: \`09 2001\`, \`October 2001\``)
            await interaction.editReply("Check your DM's for migration data.")
        } catch {
            interaction.editReply("I cannot send a DM to you, allow DM's between me/you to migrate.")
            return
        }
    }
}

async function command(interaction) {
    const commandName = interaction.commandName
    if (interaction.user.id != DevID) {interaction.deferReply();interaction.editReply("No access (Dev only)")}
    await commandtable[`${commandName}`](interaction);
}

async function button(interaction) {

}

async function modal(interaction) {

}

async function DirectMessage(interaction) {

}



bot.on(Events.InteractionCreate,async interaction => {
	const res = await GetTyping(interaction)
	switch (res.type) {
	case 'command':
		await command(interaction)
		console.log(`[HIDDEN] Command triggered: ${interaction.commandName} | ${interaction.user.globalName} | ${interaction.guild.name ?? "Null or not visible"} | OPTIONS: ${JSON.stringify(getOptionsFlattened(interaction.options.data))}`)
		break
	case 'button':
		await button(interaction)
		break
	case 'modal':
		await modal(interaction)
		break
	case 'unknown':
		break
	}
})
