//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_publication_review_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_publication_review_record_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_review_queue_item_dto.g.dart';

/// AcademicPublicationReviewQueueItemDto
///
/// Properties:
/// * [learnerName]
/// * [version]
/// * [actorIsPreparer] - Server-derived: the caller prepared this grade (any role)
/// * [reviews]
@BuiltValue()
abstract class AcademicPublicationReviewQueueItemDto
    implements
        Built<
          AcademicPublicationReviewQueueItemDto,
          AcademicPublicationReviewQueueItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'learner_name')
  String? get learnerName;

  @BuiltValueField(wireName: r'version')
  AcademicPublicationReviewVersionDto get version;

  /// Server-derived: the caller prepared this grade (any role)
  @BuiltValueField(wireName: r'actor_is_preparer')
  bool get actorIsPreparer;

  @BuiltValueField(wireName: r'reviews')
  BuiltList<AcademicPublicationReviewRecordDto> get reviews;

  AcademicPublicationReviewQueueItemDto._();

  factory AcademicPublicationReviewQueueItemDto([
    void updates(AcademicPublicationReviewQueueItemDtoBuilder b),
  ]) = _$AcademicPublicationReviewQueueItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationReviewQueueItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationReviewQueueItemDto> get serializer =>
      _$AcademicPublicationReviewQueueItemDtoSerializer();
}

class _$AcademicPublicationReviewQueueItemDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationReviewQueueItemDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationReviewQueueItemDto,
    _$AcademicPublicationReviewQueueItemDto,
  ];

  @override
  final String wireName = r'AcademicPublicationReviewQueueItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationReviewQueueItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_name';
    yield object.learnerName == null
        ? null
        : serializers.serialize(
            object.learnerName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(AcademicPublicationReviewVersionDto),
    );
    yield r'actor_is_preparer';
    yield serializers.serialize(
      object.actorIsPreparer,
      specifiedType: const FullType(bool),
    );
    yield r'reviews';
    yield serializers.serialize(
      object.reviews,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicPublicationReviewRecordDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationReviewQueueItemDto object, {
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
    required AcademicPublicationReviewQueueItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.learnerName = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AcademicPublicationReviewVersionDto,
                    ),
                  )
                  as AcademicPublicationReviewVersionDto;
          result.version.replace(valueDes);
          break;
        case r'actor_is_preparer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.actorIsPreparer = valueDes;
          break;
        case r'reviews':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AcademicPublicationReviewRecordDto),
                    ]),
                  )
                  as BuiltList<AcademicPublicationReviewRecordDto>;
          result.reviews.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationReviewQueueItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationReviewQueueItemDtoBuilder();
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
