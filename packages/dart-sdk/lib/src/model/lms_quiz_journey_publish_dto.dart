//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_publish_dto.g.dart';

/// LmsQuizJourneyPublishDto
///
/// Properties:
/// * [organizationId]
/// * [intentId] - Durable intent bound to the Idempotency-Key
/// * [baseVersion] - Draft version the publication compares against
/// * [windowOpensLocal] - School-local opening wall time
/// * [windowClosesLocal] - School-local closing wall time
/// * [timezone] - IANA timezone of the school
/// * [calendarVersionId] - School calendar version the window is read in
@BuiltValue()
abstract class LmsQuizJourneyPublishDto
    implements
        Built<LmsQuizJourneyPublishDto, LmsQuizJourneyPublishDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Durable intent bound to the Idempotency-Key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Draft version the publication compares against
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// School-local opening wall time
  @BuiltValueField(wireName: r'window_opens_local')
  String get windowOpensLocal;

  /// School-local closing wall time
  @BuiltValueField(wireName: r'window_closes_local')
  String get windowClosesLocal;

  /// IANA timezone of the school
  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  /// School calendar version the window is read in
  @BuiltValueField(wireName: r'calendar_version_id')
  String get calendarVersionId;

  LmsQuizJourneyPublishDto._();

  factory LmsQuizJourneyPublishDto([
    void updates(LmsQuizJourneyPublishDtoBuilder b),
  ]) = _$LmsQuizJourneyPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyPublishDto> get serializer =>
      _$LmsQuizJourneyPublishDtoSerializer();
}

class _$LmsQuizJourneyPublishDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyPublishDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyPublishDto,
    _$LmsQuizJourneyPublishDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'window_opens_local';
    yield serializers.serialize(
      object.windowOpensLocal,
      specifiedType: const FullType(String),
    );
    yield r'window_closes_local';
    yield serializers.serialize(
      object.windowClosesLocal,
      specifiedType: const FullType(String),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'calendar_version_id';
    yield serializers.serialize(
      object.calendarVersionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneyPublishDto object, {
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
    required LmsQuizJourneyPublishDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'window_opens_local':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.windowOpensLocal = valueDes;
          break;
        case r'window_closes_local':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.windowClosesLocal = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        case r'calendar_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.calendarVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneyPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyPublishDtoBuilder();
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
