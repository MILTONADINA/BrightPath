//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_evidence_money_dto.g.dart';

/// AssetEvidenceMoneyDto
///
/// Properties:
/// * [amount] - Exact decimal string; null when not recorded
/// * [currency] - ISO-4217; null means unknown (never defaulted or converted)
@BuiltValue()
abstract class AssetEvidenceMoneyDto
    implements Built<AssetEvidenceMoneyDto, AssetEvidenceMoneyDtoBuilder> {
  /// Exact decimal string; null when not recorded
  @BuiltValueField(wireName: r'amount')
  String? get amount;

  /// ISO-4217; null means unknown (never defaulted or converted)
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  AssetEvidenceMoneyDto._();

  factory AssetEvidenceMoneyDto([
    void updates(AssetEvidenceMoneyDtoBuilder b),
  ]) = _$AssetEvidenceMoneyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetEvidenceMoneyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetEvidenceMoneyDto> get serializer =>
      _$AssetEvidenceMoneyDtoSerializer();
}

class _$AssetEvidenceMoneyDtoSerializer
    implements PrimitiveSerializer<AssetEvidenceMoneyDto> {
  @override
  final Iterable<Type> types = const [
    AssetEvidenceMoneyDto,
    _$AssetEvidenceMoneyDto,
  ];

  @override
  final String wireName = r'AssetEvidenceMoneyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetEvidenceMoneyDto object, {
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
    AssetEvidenceMoneyDto object, {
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
    required AssetEvidenceMoneyDtoBuilder result,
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
  AssetEvidenceMoneyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetEvidenceMoneyDtoBuilder();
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
