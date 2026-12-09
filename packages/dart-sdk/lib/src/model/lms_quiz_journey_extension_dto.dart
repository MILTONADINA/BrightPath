//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_extension_dto.g.dart';

/// LmsQuizJourneyExtensionDto
///
/// Properties:
/// * [organizationId]
/// * [intentId]
/// * [extraSeconds] - Seconds added to the deadline
/// * [reason]
/// * [accommodationVersionId] - Approved accommodation version
@BuiltValue()
abstract class LmsQuizJourneyExtensionDto
    implements
        Built<LmsQuizJourneyExtensionDto, LmsQuizJourneyExtensionDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Seconds added to the deadline
  @BuiltValueField(wireName: r'extra_seconds')
  num get extraSeconds;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Approved accommodation version
  @BuiltValueField(wireName: r'accommodation_version_id')
  String? get accommodationVersionId;

  LmsQuizJourneyExtensionDto._();

  factory LmsQuizJourneyExtensionDto([
    void updates(LmsQuizJourneyExtensionDtoBuilder b),
  ]) = _$LmsQuizJourneyExtensionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyExtensionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyExtensionDto> get serializer =>
      _$LmsQuizJourneyExtensionDtoSerializer();
}

class _$LmsQuizJourneyExtensionDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyExtensionDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyExtensionDto,
    _$LmsQuizJourneyExtensionDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyExtensionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyExtensionDto object, {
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
    yield r'extra_seconds';
    yield serializers.serialize(
      object.extraSeconds,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.accommodationVersionId != null) {
      yield r'accommodation_version_id';
      yield serializers.serialize(
        object.accommodationVersionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneyExtensionDto object, {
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
    required LmsQuizJourneyExtensionDtoBuilder result,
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
        case r'extra_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.extraSeconds = valueDes;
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
        case r'accommodation_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accommodationVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneyExtensionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyExtensionDtoBuilder();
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
