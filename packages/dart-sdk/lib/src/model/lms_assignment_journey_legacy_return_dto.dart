//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_legacy_return_dto.g.dart';

/// LmsAssignmentJourneyLegacyReturnDto
///
/// Properties:
/// * [feedback] - Feedback shown to the student.
/// * [intentId] - Stable client intent id; a retry reuses it
/// * [baseResultVersion] - Result version being returned (must be the latest)
@BuiltValue()
abstract class LmsAssignmentJourneyLegacyReturnDto
    implements
        Built<
          LmsAssignmentJourneyLegacyReturnDto,
          LmsAssignmentJourneyLegacyReturnDtoBuilder
        > {
  /// Feedback shown to the student.
  @BuiltValueField(wireName: r'feedback')
  String? get feedback;

  /// Stable client intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Result version being returned (must be the latest)
  @BuiltValueField(wireName: r'base_result_version')
  num get baseResultVersion;

  LmsAssignmentJourneyLegacyReturnDto._();

  factory LmsAssignmentJourneyLegacyReturnDto([
    void updates(LmsAssignmentJourneyLegacyReturnDtoBuilder b),
  ]) = _$LmsAssignmentJourneyLegacyReturnDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyLegacyReturnDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyLegacyReturnDto> get serializer =>
      _$LmsAssignmentJourneyLegacyReturnDtoSerializer();
}

class _$LmsAssignmentJourneyLegacyReturnDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyLegacyReturnDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyLegacyReturnDto,
    _$LmsAssignmentJourneyLegacyReturnDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyLegacyReturnDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyLegacyReturnDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.feedback != null) {
      yield r'feedback';
      yield serializers.serialize(
        object.feedback,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_result_version';
    yield serializers.serialize(
      object.baseResultVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyLegacyReturnDto object, {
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
    required LmsAssignmentJourneyLegacyReturnDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'feedback':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feedback = valueDes;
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
        case r'base_result_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseResultVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyLegacyReturnDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyLegacyReturnDtoBuilder();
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
