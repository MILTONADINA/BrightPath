//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_update_announcement_dto.g.dart';

/// CommUpdateAnnouncementDto
///
/// Properties:
/// * [title] - Updated title
/// * [content] - Updated content
/// * [targetAudience] - Updated target audience
/// * [isPublished] - Whether the announcement is published (publish/unpublish)
@BuiltValue()
abstract class CommUpdateAnnouncementDto
    implements
        Built<CommUpdateAnnouncementDto, CommUpdateAnnouncementDtoBuilder> {
  /// Updated title
  @BuiltValueField(wireName: r'title')
  String? get title;

  /// Updated content
  @BuiltValueField(wireName: r'content')
  String? get content;

  /// Updated target audience
  @BuiltValueField(wireName: r'target_audience')
  CommUpdateAnnouncementDtoTargetAudienceEnum? get targetAudience;
  // enum targetAudienceEnum {  all,  students,  parents,  teachers,  staff,  class,  };

  /// Whether the announcement is published (publish/unpublish)
  @BuiltValueField(wireName: r'is_published')
  bool? get isPublished;

  CommUpdateAnnouncementDto._();

  factory CommUpdateAnnouncementDto([
    void updates(CommUpdateAnnouncementDtoBuilder b),
  ]) = _$CommUpdateAnnouncementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommUpdateAnnouncementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommUpdateAnnouncementDto> get serializer =>
      _$CommUpdateAnnouncementDtoSerializer();
}

class _$CommUpdateAnnouncementDtoSerializer
    implements PrimitiveSerializer<CommUpdateAnnouncementDto> {
  @override
  final Iterable<Type> types = const [
    CommUpdateAnnouncementDto,
    _$CommUpdateAnnouncementDto,
  ];

  @override
  final String wireName = r'CommUpdateAnnouncementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommUpdateAnnouncementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    if (object.content != null) {
      yield r'content';
      yield serializers.serialize(
        object.content,
        specifiedType: const FullType(String),
      );
    }
    if (object.targetAudience != null) {
      yield r'target_audience';
      yield serializers.serialize(
        object.targetAudience,
        specifiedType: const FullType(
          CommUpdateAnnouncementDtoTargetAudienceEnum,
        ),
      );
    }
    if (object.isPublished != null) {
      yield r'is_published';
      yield serializers.serialize(
        object.isPublished,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommUpdateAnnouncementDto object, {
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
    required CommUpdateAnnouncementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.content = valueDes;
          break;
        case r'target_audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommUpdateAnnouncementDtoTargetAudienceEnum,
                    ),
                  )
                  as CommUpdateAnnouncementDtoTargetAudienceEnum;
          result.targetAudience = valueDes;
          break;
        case r'is_published':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isPublished = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommUpdateAnnouncementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommUpdateAnnouncementDtoBuilder();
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

class CommUpdateAnnouncementDtoTargetAudienceEnum extends EnumClass {
  /// Updated target audience
  @BuiltValueEnumConst(wireName: r'all')
  static const CommUpdateAnnouncementDtoTargetAudienceEnum all =
      _$commUpdateAnnouncementDtoTargetAudienceEnum_all;

  /// Updated target audience
  @BuiltValueEnumConst(wireName: r'students')
  static const CommUpdateAnnouncementDtoTargetAudienceEnum students =
      _$commUpdateAnnouncementDtoTargetAudienceEnum_students;

  /// Updated target audience
  @BuiltValueEnumConst(wireName: r'parents')
  static const CommUpdateAnnouncementDtoTargetAudienceEnum parents =
      _$commUpdateAnnouncementDtoTargetAudienceEnum_parents;

  /// Updated target audience
  @BuiltValueEnumConst(wireName: r'teachers')
  static const CommUpdateAnnouncementDtoTargetAudienceEnum teachers =
      _$commUpdateAnnouncementDtoTargetAudienceEnum_teachers;

  /// Updated target audience
  @BuiltValueEnumConst(wireName: r'staff')
  static const CommUpdateAnnouncementDtoTargetAudienceEnum staff =
      _$commUpdateAnnouncementDtoTargetAudienceEnum_staff;

  /// Updated target audience
  @BuiltValueEnumConst(wireName: r'class')
  static const CommUpdateAnnouncementDtoTargetAudienceEnum class_ =
      _$commUpdateAnnouncementDtoTargetAudienceEnum_class_;

  static Serializer<CommUpdateAnnouncementDtoTargetAudienceEnum>
  get serializer => _$commUpdateAnnouncementDtoTargetAudienceEnumSerializer;

  const CommUpdateAnnouncementDtoTargetAudienceEnum._(String name)
    : super(name);

  static BuiltSet<CommUpdateAnnouncementDtoTargetAudienceEnum> get values =>
      _$commUpdateAnnouncementDtoTargetAudienceEnumValues;
  static CommUpdateAnnouncementDtoTargetAudienceEnum valueOf(String name) =>
      _$commUpdateAnnouncementDtoTargetAudienceEnumValueOf(name);
}
