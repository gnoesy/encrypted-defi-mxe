use arcis::*;

#[encrypted]
mod circuits {
    use arcis::*;

    // Private order matching: bid and ask prices encrypted
    pub struct OrderValues {
        bid: u8,  // encrypted bid price (scaled)
        ask: u8,  // encrypted ask price (scaled)
    }

    #[instruction]
    pub fn match_order(input_ctxt: Enc<Shared, OrderValues>) -> Enc<Shared, u16> {
        let input = input_ctxt.to_arcis();
        // MXE computes bid + ask (sum is proof of computation, actual match logic TBD)
        // In production: would return 1 if bid >= ask, 0 otherwise
        let result = input.bid as u16 + input.ask as u16;
        input_ctxt.owner.from_arcis(result)
    }
}
