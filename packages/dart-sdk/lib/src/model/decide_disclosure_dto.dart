//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'decide_disclosure_dto.g.dart';

/// DecideDisclosureDto
///
/// Properties:
/// * [decision]
/// * [policyReasonCode]
/// * [intentId] - Decision intent
@BuiltValue()
abstract class DecideDisclosureDto
    implements Built<DecideDisclosureDto, DecideDisclosureDtoBuilder> {
  @BuiltValueField(wireName: r'decision')
  DecideDisclosureDtoDecisionEnum get decision;
  // enum decisionEnum {  APPROVE,  REJECT,  };

  @BuiltValueField(wireName: r'policy_reason_code')
  String get policyReasonCode;

  /// Decision intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DecideDisclosureDto._();

  factory DecideDisclosureDto([void updates(DecideDisclosureDtoBuilder b)]) =
      _$DecideDisclosureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DecideDisclosureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DecideDisclosureDto> get serializer =>
      _$DecideDisclosureDtoSerializer();
}

class _$DecideDisclosureDtoSerializer
    implements PrimitiveSerializer<DecideDisclosureDto> {
  @override
  final Iterable<Type> types = const [
    DecideDisclosureDto,
    _$DecideDisclosureDto,
  ];

  @override
  final String wireName = r'DecideDisclosureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DecideDisclosureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(DecideDisclosureDtoDecisionEnum),
    );
    yield r'policy_reason_code';
    yield serializers.serialize(
      object.policyReasonCode,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DecideDisclosureDto object, {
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
    required DecideDisclosureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DecideDisclosureDtoDecisionEnum,
                    ),
                  )
                  as DecideDisclosureDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'policy_reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyReasonCode = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DecideDisclosureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DecideDisclosureDtoBuilder();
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

class DecideDisclosureDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVE')
  static const DecideDisclosureDtoDecisionEnum APPROVE =
      _$decideDisclosureDtoDecisionEnum_APPROVE;
  @BuiltValueEnumConst(wireName: r'REJECT')
  static const DecideDisclosureDtoDecisionEnum REJECT =
      _$decideDisclosureDtoDecisionEnum_REJECT;

  static Serializer<DecideDisclosureDtoDecisionEnum> get serializer =>
      _$decideDisclosureDtoDecisionEnumSerializer;

  const DecideDisclosureDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<DecideDisclosureDtoDecisionEnum> get values =>
      _$decideDisclosureDtoDecisionEnumValues;
  static DecideDisclosureDtoDecisionEnum valueOf(String name) =>
      _$decideDisclosureDtoDecisionEnumValueOf(name);
}
