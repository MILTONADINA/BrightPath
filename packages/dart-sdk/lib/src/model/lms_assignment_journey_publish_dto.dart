//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_publish_dto.g.dart';

/// LmsAssignmentJourneyPublishDto
///
/// Properties:
/// * [intentId] - Stable client intent id; a retry reuses it
/// * [version] - Latest published version number the caller has seen (0 when never published)
@BuiltValue()
abstract class LmsAssignmentJourneyPublishDto
    implements
        Built<
          LmsAssignmentJourneyPublishDto,
          LmsAssignmentJourneyPublishDtoBuilder
        > {
  /// Stable client intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Latest published version number the caller has seen (0 when never published)
  @BuiltValueField(wireName: r'version')
  num get version;

  LmsAssignmentJourneyPublishDto._();

  factory LmsAssignmentJourneyPublishDto([
    void updates(LmsAssignmentJourneyPublishDtoBuilder b),
  ]) = _$LmsAssignmentJourneyPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyPublishDto> get serializer =>
      _$LmsAssignmentJourneyPublishDtoSerializer();
}

class _$LmsAssignmentJourneyPublishDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyPublishDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyPublishDto,
    _$LmsAssignmentJourneyPublishDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyPublishDto object, {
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
    required LmsAssignmentJourneyPublishDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyPublishDtoBuilder();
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
