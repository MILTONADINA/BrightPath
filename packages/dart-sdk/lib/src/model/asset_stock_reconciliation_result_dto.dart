//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/disposed_verify_mismatch_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_reconciliation_result_dto.g.dart';

/// AssetStockReconciliationResultDto
///
/// Properties:
/// * [operationId] - Operation id of the run
/// * [itemsChecked] - Store items compared
/// * [mismatches] - Items whose projection differs from the ledger sum
/// * [seconds] - projection_rebuild_seconds
/// * [complete] - False when the run stopped at its item ceiling, or the disposal restore check at its scope ceiling; past its row or report ceiling that check fails with 413
/// * [disposedVerify] - FR-012 backup-restore check (admin trigger only): disposed assets whose current row is not disposed. Read-only; never restores availability.
@BuiltValue()
abstract class AssetStockReconciliationResultDto
    implements
        Built<AssetStockReconciliationResultDto,
            AssetStockReconciliationResultDtoBuilder> {
  /// Operation id of the run
  @BuiltValueField(wireName: r'operation_id')
  String get operationId;

  /// Store items compared
  @BuiltValueField(wireName: r'items_checked')
  num get itemsChecked;

  /// Items whose projection differs from the ledger sum
  @BuiltValueField(wireName: r'mismatches')
  num get mismatches;

  /// projection_rebuild_seconds
  @BuiltValueField(wireName: r'seconds')
  num get seconds;

  /// False when the run stopped at its item ceiling, or the disposal restore check at its scope ceiling; past its row or report ceiling that check fails with 413
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  /// FR-012 backup-restore check (admin trigger only): disposed assets whose current row is not disposed. Read-only; never restores availability.
  @BuiltValueField(wireName: r'disposed_verify')
  BuiltList<DisposedVerifyMismatchDto>? get disposedVerify;

  AssetStockReconciliationResultDto._();

  factory AssetStockReconciliationResultDto(
          [void updates(AssetStockReconciliationResultDtoBuilder b)]) =
      _$AssetStockReconciliationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockReconciliationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockReconciliationResultDto> get serializer =>
      _$AssetStockReconciliationResultDtoSerializer();
}

class _$AssetStockReconciliationResultDtoSerializer
    implements PrimitiveSerializer<AssetStockReconciliationResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockReconciliationResultDto,
    _$AssetStockReconciliationResultDto
  ];

  @override
  final String wireName = r'AssetStockReconciliationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockReconciliationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation_id';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(String),
    );
    yield r'items_checked';
    yield serializers.serialize(
      object.itemsChecked,
      specifiedType: const FullType(num),
    );
    yield r'mismatches';
    yield serializers.serialize(
      object.mismatches,
      specifiedType: const FullType(num),
    );
    yield r'seconds';
    yield serializers.serialize(
      object.seconds,
      specifiedType: const FullType(num),
    );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
    if (object.disposedVerify != null) {
      yield r'disposed_verify';
      yield serializers.serialize(
        object.disposedVerify,
        specifiedType:
            const FullType(BuiltList, [FullType(DisposedVerifyMismatchDto)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockReconciliationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AssetStockReconciliationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.operationId = valueDes;
          break;
        case r'items_checked':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.itemsChecked = valueDes;
          break;
        case r'mismatches':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.mismatches = valueDes;
          break;
        case r'seconds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.seconds = valueDes;
          break;
        case r'complete':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.complete = valueDes;
          break;
        case r'disposed_verify':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(DisposedVerifyMismatchDto)]),
          ) as BuiltList<DisposedVerifyMismatchDto>;
          result.disposedVerify.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockReconciliationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockReconciliationResultDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
