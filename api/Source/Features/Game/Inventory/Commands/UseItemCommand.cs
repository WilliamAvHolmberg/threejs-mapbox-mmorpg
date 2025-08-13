using MediatR;
using Source.Features.Game.Inventory.Services;
using Source.Shared.CQRS;
using Source.Shared.Results;

namespace Source.Features.Game.Inventory.Commands;

public record UseItemCommand(string UserId, string ItemKey) : ICommand<Result<UseItemResultResponse>>;

public record UseItemResultResponse(bool Success, string? Error, int Healed);

public class UseItemCommandHandler : ICommandHandler<UseItemCommand, Result<UseItemResultResponse>>
{
    private readonly InventoryService _inventoryService;

    public UseItemCommandHandler(InventoryService inventoryService)
    {
        _inventoryService = inventoryService;
    }

    public async Task<Result<UseItemResultResponse>> Handle(UseItemCommand request, CancellationToken cancellationToken)
    {
        var (ok, healed) = await _inventoryService.UseItem(request.UserId, request.ItemKey, cancellationToken);
        if (!ok) return Result.Success(new UseItemResultResponse(false, "Cannot use item", 0));
        return Result.Success(new UseItemResultResponse(true, null, healed));
    }
}


