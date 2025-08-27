#[cfg(test)]
mod tests {
    use dojo_cairo_test::WorldStorageTestTrait;
    use dojo::model::{ModelStorage, ModelStorageTest};
    use dojo::world::WorldStorageTrait;
    use dojo_cairo_test::{
        spawn_test_world, NamespaceDef, TestResource, ContractDefTrait, ContractDef,
    };

    use dojo_starter::systems::actions::{actions, IActionsDispatcher, IActionsDispatcherTrait};
    use dojo_starter::models::{PlayerWordGuess, m_PlayerWordGuess, WordGuessSession, m_WordGuessSession};

    fn namespace_def() -> NamespaceDef {
        let ndef = NamespaceDef {
            namespace: "dojo_starter",
            resources: [
                TestResource::Model(m_PlayerWordGuess::TEST_CLASS_HASH),
                TestResource::Model(m_WordGuessSession::TEST_CLASS_HASH),
                TestResource::Event(actions::e_GameStarted::TEST_CLASS_HASH),
                TestResource::Event(actions::e_ResultSubmitted::TEST_CLASS_HASH),
                TestResource::Contract(actions::TEST_CLASS_HASH),
            ]
                .span(),
        };

        ndef
    }

    fn contract_defs() -> Span<ContractDef> {
        [
            ContractDefTrait::new(@"dojo_starter", @"actions")
                .with_writer_of([dojo::utils::bytearray_hash(@"dojo_starter")].span())
        ]
            .span()
    }

    #[test]
    fn test_world_compiles_and_registers() {
        // Initialize test environment
        let caller = starknet::contract_address_const::<0x0>();
        let ndef = namespace_def();

        // Register the resources.
        let mut world = spawn_test_world([ndef].span());

        // Ensures permissions and initializations are synced.
        world.sync_perms_and_inits(contract_defs());

        // Reading default models should not panic
    let stats: PlayerWordGuess = world.read_model(caller);
    assert(stats.best_attempts == 0, 'unexpected default best attempts');
    let session: WordGuessSession = world.read_model(caller);
    assert(!session.active, 'WordGuess session should be inactive by default');
    }

    #[test]
    #[available_gas(30000000)]
    fn test_flow_start_and_submit() {
        let caller = starknet::contract_address_const::<0x0>();

        let ndef = namespace_def();
        let mut world = spawn_test_world([ndef].span());
        world.sync_perms_and_inits(contract_defs());

        let (contract_address, _) = world.dns(@"actions").unwrap();
        let actions_system = IActionsDispatcher { contract_address };

    actions_system.start_game(5_u32);
    actions_system.submit_result(3_u32, true);

    let stats: PlayerWordGuess = world.read_model(caller);
    assert(stats.last_attempts == 3, 'last attempts matches');
    assert(stats.best_attempts > 0, 'best attempts set on win');
    assert(stats.last_result, 'last result should be win');
    }
}
