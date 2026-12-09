//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_forum_item_capabilities_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_list_item_dto.g.dart';

/// LmsForumListItemDto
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
/// * [capabilities]
@BuiltValue()
abstract class LmsForumListItemDto
    implements Built<LmsForumListItemDto, LmsForumListItemDtoBuilder> {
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
  LmsForumListItemDtoLifecycleStateEnum get lifecycleState;
  // enum lifecycleStateEnum {  draft,  reviewed,  active,  suspended,  closed,  superseded,  };

  @BuiltValueField(wireName: r'lifecycle_version')
  num get lifecycleVersion;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'capabilities')
  LmsForumItemCapabilitiesDto get capabilities;

  LmsForumListItemDto._();

  factory LmsForumListItemDto([void updates(LmsForumListItemDtoBuilder b)]) =
      _$LmsForumListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumListItemDto> get serializer =>
      _$LmsForumListItemDtoSerializer();
}

class _$LmsForumListItemDtoSerializer
    implements PrimitiveSerializer<LmsForumListItemDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumListItemDto,
    _$LmsForumListItemDto,
  ];

  @override
  final String wireName = r'LmsForumListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumListItemDto object, {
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
      specifiedType: const FullType(LmsForumListItemDtoLifecycleStateEnum),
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
    yield r'capabilities';
    yield serializers.serialize(
      object.capabilities,
      specifiedType: const FullType(LmsForumItemCapabilitiesDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumListItemDto object, {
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
    required LmsForumListItemDtoBuilder result,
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
                      LmsForumListItemDtoLifecycleStateEnum,
                    ),
                  )
                  as LmsForumListItemDtoLifecycleStateEnum;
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
        case r'capabilities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsForumItemCapabilitiesDto),
                  )
                  as LmsForumItemCapabilitiesDto;
          result.capabilities.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsForumListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumListItemDtoBuilder();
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

class LmsForumListItemDtoLifecycleStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const LmsForumListItemDtoLifecycleStateEnum draft =
      _$lmsForumListItemDtoLifecycleStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'reviewed')
  static const LmsForumListItemDtoLifecycleStateEnum reviewed =
      _$lmsForumListItemDtoLifecycleStateEnum_reviewed;
  @BuiltValueEnumConst(wireName: r'active')
  static const LmsForumListItemDtoLifecycleStateEnum active =
      _$lmsForumListItemDtoLifecycleStateEnum_active;
  @BuiltValueEnumConst(wireName: r'suspended')
  static const LmsForumListItemDtoLifecycleStateEnum suspended =
      _$lmsForumListItemDtoLifecycleStateEnum_suspended;
  @BuiltValueEnumConst(wireName: r'closed')
  static const LmsForumListItemDtoLifecycleStateEnum closed =
      _$lmsForumListItemDtoLifecycleStateEnum_closed;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const LmsForumListItemDtoLifecycleStateEnum superseded =
      _$lmsForumListItemDtoLifecycleStateEnum_superseded;

  static Serializer<LmsForumListItemDtoLifecycleStateEnum> get serializer =>
      _$lmsForumListItemDtoLifecycleStateEnumSerializer;

  const LmsForumListItemDtoLifecycleStateEnum._(String name) : super(name);

  static BuiltSet<LmsForumListItemDtoLifecycleStateEnum> get values =>
      _$lmsForumListItemDtoLifecycleStateEnumValues;
  static LmsForumListItemDtoLifecycleStateEnum valueOf(String name) =>
      _$lmsForumListItemDtoLifecycleStateEnumValueOf(name);
}
