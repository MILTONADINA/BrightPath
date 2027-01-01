//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'currency_change_dto.g.dart';

/// CurrencyChangeDto
///
/// Properties:
/// * [intentId]
/// * [reason]
/// * [action]
/// * [currency]
/// * [proposalId]
@BuiltValue()
abstract class CurrencyChangeDto
    implements Built<CurrencyChangeDto, CurrencyChangeDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'action')
  CurrencyChangeDtoActionEnum get action;
  // enum actionEnum {  PROPOSE,  PUBLISH,  };

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'proposal_id')
  String? get proposalId;

  CurrencyChangeDto._();

  factory CurrencyChangeDto([void updates(CurrencyChangeDtoBuilder b)]) =
      _$CurrencyChangeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CurrencyChangeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CurrencyChangeDto> get serializer =>
      _$CurrencyChangeDtoSerializer();
}

class _$CurrencyChangeDtoSerializer
    implements PrimitiveSerializer<CurrencyChangeDto> {
  @override
  final Iterable<Type> types = const [CurrencyChangeDto, _$CurrencyChangeDto];

  @override
  final String wireName = r'CurrencyChangeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CurrencyChangeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(CurrencyChangeDtoActionEnum),
    );
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.proposalId != null) {
      yield r'proposal_id';
      yield serializers.serialize(
        object.proposalId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CurrencyChangeDto object, {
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
    required CurrencyChangeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CurrencyChangeDtoActionEnum),
          ) as CurrencyChangeDtoActionEnum;
          result.action = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'proposal_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.proposalId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CurrencyChangeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CurrencyChangeDtoBuilder();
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

class CurrencyChangeDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PROPOSE')
  static const CurrencyChangeDtoActionEnum PROPOSE =
      _$currencyChangeDtoActionEnum_PROPOSE;
  @BuiltValueEnumConst(wireName: r'PUBLISH')
  static const CurrencyChangeDtoActionEnum PUBLISH =
      _$currencyChangeDtoActionEnum_PUBLISH;

  static Serializer<CurrencyChangeDtoActionEnum> get serializer =>
      _$currencyChangeDtoActionEnumSerializer;

  const CurrencyChangeDtoActionEnum._(String name) : super(name);

  static BuiltSet<CurrencyChangeDtoActionEnum> get values =>
      _$currencyChangeDtoActionEnumValues;
  static CurrencyChangeDtoActionEnum valueOf(String name) =>
      _$currencyChangeDtoActionEnumValueOf(name);
}
