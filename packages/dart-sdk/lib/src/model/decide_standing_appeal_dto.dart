//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'decide_standing_appeal_dto.g.dart';

/// DecideStandingAppealDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [outcome]
/// * [reason]
@BuiltValue()
abstract class DecideStandingAppealDto
    implements Built<DecideStandingAppealDto, DecideStandingAppealDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  DecideStandingAppealDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  overturned,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  DecideStandingAppealDto._();

  factory DecideStandingAppealDto([
    void updates(DecideStandingAppealDtoBuilder b),
  ]) = _$DecideStandingAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DecideStandingAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DecideStandingAppealDto> get serializer =>
      _$DecideStandingAppealDtoSerializer();
}

class _$DecideStandingAppealDtoSerializer
    implements PrimitiveSerializer<DecideStandingAppealDto> {
  @override
  final Iterable<Type> types = const [
    DecideStandingAppealDto,
    _$DecideStandingAppealDto,
  ];

  @override
  final String wireName = r'DecideStandingAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DecideStandingAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(DecideStandingAppealDtoOutcomeEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DecideStandingAppealDto object, {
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
    required DecideStandingAppealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DecideStandingAppealDtoOutcomeEnum,
                    ),
                  )
                  as DecideStandingAppealDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DecideStandingAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DecideStandingAppealDtoBuilder();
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

class DecideStandingAppealDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const DecideStandingAppealDtoOutcomeEnum upheld =
      _$decideStandingAppealDtoOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'overturned')
  static const DecideStandingAppealDtoOutcomeEnum overturned =
      _$decideStandingAppealDtoOutcomeEnum_overturned;

  static Serializer<DecideStandingAppealDtoOutcomeEnum> get serializer =>
      _$decideStandingAppealDtoOutcomeEnumSerializer;

  const DecideStandingAppealDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<DecideStandingAppealDtoOutcomeEnum> get values =>
      _$decideStandingAppealDtoOutcomeEnumValues;
  static DecideStandingAppealDtoOutcomeEnum valueOf(String name) =>
      _$decideStandingAppealDtoOutcomeEnumValueOf(name);
}
