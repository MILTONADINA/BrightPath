//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_triage_dto.g.dart';

/// CommModerationTriageDto
///
/// Properties:
/// * [intentId] - Idempotency key for this step
/// * [reasons] - Plain-language reasons recorded with the step
/// * [outcome]
@BuiltValue()
abstract class CommModerationTriageDto
    implements Built<CommModerationTriageDto, CommModerationTriageDtoBuilder> {
  /// Idempotency key for this step
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Plain-language reasons recorded with the step
  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  @BuiltValueField(wireName: r'outcome')
  CommModerationTriageDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  accept,  decline,  };

  CommModerationTriageDto._();

  factory CommModerationTriageDto([
    void updates(CommModerationTriageDtoBuilder b),
  ]) = _$CommModerationTriageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationTriageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationTriageDto> get serializer =>
      _$CommModerationTriageDtoSerializer();
}

class _$CommModerationTriageDtoSerializer
    implements PrimitiveSerializer<CommModerationTriageDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationTriageDto,
    _$CommModerationTriageDto,
  ];

  @override
  final String wireName = r'CommModerationTriageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationTriageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(CommModerationTriageDtoOutcomeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationTriageDto object, {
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
    required CommModerationTriageDtoBuilder result,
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
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasons = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommModerationTriageDtoOutcomeEnum,
                    ),
                  )
                  as CommModerationTriageDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationTriageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationTriageDtoBuilder();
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

class CommModerationTriageDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accept')
  static const CommModerationTriageDtoOutcomeEnum accept =
      _$commModerationTriageDtoOutcomeEnum_accept;
  @BuiltValueEnumConst(wireName: r'decline')
  static const CommModerationTriageDtoOutcomeEnum decline =
      _$commModerationTriageDtoOutcomeEnum_decline;

  static Serializer<CommModerationTriageDtoOutcomeEnum> get serializer =>
      _$commModerationTriageDtoOutcomeEnumSerializer;

  const CommModerationTriageDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<CommModerationTriageDtoOutcomeEnum> get values =>
      _$commModerationTriageDtoOutcomeEnumValues;
  static CommModerationTriageDtoOutcomeEnum valueOf(String name) =>
      _$commModerationTriageDtoOutcomeEnumValueOf(name);
}
