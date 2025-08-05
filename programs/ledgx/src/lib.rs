use anchor_lang::prelude::*;

declare_id!("GK7Xns57ZoYph3srMS8masuLwBkLMgi41gy4eAbQ3d3E");

#[program]
pub mod ledgx {
    use super::*;

    /// Creates a new governance proposal with title and description.
    /// 
    /// # Arguments
    /// * `ctx` - The context containing proposal account, user account, and system program
    /// * `title` - The title of the proposal (max 200 characters)
    /// * `description` - The detailed description of the proposal (max 500 characters)
    /// 
    /// # Returns
    /// * `Result<()>` - Success or error
    /// 
    /// # Errors
    /// * Returns error if account initialization fails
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

    /// Creates a user account for governance participation using a Program Derived Address (PDA).
    /// The user initially delegates to themselves.
    /// 
    /// # Arguments
    /// * `ctx` - The context containing user account PDA, user signer, and system program
    /// 
    /// # Returns
    /// * `Result<()>` - Success or error
    /// 
    /// # Errors
    /// * Returns error if PDA derivation or account initialization fails
    pub fn create_user(ctx: Context<CreateUser>) -> Result<()> {
        let user_account = &mut ctx.accounts.user_account;
        user_account.delegate = *ctx.accounts.user.key;
        user_account.authority = *ctx.accounts.user.key;
        Ok(())
    }

    /// Updates the delegation target for a user's voting power.
    /// Allows liquid democracy by enabling users to delegate their vote to another address.
    /// 
    /// # Arguments
    /// * `ctx` - The context containing user account PDA and authority signer
    /// * `delegate` - The public key of the address to delegate voting power to
    /// 
    /// # Returns
    /// * `Result<()>` - Success or error
    /// 
    /// # Errors
    /// * Returns error if the authority doesn't match the user account owner
    pub fn delegate_vote(ctx: Context<DelegateVote>, delegate: Pubkey) -> Result<()> {
        let user_account = &mut ctx.accounts.user_account;
        user_account.delegate = delegate;
        Ok(())
    }

    /// Casts a vote on a proposal with weighted voting based on delegation count.
    /// The vote weight equals 1 (self) plus the number of users who have delegated to this voter.
    /// 
    /// # Arguments
    /// * `ctx` - The context containing proposal, voter, and remaining accounts for delegation counting
    /// * `vote` - Boolean indicating vote direction (true = for, false = against)
    /// 
    /// # Returns
    /// * `Result<()>` - Success or error
    /// 
    /// # Errors
    /// * `AlreadyVoted` - If the voter has already voted on this proposal
    pub fn vote<'info>(ctx: Context<'_, '_, 'info, 'info, Vote<'info>>, vote: bool) -> Result<()> {
        let proposal = &mut ctx.accounts.proposal;
        let voter = &ctx.accounts.voter;

        require!(!proposal.voters.contains(&voter.key()), ErrorCode::AlreadyVoted);

        let mut vote_weight = 1u64;
        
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

    /// Casts a delegated vote where the original voter has delegated their voting power.
    /// Validates the delegation chain and applies weighted voting based on the effective voter's delegation count.
    /// 
    /// # Arguments
    /// * `ctx` - The context containing proposal, original voter, effective voter, and user account
    /// * `vote` - Boolean indicating vote direction (true = for, false = against)
    /// 
    /// # Returns
    /// * `Result<()>` - Success or error
    /// 
    /// # Errors
    /// * `InvalidDelegation` - If the delegation chain is invalid
    /// * `AlreadyVoted` - If the effective voter has already voted on this proposal
    pub fn vote_delegated<'info>(ctx: Context<'_, '_, 'info, 'info, VoteDelegated<'info>>, vote: bool) -> Result<()> {
        let proposal = &mut ctx.accounts.proposal;
        let effective_voter = &ctx.accounts.effective_voter;
        let voter_user_account = &ctx.accounts.voter_user_account;

        require!(
            voter_user_account.delegate == effective_voter.key(),
            ErrorCode::InvalidDelegation
        );

        require!(!proposal.voters.contains(&effective_voter.key()), ErrorCode::AlreadyVoted);

        let mut vote_weight = 1u64;
        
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
    pub original_voter: Signer<'info>,
    /// CHECK: This is validated through delegation chain resolution
    pub effective_voter: UncheckedAccount<'info>,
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