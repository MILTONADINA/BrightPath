//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'decide_appeal_dto.g.dart';

/// DecideAppealDto
///
/// Properties:
/// * [intentId] - Client-generated intent id
/// * [outcome]
/// * [reasons] - Reasons for the decision
@BuiltValue()
abstract class DecideAppealDto
    implements Built<DecideAppealDto, DecideAppealDtoBuilder> {
  /// Client-generated intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  DecideAppealDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  overturned,  };

  /// Reasons for the decision
  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  DecideAppealDto._();

  factory DecideAppealDto([void updates(DecideAppealDtoBuilder b)]) =
      _$DecideAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DecideAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DecideAppealDto> get serializer =>
      _$DecideAppealDtoSerializer();
}

class _$DecideAppealDtoSerializer
    implements PrimitiveSerializer<DecideAppealDto> {
  @override
  final Iterable<Type> types = const [DecideAppealDto, _$DecideAppealDto];

  @override
  final String wireName = r'DecideAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DecideAppealDto object, {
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
      specifiedType: const FullType(DecideAppealDtoOutcomeEnum),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DecideAppealDto object, {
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
    required DecideAppealDtoBuilder result,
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
                    specifiedType: const FullType(DecideAppealDtoOutcomeEnum),
                  )
                  as DecideAppealDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasons = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DecideAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DecideAppealDtoBuilder();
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

class DecideAppealDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const DecideAppealDtoOutcomeEnum upheld =
      _$decideAppealDtoOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'overturned')
  static const DecideAppealDtoOutcomeEnum overturned =
      _$decideAppealDtoOutcomeEnum_overturned;

  static Serializer<DecideAppealDtoOutcomeEnum> get serializer =>
      _$decideAppealDtoOutcomeEnumSerializer;

  const DecideAppealDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<DecideAppealDtoOutcomeEnum> get values =>
      _$decideAppealDtoOutcomeEnumValues;
  static DecideAppealDtoOutcomeEnum valueOf(String name) =>
      _$decideAppealDtoOutcomeEnumValueOf(name);
}
