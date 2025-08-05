// File: programs/ledgx/src/lib.rs
use anchor_lang::prelude::*;

declare_id!("6N6U1EatqTDFvqLiU3EVNkfEPsbrunZEamvf9pujBxXF");

#[program]
pub mod ledgx {
    use super::*;

    pub fn create_proposal(ctx: Context<CreateProposal>, title: String, description: String) -> Result<()> {
        let proposal = &mut ctx.accounts.proposal;
        proposal.title = title;
        proposal.description = description;
        proposal.votes_for = 0;
        proposal.votes_against = 0;
        proposal.voters = Vec::new();
        proposal.creator = *ctx.accounts.user.key;
        Ok(())
    }

    // This now uses a PDA, so the account is linked to the user.
    pub fn create_user(ctx: Context<CreateUser>) -> Result<()> {
        let user_account = &mut ctx.accounts.user_account;
        user_account.delegate = *ctx.accounts.user.key;
        user_account.authority = *ctx.accounts.user.key;
        Ok(())
    }

    // This now finds the user's PDA to update the delegate.
    pub fn delegate_vote(ctx: Context<DelegateVote>, delegate: Pubkey) -> Result<()> {
        let user_account = &mut ctx.accounts.user_account;
        user_account.delegate = delegate;
        Ok(())
    }

    pub fn vote<'info>(ctx: Context<'_, '_, 'info, 'info, Vote<'info>>, vote: bool) -> Result<()> {
        let proposal = &mut ctx.accounts.proposal;
        let voter = &ctx.accounts.voter;

        require!(!proposal.voters.contains(&voter.key()), ErrorCode::AlreadyVoted);

        // Calculate vote weight based on delegation count
        // Count how many users have delegated to this voter
        let mut vote_weight = 1u64; // Start with 1 for the voter themselves
        
        // Count delegators from remaining accounts
        for account_info in ctx.remaining_accounts {
            if let Ok(user_account) = Account::<User>::try_from(account_info) {
                if user_account.delegate == voter.key() {
                    vote_weight = vote_weight.checked_add(1).unwrap();
                }
            }
        }

        if vote {
            proposal.votes_for = proposal.votes_for.checked_add(vote_weight).unwrap();
        } else {
            proposal.votes_against = proposal.votes_against.checked_add(vote_weight).unwrap();
        }

        proposal.voters.push(voter.key());
        Ok(())
    }

    // New delegation-aware voting instruction
    pub fn vote_delegated<'info>(ctx: Context<'_, '_, 'info, 'info, VoteDelegated<'info>>, vote: bool) -> Result<()> {
        let proposal = &mut ctx.accounts.proposal;
        let effective_voter = &ctx.accounts.effective_voter;
        let voter_user_account = &ctx.accounts.voter_user_account;

        // For now, simple validation: check if the original voter's delegate matches the effective voter
        // TODO: Implement full delegation chain resolution
        require!(
            voter_user_account.delegate == effective_voter.key(),
            ErrorCode::InvalidDelegation
        );

        // Check if the effective voter has already voted
        require!(!proposal.voters.contains(&effective_voter.key()), ErrorCode::AlreadyVoted);

        // Calculate vote weight based on delegation count
        // Count how many users have delegated to this effective voter
        let mut vote_weight = 1u64; // Start with 1 for the effective voter themselves
        
        // Count delegators from remaining accounts
        for account_info in ctx.remaining_accounts {
            if let Ok(user_account) = Account::<User>::try_from(account_info) {
                if user_account.delegate == effective_voter.key() {
                    vote_weight = vote_weight.checked_add(1).unwrap();
                }
            }
        }

        if vote {
            proposal.votes_for = proposal.votes_for.checked_add(vote_weight).unwrap();
        } else {
            proposal.votes_against = proposal.votes_against.checked_add(vote_weight).unwrap();
        }

        // Record the effective voter (not the original voter)
        proposal.voters.push(effective_voter.key());
        Ok(())
    }
}

#[derive(Accounts)]
pub struct CreateProposal<'info> {
    #[account(init, payer = user, space = 8 + 32 + (4 + 200) + (4 + 500) + 8 + 8 + (4 + 100 * 32))]
    pub proposal: Account<'info, Proposal>,
    #[account(mut)]
    pub user: Signer<'info>,
    pub system_program: Program<'info, System>,
}

// The User account is now a PDA, seeded with the user's public key.
#[derive(Accounts)]
pub struct CreateUser<'info> {
    #[account(
        init,
        payer = user,
        space = 8 + 32 + 32,
        seeds = [b"user", user.key().as_ref()],
        bump
    )]
    pub user_account: Account<'info, User>,
    #[account(mut)]
    pub user: Signer<'info>,
    pub system_program: Program<'info, System>,
}

// The DelegateVote context now also uses the PDA seeds to find the correct account.
#[derive(Accounts)]
pub struct DelegateVote<'info> {
    #[account(
        mut,
        has_one = authority,
        seeds = [b"user", authority.key().as_ref()],
        bump
    )]
    pub user_account: Account<'info, User>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct Vote<'info> {
    #[account(mut)]
    pub proposal: Account<'info, Proposal>,
    pub voter: Signer<'info>,
}

#[derive(Accounts)]
pub struct VoteDelegated<'info> {
    #[account(mut)]
    pub proposal: Account<'info, Proposal>,
    /// The original voter who is delegating their vote
    pub original_voter: Signer<'info>,
    /// The effective voter (final delegate in the chain)
    /// CHECK: This is validated through delegation chain resolution
    pub effective_voter: UncheckedAccount<'info>,
    /// The user account of the original voter
    #[account(
        seeds = [b"user", original_voter.key().as_ref()],
        bump
    )]
    pub voter_user_account: Account<'info, User>,
}

#[account]
pub struct Proposal {
    pub creator: Pubkey,
    pub title: String,
    pub description: String,
    pub votes_for: u64,
    pub votes_against: u64,
    pub voters: Vec<Pubkey>,
}

#[account]
pub struct User {
    pub authority: Pubkey,
    pub delegate: Pubkey,
}

#[error_code]
pub enum ErrorCode {
    #[msg("You have already voted on this proposal.")]
    AlreadyVoted,
    #[msg("Invalid delegation: the effective voter does not match the delegation chain.")]
    InvalidDelegation,
}