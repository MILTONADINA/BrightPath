//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_journey_publication_view_dto.g.dart';

/// LmsAssignmentJourneyPublicationViewDto
///
/// Properties:
/// * [publicationId]
/// * [version] - Published version number
/// * [audienceCount]
@BuiltValue()
abstract class LmsAssignmentJourneyPublicationViewDto
    implements
        Built<
          LmsAssignmentJourneyPublicationViewDto,
          LmsAssignmentJourneyPublicationViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'publicationId')
  String get publicationId;

  /// Published version number
  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'audienceCount')
  int get audienceCount;

  LmsAssignmentJourneyPublicationViewDto._();

  factory LmsAssignmentJourneyPublicationViewDto([
    void updates(LmsAssignmentJourneyPublicationViewDtoBuilder b),
  ]) = _$LmsAssignmentJourneyPublicationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentJourneyPublicationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentJourneyPublicationViewDto> get serializer =>
      _$LmsAssignmentJourneyPublicationViewDtoSerializer();
}

class _$LmsAssignmentJourneyPublicationViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentJourneyPublicationViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentJourneyPublicationViewDto,
    _$LmsAssignmentJourneyPublicationViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentJourneyPublicationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentJourneyPublicationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'publicationId';
    yield serializers.serialize(
      object.publicationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'audienceCount';
    yield serializers.serialize(
      object.audienceCount,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentJourneyPublicationViewDto object, {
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
    required LmsAssignmentJourneyPublicationViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'publicationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publicationId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'audienceCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.audienceCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentJourneyPublicationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentJourneyPublicationViewDtoBuilder();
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
