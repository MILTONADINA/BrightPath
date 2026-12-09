//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_open_attempt_dto.g.dart';

/// TvetCompetencyOpenAttemptDto
///
/// Properties:
/// * [organizationId]
/// * [unitVersionId]
/// * [intentId]
/// * [safetyConfirmations]
@BuiltValue()
abstract class TvetCompetencyOpenAttemptDto
    implements
        Built<
          TvetCompetencyOpenAttemptDto,
          TvetCompetencyOpenAttemptDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'unit_version_id')
  String get unitVersionId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'safety_confirmations')
  BuiltList<String> get safetyConfirmations;

  TvetCompetencyOpenAttemptDto._();

  factory TvetCompetencyOpenAttemptDto([
    void updates(TvetCompetencyOpenAttemptDtoBuilder b),
  ]) = _$TvetCompetencyOpenAttemptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyOpenAttemptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyOpenAttemptDto> get serializer =>
      _$TvetCompetencyOpenAttemptDtoSerializer();
}

class _$TvetCompetencyOpenAttemptDtoSerializer
    implements PrimitiveSerializer<TvetCompetencyOpenAttemptDto> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyOpenAttemptDto,
    _$TvetCompetencyOpenAttemptDto,
  ];

  @override
  final String wireName = r'TvetCompetencyOpenAttemptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyOpenAttemptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'unit_version_id';
    yield serializers.serialize(
      object.unitVersionId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'safety_confirmations';
    yield serializers.serialize(
      object.safetyConfirmations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyOpenAttemptDto object, {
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
    required TvetCompetencyOpenAttemptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'unit_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitVersionId = valueDes;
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
        case r'safety_confirmations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.safetyConfirmations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyOpenAttemptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyOpenAttemptDtoBuilder();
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
