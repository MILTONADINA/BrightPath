//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_submit_dto.g.dart';

/// LmsQuizJourneySubmitDto
///
/// Properties:
/// * [organizationId]
/// * [intentId]
/// * [clientReportedAt] - Client-reported local time; stored as evidence only
@BuiltValue()
abstract class LmsQuizJourneySubmitDto
    implements Built<LmsQuizJourneySubmitDto, LmsQuizJourneySubmitDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Client-reported local time; stored as evidence only
  @BuiltValueField(wireName: r'client_reported_at')
  String? get clientReportedAt;

  LmsQuizJourneySubmitDto._();

  factory LmsQuizJourneySubmitDto([
    void updates(LmsQuizJourneySubmitDtoBuilder b),
  ]) = _$LmsQuizJourneySubmitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneySubmitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneySubmitDto> get serializer =>
      _$LmsQuizJourneySubmitDtoSerializer();
}

class _$LmsQuizJourneySubmitDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneySubmitDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneySubmitDto,
    _$LmsQuizJourneySubmitDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneySubmitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneySubmitDto object, {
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
    if (object.clientReportedAt != null) {
      yield r'client_reported_at';
      yield serializers.serialize(
        object.clientReportedAt,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneySubmitDto object, {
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
    required LmsQuizJourneySubmitDtoBuilder result,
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
        case r'client_reported_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientReportedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneySubmitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneySubmitDtoBuilder();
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
