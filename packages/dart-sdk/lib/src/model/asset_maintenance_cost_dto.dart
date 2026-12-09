//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_maintenance_cost_dto.g.dart';

/// AssetMaintenanceCostDto
///
/// Properties:
/// * [amount]
/// * [currency]
@BuiltValue()
abstract class AssetMaintenanceCostDto
    implements Built<AssetMaintenanceCostDto, AssetMaintenanceCostDtoBuilder> {
  @BuiltValueField(wireName: r'amount')
  String? get amount;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  AssetMaintenanceCostDto._();

  factory AssetMaintenanceCostDto([
    void updates(AssetMaintenanceCostDtoBuilder b),
  ]) = _$AssetMaintenanceCostDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetMaintenanceCostDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetMaintenanceCostDto> get serializer =>
      _$AssetMaintenanceCostDtoSerializer();
}

class _$AssetMaintenanceCostDtoSerializer
    implements PrimitiveSerializer<AssetMaintenanceCostDto> {
  @override
  final Iterable<Type> types = const [
    AssetMaintenanceCostDto,
    _$AssetMaintenanceCostDto,
  ];

  @override
  final String wireName = r'AssetMaintenanceCostDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetMaintenanceCostDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'amount';
    yield object.amount == null
        ? null
        : serializers.serialize(
            object.amount,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetMaintenanceCostDto object, {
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
    required AssetMaintenanceCostDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetMaintenanceCostDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetMaintenanceCostDtoBuilder();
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
