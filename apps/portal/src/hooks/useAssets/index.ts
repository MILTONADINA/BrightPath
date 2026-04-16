/**
 * Assets hooks (barrel)
 */

export type {
    Asset,
    AssetCategory,
    AssetStats,
    AssetCategoryInsert,
    AssetInsert,
    AssetUpdate,
} from './types';

export {
    useAssetCategories,
    useCreateAssetCategory,
    useAssets,
    useAsset,
} from './categories-queries';

export {
    useCreateAsset,
    useUpdateAsset,
    useDeleteAsset,
} from './mutations';

export {
    useAssignAsset,
    useUnassignAsset,
    useTransferAssets,
    useAssetStats,
} from './assignments-stats';
