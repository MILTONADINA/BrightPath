//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_record_publication_view_dto.g.dart';

/// LearnerRecordPublicationViewDto
///
/// Properties:
/// * [publicationId]
/// * [versionId]
/// * [publishedBy]
/// * [publishedAt]
@BuiltValue()
abstract class LearnerRecordPublicationViewDto
    implements
        Built<LearnerRecordPublicationViewDto,
            LearnerRecordPublicationViewDtoBuilder> {
  @BuiltValueField(wireName: r'publication_id')
  String get publicationId;

  @BuiltValueField(wireName: r'version_id')
  String get versionId;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  @BuiltValueField(wireName: r'published_at')
  DateTime get publishedAt;

  LearnerRecordPublicationViewDto._();

  factory LearnerRecordPublicationViewDto(
          [void updates(LearnerRecordPublicationViewDtoBuilder b)]) =
      _$LearnerRecordPublicationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerRecordPublicationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerRecordPublicationViewDto> get serializer =>
      _$LearnerRecordPublicationViewDtoSerializer();
}

class _$LearnerRecordPublicationViewDtoSerializer
    implements PrimitiveSerializer<LearnerRecordPublicationViewDto> {
  @override
  final Iterable<Type> types = const [
    LearnerRecordPublicationViewDto,
    _$LearnerRecordPublicationViewDto
  ];

  @override
  final String wireName = r'LearnerRecordPublicationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerRecordPublicationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'publication_id';
    yield serializers.serialize(
      object.publicationId,
      specifiedType: const FullType(String),
    );
    yield r'version_id';
    yield serializers.serialize(
      object.versionId,
      specifiedType: const FullType(String),
    );
    yield r'published_by';
    yield serializers.serialize(
      object.publishedBy,
      specifiedType: const FullType(String),
    );
    yield r'published_at';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerRecordPublicationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LearnerRecordPublicationViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'publication_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.publicationId = valueDes;
          break;
        case r'version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.versionId = valueDes;
          break;
        case r'published_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.publishedBy = valueDes;
          break;
        case r'published_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.publishedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerRecordPublicationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerRecordPublicationViewDtoBuilder();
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
