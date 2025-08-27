use dojo_starter::models::*;

// Interface for the Word Guess game
#[starknet::interface]
pub trait IActions<T> {
    fn start_game(ref self: T, word_len: u32);
    fn submit_result(ref self: T, attempts: u32, win: bool);
}

// dojo decorator
#[dojo::contract]
pub mod actions {
    use super::IActions;
    use starknet::{ContractAddress, get_caller_address};
    use dojo_starter::models::{PlayerWordGuess, WordGuessSession};

    use dojo::model::ModelStorage;
    use dojo::event::EventStorage;

    const MIN_L: u32 = 4_u32;
    const MAX_L: u32 = 8_u32;

    #[derive(Copy, Drop, Serde)]
    #[dojo::event]
    pub struct GameStarted {
        #[key]
        pub player: ContractAddress,
        pub word_len: u32,
    }

    #[derive(Copy, Drop, Serde)]
    #[dojo::event]
    pub struct ResultSubmitted {
        #[key]
        pub player: ContractAddress,
        pub attempts: u32,
        pub best_attempts: u32,
        pub win: bool,
    }

    #[abi(embed_v0)]
    impl ActionsImpl of IActions<ContractState> {
        fn start_game(ref self: ContractState, mut word_len: u32) {
            let mut world = self.world_default();
            let player = get_caller_address();

            if word_len < MIN_L { word_len = MIN_L; }
            if word_len > MAX_L { word_len = MAX_L; }

            let session = WordGuessSession { player, word_len, active: true };
            world.write_model(@session);

            let stats: PlayerWordGuess = world.read_model(player);
            if stats.player != player {
                let init = PlayerWordGuess { player, last_attempts: 0_u32, best_attempts: 0_u32, last_result: false };
                world.write_model(@init);
            }

            world.emit_event(@GameStarted { player, word_len });
        }

        fn submit_result(ref self: ContractState, attempts: u32, win: bool) {
            let mut world = self.world_default();
            let player = get_caller_address();

            let mut session: WordGuessSession = world.read_model(player);
            if !session.active { return; }
            session.active = false;
            world.write_model(@session);

            let mut stats: PlayerWordGuess = world.read_model(player);
            if stats.player != player {
                stats = PlayerWordGuess { player, last_attempts: attempts, best_attempts: if win { attempts } else { 0_u32 }, last_result: win };
            } else {
                stats.last_attempts = attempts;
                stats.last_result = win;
                if win {
                    if stats.best_attempts == 0_u32 || attempts < stats.best_attempts { stats.best_attempts = attempts; }
                }
            }
            world.write_model(@stats);

            world.emit_event(@ResultSubmitted { player, attempts, best_attempts: stats.best_attempts, win });
        }
    }

    #[generate_trait]
    impl InternalImpl of InternalTrait {
        /// Use the default namespace "dojo_starter".
        fn world_default(self: @ContractState) -> dojo::world::WorldStorage {
            self.world(@"dojo_starter")
        }
    }
}
