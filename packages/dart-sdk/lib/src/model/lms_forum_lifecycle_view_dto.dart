//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_lifecycle_view_dto.g.dart';

/// LmsForumLifecycleViewDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [courseOfferingId]
/// * [classId]
/// * [title]
/// * [description]
/// * [lifecycleState]
/// * [lifecycleVersion]
/// * [createdBy]
/// * [createdAt]
@BuiltValue()
abstract class LmsForumLifecycleViewDto
    implements
        Built<LmsForumLifecycleViewDto, LmsForumLifecycleViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'course_offering_id')
  String? get courseOfferingId;

  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'lifecycle_state')
  LmsForumLifecycleViewDtoLifecycleStateEnum get lifecycleState;
  // enum lifecycleStateEnum {  draft,  reviewed,  active,  suspended,  closed,  superseded,  };

  @BuiltValueField(wireName: r'lifecycle_version')
  num get lifecycleVersion;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LmsForumLifecycleViewDto._();

  factory LmsForumLifecycleViewDto([
    void updates(LmsForumLifecycleViewDtoBuilder b),
  ]) = _$LmsForumLifecycleViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumLifecycleViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumLifecycleViewDto> get serializer =>
      _$LmsForumLifecycleViewDtoSerializer();
}

class _$LmsForumLifecycleViewDtoSerializer
    implements PrimitiveSerializer<LmsForumLifecycleViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumLifecycleViewDto,
    _$LmsForumLifecycleViewDto,
  ];

  @override
  final String wireName = r'LmsForumLifecycleViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumLifecycleViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'course_offering_id';
    yield object.courseOfferingId == null
        ? null
        : serializers.serialize(
            object.courseOfferingId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_id';
    yield object.classId == null
        ? null
        : serializers.serialize(
            object.classId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'lifecycle_state';
    yield serializers.serialize(
      object.lifecycleState,
      specifiedType: const FullType(LmsForumLifecycleViewDtoLifecycleStateEnum),
    );
    yield r'lifecycle_version';
    yield serializers.serialize(
      object.lifecycleVersion,
      specifiedType: const FullType(num),
    );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumLifecycleViewDto object, {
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
    required LmsForumLifecycleViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'course_offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.courseOfferingId = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.classId = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'lifecycle_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsForumLifecycleViewDtoLifecycleStateEnum,
                    ),
                  )
                  as LmsForumLifecycleViewDtoLifecycleStateEnum;
          result.lifecycleState = valueDes;
          break;
        case r'lifecycle_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.lifecycleVersion = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsForumLifecycleViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumLifecycleViewDtoBuilder();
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

class LmsForumLifecycleViewDtoLifecycleStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const LmsForumLifecycleViewDtoLifecycleStateEnum draft =
      _$lmsForumLifecycleViewDtoLifecycleStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'reviewed')
  static const LmsForumLifecycleViewDtoLifecycleStateEnum reviewed =
      _$lmsForumLifecycleViewDtoLifecycleStateEnum_reviewed;
  @BuiltValueEnumConst(wireName: r'active')
  static const LmsForumLifecycleViewDtoLifecycleStateEnum active =
      _$lmsForumLifecycleViewDtoLifecycleStateEnum_active;
  @BuiltValueEnumConst(wireName: r'suspended')
  static const LmsForumLifecycleViewDtoLifecycleStateEnum suspended =
      _$lmsForumLifecycleViewDtoLifecycleStateEnum_suspended;
  @BuiltValueEnumConst(wireName: r'closed')
  static const LmsForumLifecycleViewDtoLifecycleStateEnum closed =
      _$lmsForumLifecycleViewDtoLifecycleStateEnum_closed;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const LmsForumLifecycleViewDtoLifecycleStateEnum superseded =
      _$lmsForumLifecycleViewDtoLifecycleStateEnum_superseded;

  static Serializer<LmsForumLifecycleViewDtoLifecycleStateEnum>
  get serializer => _$lmsForumLifecycleViewDtoLifecycleStateEnumSerializer;

  const LmsForumLifecycleViewDtoLifecycleStateEnum._(String name) : super(name);

  static BuiltSet<LmsForumLifecycleViewDtoLifecycleStateEnum> get values =>
      _$lmsForumLifecycleViewDtoLifecycleStateEnumValues;
  static LmsForumLifecycleViewDtoLifecycleStateEnum valueOf(String name) =>
      _$lmsForumLifecycleViewDtoLifecycleStateEnumValueOf(name);
}
