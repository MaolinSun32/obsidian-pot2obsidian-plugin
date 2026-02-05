'use strict';

const { Plugin, PluginSettingTab, Setting, Notice } = require('obsidian');
const fs = require('fs');
const path = require('path');
const os = require('os');

const DEFAULT_SETTINGS = {
    fileName: 'flashcards.md',
    relativePath: ''
};

class Pot2ObsidianPlugin extends Plugin {
    async onload() {
        await this.loadSettings();
        this.addSettingTab(new Pot2ObsidianSettingTab(this.app, this));

        // Write config on load
        await this.writeSharedConfig();

        console.log('Pot2Obsidian plugin loaded');
    }

    onunload() {
        console.log('Pot2Obsidian plugin unloaded');
    }

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    }

    async saveSettings() {
        await this.saveData(this.settings);
        await this.writeSharedConfig();
    }

    getConfigDir() {
        const homeDir = os.homedir();
        return path.join(homeDir, '.pot2obsidian');
    }

    getConfigPath() {
        return path.join(this.getConfigDir(), 'config.json');
    }

    getFullFilePath() {
        const vaultPath = this.app.vault.adapter.basePath;
        const relativePath = this.settings.relativePath || '';
        const fileName = this.settings.fileName || 'flashcards.md';

        if (relativePath) {
            return path.join(vaultPath, relativePath, fileName);
        }
        return path.join(vaultPath, fileName);
    }

    async writeSharedConfig() {
        try {
            const configDir = this.getConfigDir();
            const configPath = this.getConfigPath();
            const filePath = this.getFullFilePath();

            // Ensure config directory exists
            if (!fs.existsSync(configDir)) {
                fs.mkdirSync(configDir, { recursive: true });
            }

            // Write config
            const config = {
                file_path: filePath,
                vault_path: this.app.vault.adapter.basePath,
                file_name: this.settings.fileName,
                relative_path: this.settings.relativePath,
                updated_at: new Date().toISOString()
            };

            fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
            console.log('Pot2Obsidian config written to:', configPath);
        } catch (error) {
            console.error('Failed to write Pot2Obsidian config:', error);
            new Notice('Pot2Obsidian: Failed to write config file');
        }
    }

    async ensureVocabularyFile() {
        const filePath = this.getFullFilePath();
        const relativePath = this.settings.relativePath || '';
        const fileName = this.settings.fileName || 'flashcards.md';

        // Create folder if needed
        if (relativePath) {
            const folderExists = await this.app.vault.adapter.exists(relativePath);
            if (!folderExists) {
                await this.app.vault.createFolder(relativePath);
            }
        }

        // Create file if needed
        const fullRelativePath = relativePath ? `${relativePath}/${fileName}` : fileName;
        const fileExists = await this.app.vault.adapter.exists(fullRelativePath);
        if (!fileExists) {
            await this.app.vault.create(fullRelativePath, '# Vocabulary\n\n');
            new Notice(`Created vocabulary file: ${fullRelativePath}`);
        }

        return filePath;
    }
}

class Pot2ObsidianSettingTab extends PluginSettingTab {
    constructor(app, plugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display() {
        const { containerEl } = this;
        containerEl.empty();

        containerEl.createEl('h2', { text: 'Pot2Obsidian Settings' });

        new Setting(containerEl)
            .setName('Vocabulary file name')
            .setDesc('Name of the markdown file for vocabulary (e.g., flashcards.md)')
            .addText(text => text
                .setPlaceholder('flashcards.md')
                .setValue(this.plugin.settings.fileName)
                .onChange(async (value) => {
                    this.plugin.settings.fileName = value || 'flashcards.md';
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName('Folder path')
            .setDesc('Relative folder path within the vault (leave empty for vault root)')
            .addText(text => text
                .setPlaceholder('e.g., Notes/Vocabulary')
                .setValue(this.plugin.settings.relativePath)
                .onChange(async (value) => {
                    this.plugin.settings.relativePath = value;
                    await this.plugin.saveSettings();
                }));

        // Show current full path
        const fullPath = this.plugin.getFullFilePath();
        containerEl.createEl('div', {
            text: `Full path: ${fullPath}`,
            cls: 'setting-item-description'
        });

        // Show config file location
        const configPath = this.plugin.getConfigPath();
        containerEl.createEl('div', {
            text: `Config file: ${configPath}`,
            cls: 'setting-item-description'
        });

        new Setting(containerEl)
            .setName('Create vocabulary file')
            .setDesc('Create the vocabulary file if it does not exist')
            .addButton(button => button
                .setButtonText('Create File')
                .onClick(async () => {
                    try {
                        await this.plugin.ensureVocabularyFile();
                        new Notice('Vocabulary file ready!');
                    } catch (error) {
                        new Notice('Failed to create file: ' + error.message);
                    }
                }));
    }
}

module.exports = Pot2ObsidianPlugin;
