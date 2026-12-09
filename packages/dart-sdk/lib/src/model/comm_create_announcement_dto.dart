//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_create_announcement_dto.g.dart';

/// CommCreateAnnouncementDto
///
/// Properties:
/// * [title] - Announcement title
/// * [content] - Announcement content/body
/// * [targetAudience] - Target audience
/// * [classId] - Target class ID (if class-specific)
/// * [priority] - Priority level
/// * [expiresAt] - Expiry date (announcement hidden after this)
@BuiltValue()
abstract class CommCreateAnnouncementDto
    implements
        Built<CommCreateAnnouncementDto, CommCreateAnnouncementDtoBuilder> {
  /// Announcement title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Announcement content/body
  @BuiltValueField(wireName: r'content')
  String get content;

  /// Target audience
  @BuiltValueField(wireName: r'target_audience')
  CommCreateAnnouncementDtoTargetAudienceEnum? get targetAudience;
  // enum targetAudienceEnum {  all,  students,  parents,  teachers,  staff,  class,  };

  /// Target class ID (if class-specific)
  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  /// Priority level
  @BuiltValueField(wireName: r'priority')
  CommCreateAnnouncementDtoPriorityEnum? get priority;
  // enum priorityEnum {  low,  normal,  high,  };

  /// Expiry date (announcement hidden after this)
  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  CommCreateAnnouncementDto._();

  factory CommCreateAnnouncementDto([
    void updates(CommCreateAnnouncementDtoBuilder b),
  ]) = _$CommCreateAnnouncementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommCreateAnnouncementDtoBuilder b) => b
    ..targetAudience = CommCreateAnnouncementDtoTargetAudienceEnum.valueOf(
      'all',
    )
    ..priority = CommCreateAnnouncementDtoPriorityEnum.valueOf('normal');

  @BuiltValueSerializer(custom: true)
  static Serializer<CommCreateAnnouncementDto> get serializer =>
      _$CommCreateAnnouncementDtoSerializer();
}

class _$CommCreateAnnouncementDtoSerializer
    implements PrimitiveSerializer<CommCreateAnnouncementDto> {
  @override
  final Iterable<Type> types = const [
    CommCreateAnnouncementDto,
    _$CommCreateAnnouncementDto,
  ];

  @override
  final String wireName = r'CommCreateAnnouncementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommCreateAnnouncementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
    if (object.targetAudience != null) {
      yield r'target_audience';
      yield serializers.serialize(
        object.targetAudience,
        specifiedType: const FullType(
          CommCreateAnnouncementDtoTargetAudienceEnum,
        ),
      );
    }
    if (object.classId != null) {
      yield r'class_id';
      yield serializers.serialize(
        object.classId,
        specifiedType: const FullType(String),
      );
    }
    if (object.priority != null) {
      yield r'priority';
      yield serializers.serialize(
        object.priority,
        specifiedType: const FullType(CommCreateAnnouncementDtoPriorityEnum),
      );
    }
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommCreateAnnouncementDto object, {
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
    required CommCreateAnnouncementDtoBuilder result,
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
                      CommCreateAnnouncementDtoTargetAudienceEnum,
                    ),
                  )
                  as CommCreateAnnouncementDtoTargetAudienceEnum;
          result.targetAudience = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        case r'priority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommCreateAnnouncementDtoPriorityEnum,
                    ),
                  )
                  as CommCreateAnnouncementDtoPriorityEnum;
          result.priority = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommCreateAnnouncementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommCreateAnnouncementDtoBuilder();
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

class CommCreateAnnouncementDtoTargetAudienceEnum extends EnumClass {
  /// Target audience
  @BuiltValueEnumConst(wireName: r'all')
  static const CommCreateAnnouncementDtoTargetAudienceEnum all =
      _$commCreateAnnouncementDtoTargetAudienceEnum_all;

  /// Target audience
  @BuiltValueEnumConst(wireName: r'students')
  static const CommCreateAnnouncementDtoTargetAudienceEnum students =
      _$commCreateAnnouncementDtoTargetAudienceEnum_students;

  /// Target audience
  @BuiltValueEnumConst(wireName: r'parents')
  static const CommCreateAnnouncementDtoTargetAudienceEnum parents =
      _$commCreateAnnouncementDtoTargetAudienceEnum_parents;

  /// Target audience
  @BuiltValueEnumConst(wireName: r'teachers')
  static const CommCreateAnnouncementDtoTargetAudienceEnum teachers =
      _$commCreateAnnouncementDtoTargetAudienceEnum_teachers;

  /// Target audience
  @BuiltValueEnumConst(wireName: r'staff')
  static const CommCreateAnnouncementDtoTargetAudienceEnum staff =
      _$commCreateAnnouncementDtoTargetAudienceEnum_staff;

  /// Target audience
  @BuiltValueEnumConst(wireName: r'class')
  static const CommCreateAnnouncementDtoTargetAudienceEnum class_ =
      _$commCreateAnnouncementDtoTargetAudienceEnum_class_;

  static Serializer<CommCreateAnnouncementDtoTargetAudienceEnum>
  get serializer => _$commCreateAnnouncementDtoTargetAudienceEnumSerializer;

  const CommCreateAnnouncementDtoTargetAudienceEnum._(String name)
    : super(name);

  static BuiltSet<CommCreateAnnouncementDtoTargetAudienceEnum> get values =>
      _$commCreateAnnouncementDtoTargetAudienceEnumValues;
  static CommCreateAnnouncementDtoTargetAudienceEnum valueOf(String name) =>
      _$commCreateAnnouncementDtoTargetAudienceEnumValueOf(name);
}

class CommCreateAnnouncementDtoPriorityEnum extends EnumClass {
  /// Priority level
  @BuiltValueEnumConst(wireName: r'low')
  static const CommCreateAnnouncementDtoPriorityEnum low =
      _$commCreateAnnouncementDtoPriorityEnum_low;

  /// Priority level
  @BuiltValueEnumConst(wireName: r'normal')
  static const CommCreateAnnouncementDtoPriorityEnum normal =
      _$commCreateAnnouncementDtoPriorityEnum_normal;

  /// Priority level
  @BuiltValueEnumConst(wireName: r'high')
  static const CommCreateAnnouncementDtoPriorityEnum high =
      _$commCreateAnnouncementDtoPriorityEnum_high;

  static Serializer<CommCreateAnnouncementDtoPriorityEnum> get serializer =>
      _$commCreateAnnouncementDtoPriorityEnumSerializer;

  const CommCreateAnnouncementDtoPriorityEnum._(String name) : super(name);

  static BuiltSet<CommCreateAnnouncementDtoPriorityEnum> get values =>
      _$commCreateAnnouncementDtoPriorityEnumValues;
  static CommCreateAnnouncementDtoPriorityEnum valueOf(String name) =>
      _$commCreateAnnouncementDtoPriorityEnumValueOf(name);
}
