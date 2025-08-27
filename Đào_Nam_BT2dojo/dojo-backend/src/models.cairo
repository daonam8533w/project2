use starknet::{ContractAddress};

// === Word Guess ===
// Guess a hidden word in limited attempts. Contract records last attempts, best attempts (min on wins), and last result.

#[derive(Copy, Drop, Serde, Debug)]
#[dojo::model]
pub struct PlayerWordGuess {
    #[key]
    pub player: ContractAddress,
    pub last_attempts: u32,  // attempts used in last game
    pub best_attempts: u32,  // best (min) attempts among wins
    pub last_result: bool,   // whether last game was a win
}

#[derive(Copy, Drop, Serde, Debug)]
#[dojo::model]
pub struct WordGuessSession {
    #[key]
    pub player: ContractAddress,
    pub word_len: u32,
    pub active: bool,
}
