//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_ownership_transaction_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_ownership_transaction_result_dto.g.dart';

/// AssetOwnershipTransactionResultDto
///
/// Properties:
/// * [transaction]
/// * [replayed] - True when an earlier intent_id was replayed
@BuiltValue()
abstract class AssetOwnershipTransactionResultDto
    implements
        Built<
          AssetOwnershipTransactionResultDto,
          AssetOwnershipTransactionResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'transaction')
  AssetOwnershipTransactionRowDto get transaction;

  /// True when an earlier intent_id was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetOwnershipTransactionResultDto._();

  factory AssetOwnershipTransactionResultDto([
    void updates(AssetOwnershipTransactionResultDtoBuilder b),
  ]) = _$AssetOwnershipTransactionResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetOwnershipTransactionResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetOwnershipTransactionResultDto> get serializer =>
      _$AssetOwnershipTransactionResultDtoSerializer();
}

class _$AssetOwnershipTransactionResultDtoSerializer
    implements PrimitiveSerializer<AssetOwnershipTransactionResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetOwnershipTransactionResultDto,
    _$AssetOwnershipTransactionResultDto,
  ];

  @override
  final String wireName = r'AssetOwnershipTransactionResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetOwnershipTransactionResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'transaction';
    yield serializers.serialize(
      object.transaction,
      specifiedType: const FullType(AssetOwnershipTransactionRowDto),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetOwnershipTransactionResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AssetOwnershipTransactionResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'transaction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetOwnershipTransactionRowDto,
                    ),
                  )
                  as AssetOwnershipTransactionRowDto;
          result.transaction.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetOwnershipTransactionResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetOwnershipTransactionResultDtoBuilder();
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
